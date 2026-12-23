import { useEffect, useState, type FormEvent } from 'react'
import { Button, Card, Input, Select } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import { toast } from '../components/toast'
import { useData } from '../lib/hooks'
import { addSubject, getSetting, listSubjects, setSetting, updateSubject, type Subject } from '../lib/repo'
import { isTauri } from '../lib/sqlite'

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#64748b']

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

        <Card title="데이터">
          <p className="text-sm text-slate-600">
            {isTauri ? (
              <>
                모든 기록은 이 컴퓨터의 SQLite 파일(studyon.db)에만 저장돼요.
                {dataDir && <span className="mt-1 block font-mono text-xs text-slate-500">{dataDir}</span>}
              </>
            ) : (
              '브라우저 미리보기에서는 메모리에만 저장돼요. 데스크톱 앱에서 실행하면 파일로 저장됩니다.'
            )}
          </p>
          <p className="mt-2 text-xs text-slate-400">내보내기와 백업은 다음 업데이트(v1.1)에서 추가돼요.</p>
        </Card>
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
    <Select className="w-24" value={value} onChange={(e) => onChange(e.target.value)} style={{ color: value }}>
      {COLORS.map((c) => (
        <option key={c} value={c} style={{ color: c }}>
          ● {c}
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
