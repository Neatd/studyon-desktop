import type { PageKey } from '../App'
import { Bar, Button, Card, Dot, Empty, Stat } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import { useData, useNow } from '../lib/hooks'
import { countDueCards, listExams, listSessions, listSubjects, listTasks, setTaskDone } from '../lib/repo'
import { averagePosture, secondsBySubject } from '../lib/stats'
import { addDays, daysUntil, ddayLabel, formatDateKo, formatDuration, startOfWeek, toDateKey } from '../lib/time'

export function HomePage({ go }: { go: (p: PageKey) => void }) {
  const now = useNow()
  const today = toDateKey(now)
  const tomorrow = toDateKey(addDays(now, 1))
  const weekStart = toDateKey(startOfWeek(now))
  const weekEnd = toDateKey(addDays(startOfWeek(now), 7))

  const exams = useData(listExams, [], [])
  const subjects = useData(() => listSubjects(), [], [])
  const tasks = useData(() => listTasks(today, tomorrow), [today], [])
  const week = useData(() => listSessions(weekStart, weekEnd), [weekStart], [])
  const dueCards = useData(() => countDueCards(today), [today], 0)

  const upcoming = exams.find((e) => daysUntil(e.date, now) >= 0)
  const todaySec = week.filter((s) => s.started_at.startsWith(today)).reduce((a, s) => a + s.focus_sec, 0)
  const weekSec = week.reduce((a, s) => a + s.focus_sec, 0)
  const posture = averagePosture(week)
  const bySubject = secondsBySubject(week)
  const doneCount = tasks.filter((t) => t.done).length

  return (
    <>
      <PageHeader title={formatDateKo(now)} desc="오늘도 한 걸음씩." action={<Button onClick={() => go('study')}>공부 시작</Button>} />

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <Stat
            label={upcoming ? upcoming.name : '시험 D-day'}
            value={upcoming ? ddayLabel(daysUntil(upcoming.date, now)) : '—'}
            sub={upcoming ? upcoming.date : '플래너에서 시험일을 추가하세요'}
          />
        </Card>
        <Card>
          <Stat label="오늘 공부" value={formatDuration(todaySec)} />
        </Card>
        <Card>
          <Stat label="이번 주 공부" value={formatDuration(weekSec)} />
        </Card>
        <Card>
          <Stat label="이번 주 자세 점수" value={posture === null ? '—' : `${posture}점`} sub={posture === null ? '자세 교정을 켜고 공부하면 기록돼요' : '공부 시간 가중 평균'} />
        </Card>
      </div>

      {dueCards > 0 && (
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-indigo-100 bg-indigo-50 px-5 py-3">
          <span className="text-sm text-indigo-900">
            오늘 복습할 카드가 <b>{dueCards}장</b> 있어요.
          </span>
          <Button variant="secondary" onClick={() => go('review')}>
            복습하기
          </Button>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Card title="오늘 할 일" action={<span className="text-xs text-slate-500">{doneCount}/{tasks.length} 완료</span>}>
          {tasks.length === 0 ? (
            <Empty>
              오늘 할 일이 없어요.{' '}
              <button type="button" className="font-medium text-indigo-600" onClick={() => go('planner')}>
                플래너에서 추가
              </button>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-1">
              {tasks.map((t) => {
                const subject = subjects.find((s) => s.id === t.subject_id)
                return (
                  <li key={t.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
                      <input type="checkbox" className="size-4 accent-indigo-600" checked={!!t.done} onChange={(e) => setTaskDone(t.id, e.target.checked)} />
                      <span className={t.done ? 'text-slate-400 line-through' : 'text-slate-800'}>{t.title}</span>
                      {subject && (
                        <span className="ml-auto flex items-center gap-1.5 text-xs text-slate-500">
                          <Dot color={subject.color} />
                          {subject.name}
                        </span>
                      )}
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card title="이번 주 과목별 목표">
          {subjects.length === 0 ? (
            <Empty>설정에서 과목을 추가하세요.</Empty>
          ) : (
            <ul className="flex flex-col gap-3.5">
              {subjects.map((s) => {
                const sec = bySubject.get(s.id) ?? 0
                const goal = s.weekly_goal_min * 60
                return (
                  <li key={s.id}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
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
          )}
        </Card>
      </div>
    </>
  )
}
