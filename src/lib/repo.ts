/** 화면에서 쓰는 데이터 접근 함수. SQL 은 여기에만 둔다. */
import { sql } from './sqlite'

export interface Subject {
  id: number
  name: string
  color: string
  weekly_goal_min: number
  archived: number
}
export interface StudySession {
  id: number
  subject_id: number | null
  started_at: string
  ended_at: string
  focus_sec: number
  posture_score: number | null
  posture_warnings: number
  issue_counts: string
  memo: string
}
export interface Exam {
  id: number
  name: string
  date: string
}
export interface Task {
  id: number
  date: string
  subject_id: number | null
  title: string
  done: number
}

/** 데이터가 바뀌면 열려 있는 화면들이 다시 읽도록 알린다 */
export const CHANGED = 'studyon:changed'
const changed = () => window.dispatchEvent(new Event(CHANGED))

// ── 과목 ─────────────────────────────────────────
export async function listSubjects(includeArchived = false): Promise<Subject[]> {
  const db = await sql()
  return db.select<Subject>(
    `SELECT id, name, color, weekly_goal_min, archived FROM subjects ${includeArchived ? '' : 'WHERE archived = 0'} ORDER BY archived, id`,
  )
}
export async function addSubject(name: string, color: string, weeklyGoalMin: number) {
  const db = await sql()
  await db.execute('INSERT INTO subjects (name, color, weekly_goal_min) VALUES ($1, $2, $3)', [name, color, weeklyGoalMin])
  changed()
}
export async function updateSubject(s: Pick<Subject, 'id' | 'name' | 'color' | 'weekly_goal_min' | 'archived'>) {
  const db = await sql()
  await db.execute('UPDATE subjects SET name = $1, color = $2, weekly_goal_min = $3, archived = $4 WHERE id = $5', [
    s.name,
    s.color,
    s.weekly_goal_min,
    s.archived,
    s.id,
  ])
  changed()
}

// ── 공부 기록 ─────────────────────────────────────
export async function saveSession(s: Omit<StudySession, 'id'>) {
  const db = await sql()
  await db.execute(
    `INSERT INTO study_sessions (subject_id, started_at, ended_at, focus_sec, posture_score, posture_warnings, issue_counts, memo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [s.subject_id, s.started_at, s.ended_at, s.focus_sec, s.posture_score, s.posture_warnings, s.issue_counts, s.memo],
  )
  changed()
}
export async function deleteSession(id: number) {
  const db = await sql()
  await db.execute('DELETE FROM study_sessions WHERE id = $1', [id])
  changed()
}
/** [from, to) 날짜 키 범위의 기록 */
export async function listSessions(fromKey: string, toKey: string): Promise<StudySession[]> {
  const db = await sql()
  return db.select<StudySession>(
    'SELECT * FROM study_sessions WHERE started_at >= $1 AND started_at < $2 ORDER BY started_at DESC',
    [fromKey, toKey],
  )
}

// ── 시험 ─────────────────────────────────────────
export async function listExams(): Promise<Exam[]> {
  const db = await sql()
  return db.select<Exam>('SELECT id, name, date FROM exams ORDER BY date')
}
export async function addExam(name: string, date: string) {
  const db = await sql()
  await db.execute('INSERT INTO exams (name, date) VALUES ($1, $2)', [name, date])
  changed()
}
export async function deleteExam(id: number) {
  const db = await sql()
  await db.execute('DELETE FROM exams WHERE id = $1', [id])
  changed()
}

// ── 할 일 ────────────────────────────────────────
export async function listTasks(fromKey: string, toKey: string): Promise<Task[]> {
  const db = await sql()
  return db.select<Task>('SELECT id, date, subject_id, title, done FROM tasks WHERE date >= $1 AND date < $2 ORDER BY date, done, id', [
    fromKey,
    toKey,
  ])
}
export async function addTask(date: string, title: string, subjectId: number | null) {
  const db = await sql()
  await db.execute('INSERT INTO tasks (date, title, subject_id) VALUES ($1, $2, $3)', [date, title, subjectId])
  changed()
}
export async function setTaskDone(id: number, done: boolean) {
  const db = await sql()
  await db.execute('UPDATE tasks SET done = $1 WHERE id = $2', [done ? 1 : 0, id])
  changed()
}
export async function deleteTask(id: number) {
  const db = await sql()
  await db.execute('DELETE FROM tasks WHERE id = $1', [id])
  changed()
}

// ── 설정 ─────────────────────────────────────────
export async function getSetting(key: string): Promise<string | null> {
  const db = await sql()
  const rows = await db.select<{ value: string }>('SELECT value FROM settings WHERE key = $1', [key])
  return rows[0]?.value ?? null
}
export async function setSetting(key: string, value: string) {
  const db = await sql()
  await db.execute('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value])
  changed()
}
