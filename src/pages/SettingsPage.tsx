import { useEffect, useState, type FormEvent } from 'react'
import { Button, Card, Input, Select } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import { toast } from '../components/toast'
import { useData } from '../lib/hooks'
import { addSubject, getSetting, listSubjects, setSetting, updateSubject, type Subject } from '../lib/repo'
import { isTauri } from '../lib/sqlite'
import { confirmDialog } from '../components/Modal'
import { backupLocation, deleteBackup, exportToFile, listBackups, pickImportFile, readBackup, restore, saveBackup, type BackupEntry } from '../lib/backup'
import { summarize, type BackupFile } from '../lib/backupFormat'
import { formatBytes } from '../lib/llm'
import { CHECK_UPDATE } from '../components/UpdateNotice'
import { currentVersion, updaterEnabled } from '../lib/updater'

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#64748b']
const COLOR_NAMES = ['남색', '하늘', '초록', '주황', '빨강', '보라', '분홍', '회색']

export function SettingsPage() {
  const subjects = useData(() => listSubjects(true), [], [])
  const poseModel = useData(async () => (await getSetting('posture.model')) ?? 'auto', [], 'auto')
  const [dataDir, setDataDir] = useState<string | null>(null)

  useEffect(() => {
    if (!isTauri) return
    import('@tauri-apps/api/path').then((p) => p.appConfigDir()).then(setDataDir).catch(() => undefined)
  }, [])

  return (
    <>
      <PageHeader title="설정" />
      <div className="flex flex-col gap-4">
        <Card title="과목">
          <p className="mb-3 text-xs text-slate-500">주간 목표는 시간 단위예요. 보관한 과목은 목록과 타이머에서 숨겨지고, 지난 기록은 그대로 남아요.</p>
          <ul className="flex flex-col gap-2">
            {subjects.map((s) => (
              <SubjectRow key={s.id} subject={s} />
            ))}
          </ul>
          <NewSubject />
        </Card>

        <Card title="자세 인식">
          <div className="flex items-center gap-3 text-sm">
            <span className="w-28 text-slate-600">인식 모델</span>
            <Select value={poseModel} onChange={(e) => setSetting('posture.model', e.target.value).then(() => toast('공부하기 화면에 바로 적용돼요'))}>
              <option value="auto">자동 (기기 성능에 맞춤)</option>
              <option value="lite">가벼움 (빠름)</option>
              <option value="full">정확함 (무거움)</option>
            </Select>
          </div>
        </Card>

        <UpdateCard />
        <DataCard dataDir={dataDir} />
      </div>
    </>
  )
}

function SubjectRow({ subject }: { subject: Subject }) {
  const [name, setName] = useState(subject.name)
  const [hours, setHours] = useState(String(subject.weekly_goal_min / 60))
  const save = (patch: Partial<Subject> = {}) => {
    const goal = Math.max(0, Math.round(Number(hours || 0) * 60))
    if (!name.trim()) return
    updateSubject({ ...subject, name: name.trim(), weekly_goal_min: Number.isFinite(goal) ? goal : 0, ...patch })
  }
  return (
    <li className={`flex items-center gap-2 ${subject.archived ? 'opacity-50' : ''}`}>
      <ColorPicker value={subject.color} onChange={(color) => save({ color })} />
      <Input className="flex-1" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => save()} />
      <Input className="w-20 text-right" type="number" min={0} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} onBlur={() => save()} />
      <span className="w-14 text-xs text-slate-500">시간/주</span>
      <Button variant="ghost" onClick={() => save({ archived: subject.archived ? 0 : 1 })}>
        {subject.archived ? '복원' : '보관'}
      </Button>
    </li>
  )
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <Select className="w-28" value={value} onChange={(e) => onChange(e.target.value)} style={{ color: value }}>
      {COLORS.map((c) => (
        <option key={c} value={c} style={{ color: c }}>
          ● {COLOR_NAMES[COLORS.indexOf(c)]}
        </option>
      ))}
    </Select>
  )
}

function NewSubject() {
  const [name, setName] = useState('')
  const [hours, setHours] = useState('5')
  const [color, setColor] = useState(COLORS[0])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await addSubject(name.trim(), color, Math.max(0, Math.round(Number(hours || 0) * 60)))
    setName('')
  }
  return (
    <form onSubmit={submit} className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
      <ColorPicker value={color} onChange={setColor} />
      <Input className="flex-1" placeholder="새 과목 이름" value={name} onChange={(e) => setName(e.target.value)} />
      <Input className="w-20 text-right" type="number" min={0} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} />
      <span className="w-14 text-xs text-slate-500">시간/주</span>
      <Button type="submit" disabled={!name.trim()}>추가</Button>
    </form>
  )
}

const KIND: Record<string, string> = { auto: '자동', manual: '직접', 'before-restore': '복원 직전', 'before-update': '업데이트 직전' }

