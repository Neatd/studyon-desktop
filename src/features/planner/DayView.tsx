import { useEffect, useRef } from 'react'
import clsx from '../../components/clsx'
import { endTime, minutesOf } from '../../lib/plan'
import type { Task } from '../../lib/repo'
import { colorOf, type PlannerData } from './shared'

const START_HOUR = 5
const HOUR_PX = 56

/** 하루 시간표: 시간이 정해진 할 일을 블록으로 놓는다. 빈 시간을 누르면 그 시각으로 추가 */
export function DayView({ dateKey, isToday, onAdd, onEdit, data }: {
  dateKey: string
  isToday: boolean
  onAdd: (k: string, time?: string) => void
  onEdit: (t: Task) => void
  data: PlannerData
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const list = data.tasks.filter((t) => t.date === dateKey)
  const timed = list.filter((t) => t.start_time)
  const untimed = list.filter((t) => !t.start_time)
  const hours = Array.from({ length: 24 - START_HOUR }, (_, i) => START_HOUR + i)
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()

  useEffect(() => {
    const first = timed[0]?.start_time
    const target = first ? minutesOf(first) : isToday ? nowMin : 9 * 60
    scroller.current?.scrollTo({ top: Math.max(0, ((target - START_HOUR * 60) / 60) * HOUR_PX - 40) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey])

  // 겹치는 블록은 옆으로 나란히
  const lanes: { t: Task; lane: number; lanes: number }[] = []
  const sorted = [...timed].sort((a, b) => minutesOf(a.start_time!) - minutesOf(b.start_time!))
  let group: { t: Task; lane: number }[] = []
  let groupEnd = -1
  const flush = () => {
    const n = Math.max(1, ...group.map((g) => g.lane + 1))
    group.forEach((g) => lanes.push({ ...g, lanes: n }))
    group = []
  }
  for (const t of sorted) {
    const s = minutesOf(t.start_time!)
    const e = s + Math.max(t.duration_min, 30)
    if (s >= groupEnd) {
      flush()
      groupEnd = e
    } else groupEnd = Math.max(groupEnd, e)
    const used = new Set(group.filter((g) => minutesOf(g.t.start_time!) + Math.max(g.t.duration_min, 30) > s).map((g) => g.lane))
    let lane = 0
    while (used.has(lane)) lane++
    group.push({ t, lane })
  }
  flush()

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_200px] gap-4">
      <div ref={scroller} className="relative h-[560px] overflow-y-auto rounded-xl border border-slate-200">
        <div className="relative" style={{ height: hours.length * HOUR_PX }}>
          {hours.map((h, i) => (
            <div
              key={h}
              className="absolute inset-x-0 flex cursor-copy border-t border-slate-100 hover:bg-slate-50"
              style={{ top: i * HOUR_PX, height: HOUR_PX }}
              onClick={() => onAdd(dateKey, `${String(h).padStart(2, '0')}:00`)}
              title="이 시각에 할 일 추가"
            >
              <span className="w-12 shrink-0 pr-2 pt-1 text-right text-[11px] text-slate-400">{h}:00</span>
            </div>
          ))}
          {isToday && nowMin >= START_HOUR * 60 && (
            <div className="pointer-events-none absolute left-12 right-0 z-10 border-t-2 border-rose-500" style={{ top: ((nowMin - START_HOUR * 60) / 60) * HOUR_PX }}>
              <span className="absolute -left-1.5 -top-1.5 size-3 rounded-full bg-rose-500" />
            </div>
          )}
          {lanes.map(({ t, lane, lanes: n }) => {
            const s = minutesOf(t.start_time!)
            const top = ((s - START_HOUR * 60) / 60) * HOUR_PX
            const height = Math.max(26, (Math.max(t.duration_min, 30) / 60) * HOUR_PX - 2)
            const color = colorOf(data.subjects, t)
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onEdit(t)}
                className={clsx('absolute overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-xs shadow-sm', t.done && 'opacity-50')}
                style={{
                  top: Math.max(0, top),
                  height,
                  left: `calc(3.25rem + (100% - 3.75rem) * ${lane / n})`,
                  width: `calc((100% - 3.75rem) / ${n} - 4px)`,
                  borderLeftColor: color,
                  background: `color-mix(in srgb, ${color} 12%, white)`,
                }}
              >
                <div className={clsx('font-medium text-slate-800', t.done && 'line-through')}>{t.title}</div>
                <div className="text-[10px] text-slate-500">
                  {t.start_time}
                  {t.duration_min > 0 && `–${endTime(t.start_time!, t.duration_min)}`}
                </div>
              </button>
            )
          })}
        </div>
      </div>
      <div>
        <div className="mb-2 text-xs font-medium text-slate-500">시간 미정 ({untimed.length})</div>
        <ul className="flex flex-col gap-1.5">
          {untimed.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onEdit(t)}
                className={clsx('w-full rounded-lg border-l-4 bg-slate-50 px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100', t.done && 'text-slate-400 line-through')}
                style={{ borderLeftColor: colorOf(data.subjects, t) }}
              >
                {t.title}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-400">시간표의 빈칸을 누르면 그 시각으로 할 일을 추가해요.</p>
      </div>
    </div>
  )
}
