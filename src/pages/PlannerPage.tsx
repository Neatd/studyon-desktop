import { useMemo, useState, type FormEvent } from 'react'
import { Bar, Button, Card, Dot, Empty, Input } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import { Segmented } from '../components/Segmented'
import { confirmDialog } from '../components/Modal'
import clsx from '../components/clsx'
import { DayView } from '../features/planner/DayView'
import { MonthView } from '../features/planner/MonthView'
import { RangeSplitter } from '../features/planner/RangeSplitter'
import { TaskEditor, type Draft } from '../features/planner/TaskEditor'
import { TaskItem } from '../features/planner/TaskItem'
import { WeekView } from '../features/planner/WeekView'
import type { PlannerData } from '../features/planner/shared'
import { useData, useNow } from '../lib/hooks'
import { monthGrid } from '../lib/plan'
import {
  addExam,
  deleteExam,
  listExams,
  listOverdue,
  listSessions,
  listSubjects,
  listTasks,
  moveTasks,
  studiedByTask,
  type Task,
} from '../lib/repo'
import { secondsBySubject } from '../lib/stats'
import { addDays, daysUntil, ddayLabel, formatDateKo, formatDuration, parseDateKey, startOfWeek, toDateKey } from '../lib/time'

type View = 'month' | 'week' | 'day'

