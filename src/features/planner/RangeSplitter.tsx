import { useMemo, useState } from 'react'
import clsx from '../../components/clsx'
import { Button, Input, Select } from '../../components/ui'
import { Field, Modal } from '../../components/Modal'
import { toast } from '../../components/toast'
import { addTasks, type Subject } from '../../lib/repo'
import { rangeLabel, splitRange } from '../../lib/plan'
import { addDays, parseDateKey, toDateKey, weekdayLabel } from '../../lib/time'

const UNITS = ['장', '절', '쪽', '문항', '강', '회']

/** "전공서 1~12장을 시험 전까지" 같은 큰 범위를 날짜별 할 일로 나눈다 */
export function RangeSplitter({ subjects, startKey, onClose }: { subjects: Subject[]; startKey: string; onClose: () => void }) {
  const [name, setName] = useState('')
  const [subjectId, setSubjectId] = useState(subjects[0] ? String(subjects[0].id) : '')
  const [total, setTotal] = useState(12)
  const [unit, setUnit] = useState('장')
  const [start, setStart] = useState(startKey)
  const [end, setEnd] = useState(() => toDateKey(addDays(parseDateKey(startKey), 13)))
  const [skip, setSkip] = useState<number[]>([0])
  const [minutes, setMinutes] = useState(60)

  const parts = useMemo(() => (start && end && start <= end ? splitRange(total, start, end, skip) : []), [total, start, end, skip])
  const toggle = (wd: number) => setSkip((s) => (s.includes(wd) ? s.filter((x) => x !== wd) : [...s, wd]))

  const create = async () => {
    const series = `r${Date.now().toString(36)}`
    await addTasks(
      parts.map((p) => ({
        date: p.date,
        title: `${name.trim()} ${rangeLabel(p, unit)}`,
        subject_id: subjectId ? Number(subjectId) : null,
        start_time: null,
        duration_min: minutes,
        priority: 1,
        memo: '',
        series_id: series,
      })),
    )
    toast(`할 일 ${parts.length}개를 만들었어요`)
    onClose()
  }

  return (
    <Modal
      title="범위 나누기"
      width="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button onClick={create} disabled={!name.trim() || parts.length === 0}>
            {parts.length}개 할 일 만들기
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-slate-500">전공서, 기출, 인강처럼 분량이 정해진 공부를 날짜별로 고르게 나눠요.</p>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-6">
        <div>
          <Field label="이름">
            <Input autoFocus className="w-full" placeholder="예: 운영체제 전공서" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="과목">
            <Select className="w-full" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">과목 없음</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="전체 분량">
            <div className="flex gap-2">
              <Input type="number" min={1} className="w-24" value={total} onChange={(e) => setTotal(Math.max(1, Number(e.target.value) || 1))} />
              <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </Select>
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="시작">
              <Input type="date" className="w-full" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
            </Field>
            <Field label="끝">
              <Input type="date" className="w-full" value={end} min={start} onChange={(e) => e.target.value && setEnd(e.target.value)} />
            </Field>
          </div>
          <Field label="쉬는 요일">
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
                <button
                  key={wd}
                  type="button"
                  onClick={() => toggle(wd)}
                  className={clsx('size-8 rounded-lg text-sm', skip.includes(wd) ? 'bg-slate-200 text-slate-400 line-through' : 'bg-indigo-50 text-indigo-700')}
                >
                  {weekdayLabel(new Date(2026, 11, 20 + wd))}
                </button>
              ))}
            </div>
          </Field>
          <Field label="하루 예상 시간">
            <Select className="w-full" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[30, 60, 90, 120, 180].map((m) => (
                <option key={m} value={m}>
                  {m < 60 ? `${m}분` : `${m / 60}시간`.replace('.5시간', '시간 30분')}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-medium text-slate-600">미리보기</div>
          <div className="max-h-96 overflow-y-auto rounded-xl border border-slate-200">
            {parts.length === 0 ? (
              <p className="p-4 text-sm text-slate-400">공부할 날이 없어요. 날짜와 쉬는 요일을 확인하세요.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {parts.map((p) => {
                  const d = parseDateKey(p.date)
                  return (
                    <li key={p.date} className="flex justify-between px-3 py-2">
                      <span className="text-slate-500">
                        {d.getMonth() + 1}/{d.getDate()} ({weekdayLabel(d)})
                      </span>
                      <span className="text-slate-800">
                        {name.trim() || '이름'} {rangeLabel(p, unit)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          {parts.length > 0 && parts.length < total && (
            <p className="mt-2 text-xs text-slate-400">
              하루 평균 {(total / parts.length).toFixed(1)}
              {unit}씩이에요.
            </p>
          )}
        </div>
      </div>
    </Modal>
  )
}
