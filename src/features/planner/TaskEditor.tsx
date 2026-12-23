import { useState } from 'react'
import { Button, Input, Select } from '../../components/ui'
import { Field, Modal, confirmDialog } from '../../components/Modal'
import { Segmented } from '../../components/Segmented'
import { addTasks, deleteSeriesFrom, deleteTask, updateTask, type Subject, type Task, type TaskInput } from '../../lib/repo'
import { REPEAT_LABELS, repeatDates, type Repeat } from '../../lib/plan'
import { addDays, parseDateKey, toDateKey } from '../../lib/time'
import { toast } from '../../components/toast'
import { PRIORITY } from './shared'

const DURATIONS = [0, 15, 30, 45, 60, 90, 120, 150, 180, 240]

export interface Draft {
  task?: Task
  date: string
  start_time?: string | null
}

export function TaskEditor({ draft, subjects, onClose }: { draft: Draft; subjects: Subject[]; onClose: () => void }) {
  const t = draft.task
  const [title, setTitle] = useState(t?.title ?? '')
  const [subjectId, setSubjectId] = useState<string>(t?.subject_id ? String(t.subject_id) : '')
  const [date, setDate] = useState(t?.date ?? draft.date)
  const [hasTime, setHasTime] = useState(Boolean(t?.start_time ?? draft.start_time))
  const [time, setTime] = useState(t?.start_time ?? draft.start_time ?? '09:00')
  const [duration, setDuration] = useState(t?.duration_min ?? 60)
  const [priority, setPriority] = useState(t?.priority ?? 1)
  const [memo, setMemo] = useState(t?.memo ?? '')
  const [repeat, setRepeat] = useState<Repeat>('none')
  const [until, setUntil] = useState(() => toDateKey(addDays(parseDateKey(draft.date), 27)))

  const input = (d: string, seriesId: string | null): TaskInput => ({
    date: d,
    title: title.trim(),
    subject_id: subjectId ? Number(subjectId) : null,
    start_time: hasTime ? time : null,
    duration_min: duration,
    priority,
    memo: memo.trim(),
    series_id: seriesId,
  })

  const dates = repeat === 'none' ? [date] : repeatDates(repeat, date, until)

  const save = async () => {
    if (!title.trim()) return
    if (t) {
      await updateTask(t.id, input(date, t.series_id))
      toast('수정했어요')
    } else {
      const series = dates.length > 1 ? `s${Date.now().toString(36)}` : null
      await addTasks(dates.map((d) => input(d, series)))
      toast(dates.length > 1 ? `할 일 ${dates.length}개를 만들었어요` : '추가했어요')
    }
    onClose()
  }

  const remove = async () => {
    if (!t) return
    if (await confirmDialog(`"${t.title}" 을(를) 지울까요?`, { ok: '삭제', danger: true })) {
      await deleteTask(t.id)
      onClose()
    }
  }
  const removeSeries = async () => {
    if (!t?.series_id) return
    if (await confirmDialog('이 날짜부터 이후의 반복 일정을 모두 지울까요?\n완료한 것도 함께 지워져요.', { ok: '모두 삭제', danger: true })) {
      await deleteSeriesFrom(t.series_id, t.date)
      onClose()
    }
  }

  return (
    <Modal
      title={t ? '할 일 수정' : '할 일 추가'}
      onClose={onClose}
      footer={
        <>
          {t && (
            <div className="mr-auto flex gap-1">
              <Button variant="danger" onClick={remove}>
                삭제
              </Button>
              {t.series_id && (
                <Button variant="danger" onClick={removeSeries}>
                  이후 반복 모두 삭제
                </Button>
              )}
            </div>
          )}
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button onClick={save} disabled={!title.trim() || (repeat !== 'none' && dates.length === 0)}>
            {t ? '저장' : repeat !== 'none' ? `${dates.length}개 만들기` : '추가'}
          </Button>
        </>
      }
    >
      <Field label="할 일">
        <Input autoFocus className="w-full" placeholder="예: 운영체제 교착상태 기출 3문제" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && save()} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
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
        <Field label="날짜">
          <Input type="date" className="w-full" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
        <Field label="시작 시각">
          <div className="flex items-center gap-2">
            <Input type="time" className="min-w-0 flex-1" value={time} disabled={!hasTime} onChange={(e) => setTime(e.target.value)} />
            <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" className="accent-indigo-600" checked={!hasTime} onChange={(e) => setHasTime(!e.target.checked)} />
              미정
            </label>
          </div>
        </Field>
        <Field label="예상 시간">
          <Select className="w-full" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
            {DURATIONS.map((m) => (
              <option key={m} value={m}>
                {m === 0 ? '정하지 않음' : m < 60 ? `${m}분` : `${m / 60}시간`.replace('.5시간', '시간 30분')}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="우선순위">
        <Segmented value={priority} options={PRIORITY.map((p) => ({ value: p.value, label: p.label }))} onChange={setPriority} />
      </Field>
      <Field label="메모">
        <textarea
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          rows={3}
          placeholder="범위, 참고 자료, 다짐 등"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />
      </Field>
      {!t && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="반복">
            <Select className="w-full" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
              {Object.entries(REPEAT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          {repeat !== 'none' && (
            <Field label="반복 종료일" hint={`${dates.length}개 만들어져요`}>
              <Input type="date" className="w-full" value={until} min={date} onChange={(e) => e.target.value && setUntil(e.target.value)} />
            </Field>
          )}
        </div>
      )}
      {t?.series_id && <p className="text-xs text-slate-400">반복으로 만든 할 일이에요. 수정은 이 날짜에만 적용돼요.</p>}
    </Modal>
  )
}