export function PlannerPage() {
  const now = useNow()
  const todayKey = toDateKey(now)
  const [view, setView] = useState<View>('week')
  const [selected, setSelected] = useState(todayKey)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [splitting, setSplitting] = useState(false)
  const cursor = parseDateKey(selected)

  // 보기마다 불러올 날짜 범위
  const range = useMemo(() => {
    if (view === 'month') {
      const g = monthGrid(cursor.getFullYear(), cursor.getMonth())
      return { from: toDateKey(g[0]), to: toDateKey(addDays(g[41], 1)) }
    }
    if (view === 'week') {
      const m = startOfWeek(cursor)
      return { from: toDateKey(m), to: toDateKey(addDays(m, 7)) }
    }
    return { from: selected, to: toDateKey(addDays(cursor, 1)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, selected])

  // 오른쪽 요약은 항상 선택한 날이 속한 주 기준
  const weekFrom = toDateKey(startOfWeek(cursor))
  const weekTo = toDateKey(addDays(startOfWeek(cursor), 7))
  const loadFrom = range.from < weekFrom ? range.from : weekFrom
  const loadTo = range.to > weekTo ? range.to : weekTo

  const subjects = useData(() => listSubjects(), [], [])
  const tasks = useData(() => listTasks(loadFrom, loadTo), [loadFrom, loadTo], [])
  const sessions = useData(() => listSessions(loadFrom, loadTo), [loadFrom, loadTo], [])
  const byTask = useData(() => studiedByTask(loadFrom, loadTo), [loadFrom, loadTo], new Map<number, number>())
  const exams = useData(listExams, [], [])
  const overdue = useData(() => listOverdue(todayKey), [todayKey], [])

  const data: PlannerData = useMemo(() => {
    const studiedByDay = new Map<string, number>()
    for (const s of sessions) {
      const k = s.started_at.slice(0, 10)
      studiedByDay.set(k, (studiedByDay.get(k) ?? 0) + s.focus_sec)
    }
    const examsByDay = new Map<string, string[]>()
    for (const e of exams) examsByDay.set(e.date, [...(examsByDay.get(e.date) ?? []), e.name])
    return { tasks, subjects, studiedByDay, studiedByTask: byTask, examsByDay }
  }, [tasks, subjects, sessions, byTask, exams])

  const move = (dir: number) => {
    const d = view === 'month' ? new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1) : addDays(cursor, view === 'week' ? dir * 7 : dir)
    setSelected(toDateKey(d))
  }
  const title =
    view === 'month'
      ? `${cursor.getFullYear()}년 ${cursor.getMonth() + 1}월`
      : view === 'week'
        ? (() => {
            const m = startOfWeek(cursor)
            const s = addDays(m, 6)
            return `${m.getMonth() + 1}월 ${m.getDate()}일 – ${s.getMonth() + 1}월 ${s.getDate()}일`
          })()
        : formatDateKo(cursor)

  const dayTasks = tasks.filter((t) => t.date === selected)
  const weekTasks = tasks.filter((t) => t.date >= weekFrom && t.date < weekTo)
  const weekDone = weekTasks.filter((t) => t.done).length
  const weekPlanned = weekTasks.reduce((a, t) => a + t.duration_min * 60, 0)
  const weekSessions = sessions.filter((s) => s.started_at >= weekFrom && s.started_at < weekTo)
  const weekStudied = weekSessions.reduce((a, s) => a + s.focus_sec, 0)
  const bySubject = secondsBySubject(weekSessions)

  const carryOver = async () => {
    if (await confirmDialog(`지난 미완료 할 일 ${overdue.length}개를 오늘로 옮길까요?`, { ok: '오늘로 옮기기' })) {
      await moveTasks(
        overdue.map((t) => t.id),
        todayKey,
      )
    }
  }

  const edit = (t: Task) => setDraft({ task: t, date: t.date })
  const add = (date: string, time?: string) => setDraft({ date, start_time: time ?? null })

  return (
    <>
      <PageHeader
        title="플래너"
        desc="월·주·하루 단위로 계획하고, 할 일에서 바로 공부를 시작하세요."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setSplitting(true)}>
              범위 나누기
            </Button>
            <Button onClick={() => add(selected)}>+ 할 일</Button>
          </div>
        }
      />

      {overdue.length > 0 && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm">
          <span className="text-amber-800">
            지난 날짜에 끝내지 못한 할 일이 <b>{overdue.length}개</b> 있어요.
          </span>
          <Button variant="secondary" onClick={carryOver}>
            오늘로 옮기기
          </Button>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_300px] gap-4">
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <Button variant="ghost" onClick={() => move(-1)} aria-label="이전">
                ‹
              </Button>
              <h2 className="min-w-44 text-center text-[15px] font-semibold text-slate-800">{title}</h2>
              <Button variant="ghost" onClick={() => move(1)} aria-label="다음">
                ›
              </Button>
              <Button variant="ghost" onClick={() => setSelected(todayKey)}>
                오늘
              </Button>
            </div>
            <Segmented<View>
              value={view}
              onChange={setView}
              options={[
                { value: 'month', label: '월' },
                { value: 'week', label: '주' },
                { value: 'day', label: '하루' },
              ]}
            />
          </div>

          {view === 'month' && <MonthView cursor={cursor} todayKey={todayKey} selected={selected} onSelect={setSelected} onAdd={add} data={data} />}
          {view === 'week' && <WeekView monday={startOfWeek(cursor)} todayKey={todayKey} selected={selected} onSelect={setSelected} onAdd={add} onEdit={edit} data={data} />}
          {view === 'day' && <DayView dateKey={selected} isToday={selected === todayKey} onAdd={add} onEdit={edit} data={data} />}
        </Card>

        <div className="flex flex-col gap-4">
          <Card title={formatDateKo(cursor)} action={<span className="text-xs text-slate-500">{dayTasks.filter((t) => t.done).length}/{dayTasks.length}</span>}>
            {dayTasks.length === 0 ? (
              <Empty>
                할 일이 없어요.{' '}
                <button type="button" className="font-medium text-indigo-600" onClick={() => add(selected)}>
                  추가하기
                </button>
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2">
                {dayTasks.map((t) => (
                  <TaskItem key={t.id} task={t} subjects={subjects} studiedSec={byTask.get(t.id) ?? 0} onEdit={() => edit(t)} />
                ))}
              </ul>
            )}
          </Card>

          <Card title="이 주 요약">
            <div className="mb-4 grid grid-cols-3 gap-2 text-center">
              <Mini label="완료" value={weekTasks.length ? `${Math.round((weekDone / weekTasks.length) * 100)}%` : '—'} />
              <Mini label="계획" value={formatDuration(weekPlanned)} />
              <Mini label="실제" value={formatDuration(weekStudied)} />
            </div>
            <ul className="flex flex-col gap-3">
              {subjects.map((s) => {
                const sec = bySubject.get(s.id) ?? 0
                const goal = s.weekly_goal_min * 60
                return (
                  <li key={s.id}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <Dot color={s.color} />
                        {s.name}
                      </span>
                      <span className="text-slate-500">
                        {formatDuration(sec)}
                        {goal > 0 && ` / ${formatDuration(goal)}`}
                      </span>
                    </div>
                    <Bar ratio={goal > 0 ? sec / goal : 0} color={s.color} />
                  </li>
                )
              })}
            </ul>
          </Card>

          <Card title="시험 D-day">
            <ExamForm />
            {exams.length === 0 ? (
              <Empty>예: 2028학년도 정보·컴퓨터 임용 1차</Empty>
            ) : (
              <ul className="flex flex-col gap-1">
                {exams.map((e) => {
                  const d = daysUntil(e.date, now)
                  return (
                    <li key={e.id} className="group flex items-center gap-2 rounded-lg px-1 py-1.5 hover:bg-slate-50">
                      <span className={clsx('w-14 shrink-0 text-sm font-bold tabular-nums', d < 0 ? 'text-slate-400' : 'text-indigo-600')}>{ddayLabel(d)}</span>
                      <button type="button" className="min-w-0 flex-1 text-left text-sm text-slate-800" onClick={() => setSelected(e.date)}>
                        <span className="block truncate">{e.name}</span>
                        <span className="text-xs text-slate-400">{e.date}</span>
                      </button>
                      <button
                        type="button"
                        className="text-xs text-slate-400 opacity-0 hover:text-rose-600 group-hover:opacity-100"
                        onClick={async () => (await confirmDialog(`"${e.name}" 을(를) 지울까요?`, { ok: '삭제', danger: true })) && deleteExam(e.id)}
                      >
                        삭제
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {draft && <TaskEditor key={draft.task?.id ?? `${draft.date}-${draft.start_time}`} draft={draft} subjects={subjects} onClose={() => setDraft(null)} />}
      {splitting && <RangeSplitter subjects={subjects} startKey={selected < todayKey ? todayKey : selected} onClose={() => setSplitting(false)} />}
    </>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 py-2">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="text-sm font-semibold text-slate-800">{value}</div>
    </div>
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
    <form onSubmit={submit} className="mb-3 flex flex-col gap-2">
      <Input placeholder="시험 이름" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="flex gap-2">
        <Input type="date" className="min-w-0 flex-1" value={date} onChange={(e) => setDate(e.target.value)} />
        <Button type="submit" disabled={!name.trim() || !date}>
          추가
        </Button>
      </div>
    </form>
  )
}
