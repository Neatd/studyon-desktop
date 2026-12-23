import clsx from '../../components/clsx'
import { monthGrid } from '../../lib/plan'
import { toDateKey, weekdayLabel } from '../../lib/time'
import { colorOf, type PlannerData } from './shared'

export function MonthView({ cursor, todayKey, selected, onSelect, onAdd, data }: {
  cursor: Date
  todayKey: string
  selected: string
  onSelect: (k: string) => void
  onAdd: (k: string) => void
  data: PlannerData
}) {
  const days = monthGrid(cursor.getFullYear(), cursor.getMonth())
  const maxStudied = Math.max(3600 * 3, ...[...data.studiedByDay.values()])
  return (
    <div>
      <div className="grid grid-cols-7 border-b border-slate-200 pb-2 text-center text-xs text-slate-500">
        {days.slice(0, 7).map((d) => (
          <span key={d.getDay()} className={clsx(d.getDay() === 0 && 'text-rose-500', d.getDay() === 6 && 'text-sky-600')}>
            {weekdayLabel(d)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-slate-100">
        {days.map((d) => {
          const key = toDateKey(d)
          const inMonth = d.getMonth() === cursor.getMonth()
          const list = data.tasks.filter((t) => t.date === key)
          const done = list.filter((t) => t.done).length
          const studied = data.studiedByDay.get(key) ?? 0
          const exams = data.examsByDay.get(key) ?? []
          return (
            <div
              key={key}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(key)}
              onDoubleClick={() => onAdd(key)}
              onKeyDown={(e) => e.key === 'Enter' && onSelect(key)}
              className={clsx(
                'flex min-h-24 cursor-pointer flex-col gap-1 bg-white p-1.5 text-left outline-none',
                !inMonth && 'bg-slate-50/80',
                key === selected && 'ring-2 ring-inset ring-indigo-500',
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={clsx(
                    'flex size-6 items-center justify-center rounded-full text-xs',
                    key === todayKey ? 'bg-indigo-600 font-semibold text-white' : inMonth ? 'text-slate-700' : 'text-slate-300',
                  )}
                >
                  {d.getDate()}
                </span>
                {studied >= 60 && (
                  <span
                    className="rounded px-1 text-[10px] font-medium text-indigo-700"
                    style={{ background: `rgba(99,102,241,${0.08 + 0.3 * Math.min(1, studied / maxStudied)})` }}
                    title="실제 공부 시간"
                  >
                    {(studied / 3600).toFixed(1)}h
                  </span>
                )}
              </div>
              {exams.map((e) => (
                <span key={e} className="truncate rounded bg-rose-50 px-1 text-[10px] font-medium text-rose-600">
                  {e}
                </span>
              ))}
              {list.slice(0, 3).map((t) => (
                <span key={t.id} className={clsx('flex items-center gap-1 truncate text-[11px]', t.done ? 'text-slate-300 line-through' : 'text-slate-600')}>
                  <span className="size-1.5 shrink-0 rounded-full" style={{ background: colorOf(data.subjects, t) }} />
                  <span className="truncate">{t.title}</span>
                </span>
              ))}
              {list.length > 3 && <span className="text-[10px] text-slate-400">+{list.length - 3}개</span>}
              {list.length > 0 && (
                <span className="mt-auto text-[10px] text-slate-400">
                  {done}/{list.length} 완료
                </span>
              )}
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-slate-400">날짜를 두 번 누르면 바로 할 일을 추가해요. 파란 숫자는 그날 실제 공부 시간이에요.</p>
    </div>
  )
}
