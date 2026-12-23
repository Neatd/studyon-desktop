import clsx from '../../components/clsx'
import { addDays, formatDuration, toDateKey, weekdayLabel } from '../../lib/time'
import { setTaskDone } from '../../lib/repo'
import { colorOf, type PlannerData } from './shared'
import type { Task } from '../../lib/repo'

export function WeekView({ monday, todayKey, selected, onSelect, onAdd, onEdit, data }: {
  monday: Date
  todayKey: string
  selected: string
  onSelect: (k: string) => void
  onAdd: (k: string) => void
  onEdit: (t: Task) => void
  data: PlannerData
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  return (
    <div className="grid grid-cols-7 gap-2">
      {days.map((d) => {
        const key = toDateKey(d)
        const list = data.tasks.filter((t) => t.date === key)
        const planned = list.reduce((a, t) => a + t.duration_min * 60, 0)
        const studied = data.studiedByDay.get(key) ?? 0
        const exams = data.examsByDay.get(key) ?? []
        return (
          <div
            key={key}
            onClick={() => onSelect(key)}
            className={clsx('flex min-h-72 min-w-0 cursor-pointer flex-col rounded-xl border p-2', key === selected ? 'border-indigo-500 bg-indigo-50/40' : 'border-slate-200')}
          >
            <div className="mb-2 flex items-baseline justify-between px-0.5">
              <span className={clsx('text-xs', d.getDay() === 0 ? 'text-rose-500' : d.getDay() === 6 ? 'text-sky-600' : 'text-slate-500')}>{weekdayLabel(d)}</span>
              <span className={clsx('text-sm font-semibold', key === todayKey ? 'rounded-full bg-indigo-600 px-1.5 text-white' : 'text-slate-800')}>{d.getDate()}</span>
            </div>
            {exams.map((e) => (
              <div key={e} className="mb-1 truncate rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-600">
                {e}
              </div>
            ))}
            <ul className="flex flex-col gap-1">
              {list.map((t) => (
                <li
                  key={t.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    onEdit(t)
                  }}
                  className="group flex gap-1.5 rounded-md border-l-[3px] bg-white px-1.5 py-1 text-[11px] shadow-sm hover:shadow"
                  style={{ borderLeftColor: colorOf(data.subjects, t) }}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-3 shrink-0 accent-indigo-600"
                    checked={!!t.done}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setTaskDone(t.id, e.target.checked)}
                  />
                  <span className="min-w-0">
                    {t.start_time && <span className="block text-[10px] text-slate-400">{t.start_time}</span>}
                    <span className={clsx('break-words', t.done ? 'text-slate-400 line-through' : 'text-slate-700', t.priority === 2 && !t.done && 'font-semibold')}>
                      {t.title}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onAdd(key)
              }}
              className="mt-1 rounded-md py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              + 추가
            </button>
            <div className="mt-auto border-t border-slate-100 pt-1.5 text-[10px] leading-relaxed text-slate-500">
              {planned > 0 && <div>계획 {formatDuration(planned)}</div>}
              {studied >= 60 && <div className="text-indigo-600">실제 {formatDuration(studied)}</div>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
