import { useState, type FormEvent } from 'react'
import { Bar, Button, Card, Dot, Empty, Input, Select } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import clsx from '../components/clsx'
import { useData, useNow } from '../lib/hooks'
import { addExam, addTask, deleteExam, deleteTask, listExams, listSessions, listSubjects, listTasks, setTaskDone } from '../lib/repo'
import { secondsBySubject } from '../lib/stats'
import { addDays, daysUntil, ddayLabel, formatDuration, startOfWeek, toDateKey, weekdayLabel } from '../lib/time'

export function PlannerPage() {
  const now = useNow()
  const todayKey = toDateKey(now)
  const [weekOffset, setWeekOffset] = useState(0)
  const [selected, setSelected] = useState(todayKey)

  const monday = addDays(startOfWeek(now), weekOffset * 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const from = toDateKey(monday)
  const to = toDateKey(addDays(monday, 7))

  const subjects = useData(() => listSubjects(), [], [])
  const tasks = useData(() => listTasks(from, to), [from], [])
  const sessions = useData(() => listSessions(from, to), [from], [])
  const exams = useData(listExams, [], [])
  const bySubject = secondsBySubject(sessions)

  const dayTasks = tasks.filter((t) => t.date === selected)
  const moveWeek = (d: number) => {
    const next = weekOffset + d
    setWeekOffset(next)
    setSelected(toDateKey(addDays(startOfWeek(now), next * 7)))
  }

  return (
    <>
      <PageHeader title="플래너" desc="시험일을 정하고, 날짜별로 할 일을 적어 두세요." />

      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-4">
        <div className="flex flex-col gap-4">
          <Card
            title={`${monday.getMonth() + 1}월 ${monday.getDate()}일 주`}
            action={
              <div className="flex gap-1">
                <Button variant="ghost" onClick={() => moveWeek(-1)}>‹ 이전</Button>
                <Button variant="ghost" onClick={() => { setWeekOffset(0); setSelected(todayKey) }}>이번 주</Button>
                <Button variant="ghost" onClick={() => moveWeek(1)}>다음 ›</Button>
              </div>
            }
          >
            <div className="grid grid-cols-7 gap-1.5">
              {days.map((d) => {
                const key = toDateKey(d)
                const list = tasks.filter((t) => t.date === key)
                const done = list.filter((t) => t.done).length
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(key)}
                    className={clsx(
                      'flex flex-col items-center rounded-xl border py-2.5 text-sm transition-colors',
                      key === selected ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50',
                    )}
                  >
                    <span className={clsx('text-xs', d.getDay() === 0 ? 'text-rose-500' : d.getDay() === 6 ? 'text-sky-600' : 'text-slate-500')}>{weekdayLabel(d)}</span>
                    <span className={clsx('mt-0.5 font-semibold', key === todayKey ? 'text-indigo-600' : 'text-slate-800')}>{d.getDate()}</span>
                    <span className="mt-1 h-4 text-[11px] text-slate-400">{list.length > 0 ? `${done}/${list.length}` : ''}</span>
                  </button>
                )
              })}
            </div>
          </Card>

          <Card title={`${Number(selected.slice(5, 7))}월 ${Number(selected.slice(8))}일 할 일`}>
            <TaskForm date={selected} subjects={subjects} />
            {dayTasks.length === 0 ? (
              <Empty>아직 할 일이 없어요.</Empty>
            ) : (
              <ul className="flex flex-col gap-1">
                {dayTasks.map((t) => {
                  const subject = subjects.find((s) => s.id === t.subject_id)
                  return (
                    <li key={t.id} className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
                      <input type="checkbox" className="size-4 accent-indigo-600" checked={!!t.done} onChange={(e) => setTaskDone(t.id, e.target.checked)} />
                      <span className={t.done ? 'text-slate-400 line-through' : 'text-slate-800'}>{t.title}</span>
                      {subject && (
                        <span className="ml-auto flex items-center gap-1.5 text-xs text-slate-500">
                          <Dot color={subject.color} />
                          {subject.name}
                        </span>
                      )}
                      <button type="button" className={clsx('text-xs text-slate-400 opacity-0 hover:text-rose-600 group-hover:opacity-100', !subject && 'ml-auto')} onClick={() => deleteTask(t.id)}>
                        삭제
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card title="시험 D-day">
            <ExamForm />
            {exams.length === 0 ? (
              <Empty>예: 2028학년도 정보·컴퓨터 임용 1차</Empty>
            ) : (
              <ul className="flex flex-col gap-1">
                {exams.map((e) => {
                  const d = daysUntil(e.date, now)
                  return (
                    <li key={e.id} className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
                      <span className={clsx('w-16 font-bold tabular-nums', d < 0 ? 'text-slate-400' : 'text-indigo-600')}>{ddayLabel(d)}</span>
                      <span className="flex-1 text-sm text-slate-800">
                        {e.name}
                        <span className="ml-2 text-xs text-slate-400">{e.date}</span>
                      </span>
                      <button type="button" className="text-xs text-slate-400 opacity-0 hover:text-rose-600 group-hover:opacity-100" onClick={() => deleteExam(e.id)}>
                        삭제
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card title="이 주의 과목별 목표">
            <ul className="flex flex-col gap-3.5">
              {subjects.map((s) => {
                const sec = bySubject.get(s.id) ?? 0
                const goal = s.weekly_goal_min * 60
                return (
                  <li key={s.id}>
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-700">
                        <Dot color={s.color} />
                        {s.name}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatDuration(sec)}
                        {goal > 0 && ` / ${formatDuration(goal)}`}
                      </span>
                    </div>
                    <Bar ratio={goal > 0 ? sec / goal : 0} color={s.color} />
                  </li>
                )
              })}
            </ul>
            <p className="mt-4 text-xs text-slate-400">목표 시간은 설정 › 과목에서 바꿀 수 있어요.</p>
          </Card>
        </div>
      </div>
    </>
  )
}

function TaskForm({ date, subjects }: { date: string; subjects: { id: number; name: string }[] }) {
  const [title, setTitle] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    await addTask(date, title.trim(), subjectId ? Number(subjectId) : null)
    setTitle('')
  }
  return (
    <form onSubmit={submit} className="mb-3 flex gap-2">
      <Input className="flex-1" placeholder="할 일 (예: 운영체제 교착상태 기출 3문제)" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Select className="w-40" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
        <option value="">과목 없음</option>
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <Button type="submit" disabled={!title.trim()}>
        추가
      </Button>
    </form>
  )
}

function ExamForm() {
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !date) return
    await addExam(name.trim(), date)
    setName('')
    setDate('')
  }
  return (
    <form onSubmit={submit} className="mb-3 flex gap-2">
      <Input className="min-w-0 flex-1" placeholder="시험 이름" value={name} onChange={(e) => setName(e.target.value)} />
      <Input type="date" className="w-36" value={date} onChange={(e) => setDate(e.target.value)} />
      <Button type="submit" disabled={!name.trim() || !date}>
        추가
      </Button>
    </form>
  )
}
