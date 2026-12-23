/** 백업 만들기·복원·내보내기·가져오기 */
import { CHANGED } from './repo'
import { sql, isTauri } from './sqlite'
import { TABLES, backupName, insertStatements, isLocalSetting, validateBackup, type BackupFile, type Row } from './backupFormat'

export interface BackupEntry {
  name: string
  size: number
  modified_ms: number
}

const KEEP_AUTO = 8
const WEEK_MS = 7 * 24 * 3600 * 1000

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<T>(cmd, args)
}

// 브라우저 미리보기에서는 메모리에 둔다
const memory = new Map<string, { content: string; at: number }>()

export async function snapshot(): Promise<BackupFile> {
  const db = await sql()
  const tables: Record<string, Row[]> = {}
  for (const t of TABLES) {
    let rows = await db.select<Row>(`SELECT ${t.cols.join(', ')} FROM ${t.name}`)
    if (t.name === 'settings') rows = rows.filter((r) => !isLocalSetting(String(r.key)))
    tables[t.name] = rows
  }
  let version = 'dev'
  if (isTauri) {
    const { getVersion } = await import('@tauri-apps/api/app')
    version = await getVersion()
  }
  return { app: 'StudyOn', format: 1, created_at: new Date().toISOString(), app_version: version, tables }
}

/** 지금 데이터를 모두 지우고 백업 내용으로 바꾼다. 바꾸기 전 상태는 자동으로 백업해 둔다 */
export async function restore(data: BackupFile): Promise<void> {
  const b = validateBackup(data)
  await saveBackup('before-restore')
  const db = await sql()
  for (const t of [...TABLES].reverse()) {
    if (t.name === 'settings') await db.execute("DELETE FROM settings WHERE key NOT LIKE 'llm.%' AND key NOT LIKE 'backup.%'")
    else await db.execute(`DELETE FROM ${t.name}`)
  }
  for (const t of TABLES) {
    let rows = b.tables[t.name] ?? []
    if (t.name === 'settings') rows = rows.filter((r) => !isLocalSetting(String(r.key)))
    for (const st of insertStatements(t.name, t.cols, rows)) await db.execute(st.sql, st.params)
  }
  window.dispatchEvent(new Event(CHANGED))
}

export async function listBackups(): Promise<BackupEntry[]> {
  if (!isTauri) return [...memory.entries()].map(([name, v]) => ({ name, size: v.content.length, modified_ms: v.at })).sort((a, b) => b.modified_ms - a.modified_ms)
  return call('backup_list')
}

export async function saveBackup(kind: 'auto' | 'manual' | 'before-restore' | 'before-update'): Promise<string> {
  const name = backupName(kind, new Date())
  const content = JSON.stringify(await snapshot())
  if (!isTauri) memory.set(name, { content, at: Date.now() })
  else await call('backup_save', { name, content })
  return name
}

export async function readBackup(name: string): Promise<BackupFile> {
  const text = isTauri ? await call<string>('backup_read', { name }) : (memory.get(name)?.content ?? '')
  return validateBackup(JSON.parse(text))
}

export async function deleteBackup(name: string): Promise<void> {
  if (!isTauri) memory.delete(name)
  else await call('backup_delete', { name })
}

export async function backupLocation(): Promise<string | null> {
  return isTauri ? call<string>('backup_location') : null
}

/** 앱을 켤 때: 마지막 자동 백업이 일주일 넘었으면 새로 만들고, 자동 백업은 최근 8개만 남긴다 */
export async function runAutoBackup(): Promise<void> {
  if (!isTauri) return
  const all = await listBackups()
  const autos = all.filter((b) => b.name.startsWith('studyon-auto-'))
  if (autos.length === 0 || Date.now() - autos[0].modified_ms > WEEK_MS) {
    await saveBackup('auto')
    autos.unshift({ name: '', size: 0, modified_ms: Date.now() })
  }
  for (const old of autos.slice(KEEP_AUTO)) if (old.name) await deleteBackup(old.name)
}

/** 다른 컴퓨터로 옮기기: 저장 창에서 고른 곳에 파일로 */
export async function exportToFile(): Promise<string | null> {
  const content = JSON.stringify(await snapshot())
  if (!isTauri) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
    a.download = 'studyon-export.json'
    a.click()
    return 'studyon-export.json'
  }
  const { save } = await import('@tauri-apps/plugin-dialog')
  const d = new Date()
  const path = await save({
    defaultPath: `StudyOn-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`,
    filters: [{ name: 'StudyOn 백업', extensions: ['json'] }],
  })
  if (!path) return null
  await call('export_write', { path, content })
  return path
}

/** 파일 고르기만 하고 내용을 돌려준다 (복원은 확인 후 restore) */
export async function pickImportFile(): Promise<BackupFile | null> {
  if (!isTauri) return null
  const { open } = await import('@tauri-apps/plugin-dialog')
  const path = await open({ multiple: false, filters: [{ name: 'StudyOn 백업', extensions: ['json'] }] })
  if (typeof path !== 'string') return null
  return validateBackup(JSON.parse(await call<string>('import_read', { path })))
}
