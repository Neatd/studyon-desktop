import clsx from '../../components/clsx'
import { Dot } from '../../components/ui'
import type { Subject, Task } from '../../lib/repo'
import { setTaskDone } from '../../lib/repo'
import { startStudy } from '../../lib/studyBus'
import { endTime } from '../../lib/plan'
import { formatDuration } from '../../lib/time'
import { PRIORITY, subjectOf } from './shared'

/** 오른쪽 상세 목록의 할 일 한 줄 */
export function TaskItem({ task, subjects, studiedSec, onEdit }: { task: Task; subjects: Subject[]; studiedSec: number; onEdit: () => void }) {
  const subject = subjectOf(subjects, task.subject_id)
  const pr = PRIORITY[task.priority] ?? PRIORITY[1]
  return (
    <li className="group rounded-xl border border-slate-200 px-3 py-2.5 hover:border-slate-300">
      <div className="flex items-start gap-3">
        <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-indigo-600" checked={!!task.done} onChange={(e) => setTaskDone(task.id, e.target.checked)} />
        <button type="button" className="min-w-0 flex-1 text-left" onClick={onEdit}>
          <div className={clsx('text-sm font-medium', task.done ? 'text-slate-400 line-through' : 'text-slate-800')}>
            {task.priority === 2 && !task.done && <span className="mr-1 text-rose-500">!</span>}
            {task.title}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            {task.start_time && (
              <span>
                {task.start_time}
                {task.duration_min > 0 && `–${endTime(task.start_time, task.duration_min)}`}
              </span>
            )}
            {!task.start_time && task.duration_min > 0 && <span>예상 {formatDuration(task.duration_min * 60)}</span>}
            {subject && (
              <span className="flex items-center gap-1">
                <Dot color={subject.color} />
                {subject.name}
              </span>
            )}
            {studiedSec >= 60 && <span className="text-indigo-600">실제 {formatDuration(studiedSec)}</span>}
            {task.series_id && <span title="반복 일정">↻</span>}
            {task.priority !== 1 && <span className={pr.cls}>우선 {pr.label}</span>}
          </div>
          {task.memo && <div className="mt-1 line-clamp-2 text-xs text-slate-400">{task.memo}</div>}
        </button>
        {!task.done && (
          <button
            type="button"
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 opacity-0 hover:bg-indigo-50 group-hover:opacity-100"
            onClick={() => startStudy({ subjectId: task.subject_id, taskId: task.id, title: task.title })}
          >
            ▶ 공부
          </button>
        )}
      </div>
    </li>
  )
}