function DataCard({ dataDir }: { dataDir: string | null }) {
  const [list, setList] = useState<BackupEntry[]>([])
  const [where, setWhere] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const refresh = () => listBackups().then(setList).catch((e) => toast(String(e)))
  useEffect(() => {
    refresh()
    backupLocation().then(setWhere).catch(() => undefined)
  }, [])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
      refresh()
    }
  }
  const doRestore = async (b: BackupFile, label: string) => {
    const ok = await confirmDialog(
      `${label}\n(${summarize(b)})\n\n지금 데이터를 모두 이 백업으로 바꿀까요?\n바꾸기 전 상태는 "복원 직전" 백업으로 남겨 둬요.`,
      { ok: '복원', danger: true },
    )
    if (!ok) return
    await restore(b)
    toast('복원했어요')
  }

  return (
    <Card title="데이터 백업">
      <p className="text-sm text-slate-600">
        {isTauri ? '모든 기록은 이 컴퓨터의 SQLite 파일(studyon.db)에만 저장돼요. 일주일에 한 번 자동으로 백업하고, 최근 8개를 남겨요.' : '브라우저 미리보기에서는 메모리에만 저장돼요.'}
      </p>
      {dataDir && <p className="mt-1 font-mono text-xs text-slate-400">{dataDir}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => run(async () => void (await saveBackup('manual'), toast('백업했어요')))}>
          지금 백업
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => run(async () => void ((await exportToFile()) && toast('파일로 내보냈어요')))}>
          파일로 내보내기
        </Button>
        <Button
          variant="secondary"
          disabled={busy || !isTauri}
          onClick={() =>
            run(async () => {
              const b = await pickImportFile()
              if (b) await doRestore(b, `가져올 파일: ${b.created_at.slice(0, 16).replace('T', ' ')} 백업`)
            })
          }
        >
          파일에서 가져오기
        </Button>
      </div>
      <p className="mt-2 text-xs text-slate-400">다른 컴퓨터로 옮길 때는 "파일로 내보내기"로 만든 파일을 새 컴퓨터에서 "파일에서 가져오기" 하세요. LLM 모델 파일은 따로 받아야 해요.</p>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-xs font-medium text-slate-500">백업 목록 ({list.length})</span>
          {where && <span className="truncate pl-4 font-mono text-[11px] text-slate-400">{where}</span>}
        </div>
        {list.length === 0 ? (
          <p className="text-sm text-slate-400">아직 백업이 없어요.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-100">
            {list.map((b) => {
              const kind = Object.keys(KIND).find((k) => b.name.startsWith(`studyon-${k}-`)) ?? '기타'
              return (
                <li key={b.name} className="group flex items-center gap-3 py-2 text-sm">
                  <span className="w-36 whitespace-nowrap text-slate-700">{new Date(b.modified_ms).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">{KIND[kind] ?? kind}</span>
                  <span className="text-xs text-slate-400">{formatBytes(b.size)}</span>
                  <div className="ml-auto flex gap-1 opacity-0 group-hover:opacity-100">
                    <Button variant="ghost" disabled={busy} onClick={() => run(async () => doRestore(await readBackup(b.name), `${b.name} 백업`))}>
                      복원
                    </Button>
                    <Button
                      variant="danger"
                      disabled={busy}
                      onClick={() => run(async () => void ((await confirmDialog('이 백업 파일을 지울까요?', { ok: '삭제', danger: true })) && (await deleteBackup(b.name))))}
                    >
                      삭제
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}

function UpdateCard() {
  const [version, setVersion] = useState('')
  const [enabled, setEnabled] = useState(false)
  const auto = useData(async () => (await getSetting('update.auto')) !== '0', [], true)
  const [checking, setChecking] = useState(false)
  useEffect(() => {
    currentVersion().then(setVersion)
    updaterEnabled().then(setEnabled)
    const on = (e: Event) => {
      setChecking(false)
      toast((e as CustomEvent<string>).detail)
    }
    window.addEventListener('studyon:update-result', on)
    return () => window.removeEventListener('studyon:update-result', on)
  }, [])
  return (
    <Card title="업데이트">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <span className="text-slate-600">지금 버전 <b className="text-slate-900">{version}</b></span>
        {enabled ? (
          <>
            <Button
              variant="secondary"
              disabled={checking}
              onClick={() => {
                setChecking(true)
                window.dispatchEvent(new Event(CHECK_UPDATE))
              }}
            >
              {checking ? '확인 중…' : '업데이트 확인'}
            </Button>
            <label className="flex items-center gap-1.5 text-slate-600">
              <input type="checkbox" className="accent-indigo-600" checked={auto} onChange={(e) => setSetting('update.auto', e.target.checked ? '1' : '0')} />
              앱을 켤 때 자동으로 확인
            </label>
          </>
        ) : (
          <span className="text-xs text-slate-400">이 빌드에는 자동 업데이트가 꺼져 있어요 (개발용 실행이거나 v0.4.0 이전 버전).</span>
        )}
      </div>
    </Card>
  )
}
