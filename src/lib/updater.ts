/** 자동 업데이트: GitHub Releases 의 latest.json 을 확인해서 새 버전을 받아 설치한다 */
import { saveBackup } from './backup'
import { isTauri } from './sqlite'

export interface UpdateInfo {
  version: string
  currentVersion: string
  notes: string
  date: string | null
  install: (onProgress: (done: number, total: number) => void) => Promise<void>
}

export async function updaterEnabled(): Promise<boolean> {
  if (!isTauri) return false
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<boolean>('updater_enabled')
}

export async function currentVersion(): Promise<string> {
  if (!isTauri) return '미리보기'
  const { getVersion } = await import('@tauri-apps/api/app')
  return getVersion()
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (!(await updaterEnabled())) return null
  const { check } = await import('@tauri-apps/plugin-updater')
  const update = await check()
  if (!update) return null
  return {
    version: update.version,
    currentVersion: update.currentVersion,
    notes: update.body ?? '',
    date: update.date ?? null,
    install: async (onProgress) => {
      // 혹시 모르니 업데이트 전에 데이터를 백업해 둔다
      await saveBackup('before-update')
      let total = 0
      let done = 0
      await update.downloadAndInstall((e) => {
        if (e.event === 'Started') total = e.data.contentLength ?? 0
        if (e.event === 'Progress') {
          done += e.data.chunkLength
          onProgress(done, total)
        }
      })
      const { relaunch } = await import('@tauri-apps/plugin-process')
      await relaunch()
    },
  }
}
