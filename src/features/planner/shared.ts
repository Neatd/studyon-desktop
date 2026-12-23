import type { Subject, Task } from '../../lib/repo'

export const PRIORITY = [
  { value: 0, label: '낮음', cls: 'text-slate-400', dot: '#cbd5e1' },
  { value: 1, label: '보통', cls: 'text-slate-600', dot: '#94a3b8' },
  { value: 2, label: '높음', cls: 'text-rose-600', dot: '#f43f5e' },
] as const

export function subjectOf(subjects: Subject[], id: number | null) {
  return subjects.find((s) => s.id === id)
}

export function colorOf(subjects: Subject[], t: Pick<Task, 'subject_id'>) {
  return subjectOf(subjects, t.subject_id)?.color ?? '#94a3b8'
}

export interface PlannerData {
  tasks: Task[]
  subjects: Subject[]
  /** 날짜 키 → 실제 공부 시간(초) */
  studiedByDay: Map<string, number>
  /** 할 일 id → 실제 공부 시간(초) */
  studiedByTask: Map<number, number>
  examsByDay: Map<string, string[]>
}
