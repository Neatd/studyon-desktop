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
  task_id?: number | null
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
  /** "09:30" 처럼 시작 시각. 없으면 시간 미정 */
  start_time: string | null
  /** 예상 소요(분) */
  duration_min: number
  /** 0 낮음, 1 보통, 2 높음 */
  priority: number
  memo: string
  /** 반복으로 만든 할 일 묶음 */
  series_id: string | null
  done_at: string | null
}
export type TaskInput = Pick<Task, 'date' | 'subject_id' | 'title' | 'start_time' | 'duration_min' | 'priority' | 'memo'> & {
  series_id?: string | null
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
    `INSERT INTO study_sessions (subject_id, started_at, ended_at, focus_sec, posture_score, posture_warnings, issue_counts, memo, task_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [s.subject_id, s.started_at, s.ended_at, s.focus_sec, s.posture_score, s.posture_warnings, s.issue_counts, s.memo, s.task_id ?? null],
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
const TASK_COLS = 'id, date, subject_id, title, done, start_time, duration_min, priority, memo, series_id, done_at'

/** [from, to) 날짜 범위. 시간 있는 일은 시간순, 없는 일은 뒤로 */
export async function listTasks(fromKey: string, toKey: string): Promise<Task[]> {
  const db = await sql()
  return db.select<Task>(
    `SELECT ${TASK_COLS} FROM tasks WHERE date >= $1 AND date < $2
     ORDER BY date, start_time IS NULL, start_time, priority DESC, id`,
    [fromKey, toKey],
  )
}
/** 오늘 이전의 미완료 할 일 */
export async function listOverdue(todayKey: string): Promise<Task[]> {
  const db = await sql()
  return db.select<Task>(`SELECT ${TASK_COLS} FROM tasks WHERE date < $1 AND done = 0 ORDER BY date, id`, [todayKey])
}
export async function addTasks(items: TaskInput[]) {
  const db = await sql()
  for (const t of items) {
    await db.execute(
      `INSERT INTO tasks (date, subject_id, title, start_time, duration_min, priority, memo, series_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [t.date, t.subject_id, t.title, t.start_time, t.duration_min, t.priority, t.memo, t.series_id ?? null],
    )
  }
  changed()
}
export async function addTask(date: string, title: string, subjectId: number | null) {
  await addTasks([{ date, title, subject_id: subjectId, start_time: null, duration_min: 0, priority: 1, memo: '' }])
}
export async function updateTask(id: number, t: TaskInput) {
  const db = await sql()
  await db.execute(
    `UPDATE tasks SET date = $1, subject_id = $2, title = $3, start_time = $4, duration_min = $5, priority = $6, memo = $7 WHERE id = $8`,
    [t.date, t.subject_id, t.title, t.start_time, t.duration_min, t.priority, t.memo, id],
  )
  changed()
}
export async function setTaskDone(id: number, done: boolean) {
  const db = await sql()
  await db.execute(`UPDATE tasks SET done = $1, done_at = CASE WHEN $1 = 1 THEN datetime('now', 'localtime') ELSE NULL END WHERE id = $2`, [
    done ? 1 : 0,
    id,
  ])
  changed()
}
export async function moveTasks(ids: number[], date: string) {
  const db = await sql()
  for (const id of ids) await db.execute('UPDATE tasks SET date = $1 WHERE id = $2', [date, id])
  changed()
}
export async function deleteTask(id: number) {
  const db = await sql()
  await db.execute('UPDATE study_sessions SET task_id = NULL WHERE task_id = $1', [id])
  await db.execute('DELETE FROM tasks WHERE id = $1', [id])
  changed()
}
/** 반복 묶음에서 이 날짜 이후(포함) 것을 모두 지운다 */
export async function deleteSeriesFrom(seriesId: string, fromKey: string) {
  const db = await sql()
  await db.execute(
    'UPDATE study_sessions SET task_id = NULL WHERE task_id IN (SELECT id FROM tasks WHERE series_id = $1 AND date >= $2)',
    [seriesId, fromKey],
  )
  await db.execute('DELETE FROM tasks WHERE series_id = $1 AND date >= $2', [seriesId, fromKey])
  changed()
}
/** 할 일별 실제 공부 시간(초) */
export async function studiedByTask(fromKey: string, toKey: string): Promise<Map<number, number>> {
  const db = await sql()
  const rows = await db.select<{ task_id: number; sec: number }>(
    `SELECT task_id, SUM(focus_sec) AS sec FROM study_sessions
     WHERE task_id IS NOT NULL AND task_id IN (SELECT id FROM tasks WHERE date >= $1 AND date < $2) GROUP BY task_id`,
    [fromKey, toKey],
  )
  return new Map(rows.map((r) => [r.task_id, r.sec]))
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

// ── 튜터: 자료 ───────────────────────────────────
export interface DocumentRow {
  id: number
  title: string
  file_name: string
  kind: string
  subject_id: number | null
  pages: number
  chars: number
  added_at: string
}
export interface ChunkRow {
  id: number
  document_id: number
  page: number
  seq: number
  text: string
}
export async function listDocuments(): Promise<DocumentRow[]> {
  const db = await sql()
  return db.select<DocumentRow>('SELECT * FROM documents ORDER BY added_at DESC, id DESC')
}
export async function addDocument(
  doc: Pick<DocumentRow, 'title' | 'file_name' | 'kind' | 'subject_id' | 'pages' | 'chars'>,
  chunks: { page: number; text: string }[],
): Promise<number> {
  const db = await sql()
  const r = await db.execute('INSERT INTO documents (title, file_name, kind, subject_id, pages, chars) VALUES ($1, $2, $3, $4, $5, $6)', [
    doc.title,
    doc.file_name,
    doc.kind,
    doc.subject_id,
    doc.pages,
    doc.chars,
  ])
  const id = r.lastInsertId!
  // 한 번에 너무 많이 넣지 않도록 50개씩 묶어서 넣는다
  for (let i = 0; i < chunks.length; i += 50) {
    const part = chunks.slice(i, i + 50)
    const values = part.map((_, j) => `($1, $${j * 3 + 2}, $${j * 3 + 3}, $${j * 3 + 4})`).join(', ')
    const params: (string | number)[] = [id]
    part.forEach((c, j) => params.push(c.page, i + j, c.text))
    await db.execute(`INSERT INTO doc_chunks (document_id, page, seq, text) VALUES ${values}`, params)
  }
  changed()
  return id
}
export async function deleteDocument(id: number) {
  const db = await sql()
  await db.execute('DELETE FROM doc_chunks WHERE document_id = $1', [id])
  await db.execute('DELETE FROM documents WHERE id = $1', [id])
  changed()
}
export async function listAllChunks(): Promise<ChunkRow[]> {
  const db = await sql()
  return db.select<ChunkRow>('SELECT id, document_id, page, seq, text FROM doc_chunks ORDER BY document_id, seq')
}

// ── 튜터: 대화 ───────────────────────────────────
export interface ThreadRow {
  id: number
  title: string
  updated_at: string
}
export interface MessageRow {
  id: number
  thread_id: number
  role: 'user' | 'assistant'
  content: string
  sources: string
  created_at: string
}
export async function listThreads(): Promise<ThreadRow[]> {
  const db = await sql()
  return db.select<ThreadRow>('SELECT id, title, updated_at FROM chat_threads ORDER BY updated_at DESC, id DESC')
}
export async function createThread(title: string): Promise<number> {
  const db = await sql()
  const r = await db.execute('INSERT INTO chat_threads (title) VALUES ($1)', [title])
  changed()
  return r.lastInsertId!
}
export async function renameThread(id: number, title: string) {
  const db = await sql()
  await db.execute('UPDATE chat_threads SET title = $1 WHERE id = $2', [title, id])
  changed()
}
export async function deleteThread(id: number) {
  const db = await sql()
  await db.execute('DELETE FROM chat_messages WHERE thread_id = $1', [id])
  await db.execute('DELETE FROM chat_threads WHERE id = $1', [id])
  changed()
}
export async function listMessages(threadId: number): Promise<MessageRow[]> {
  const db = await sql()
  return db.select<MessageRow>('SELECT * FROM chat_messages WHERE thread_id = $1 ORDER BY id', [threadId])
}
export async function addMessage(threadId: number, role: 'user' | 'assistant', content: string, sources = '[]') {
  const db = await sql()
  await db.execute('INSERT INTO chat_messages (thread_id, role, content, sources) VALUES ($1, $2, $3, $4)', [threadId, role, content, sources])
  await db.execute("UPDATE chat_threads SET updated_at = datetime('now', 'localtime') WHERE id = $1", [threadId])
  changed()
}

// ── 복습: 플래시카드 ─────────────────────────────
export interface CardRow {
  id: number
  subject_id: number | null
  front: string
  back: string
  source: string
  due: string
  interval_days: number
  ease: number
  reps: number
  lapses: number
  suspended: number
  created_at: string
}
export async function listCards(): Promise<CardRow[]> {
  const db = await sql()
  return db.select<CardRow>('SELECT * FROM cards ORDER BY id DESC')
}
/** 오늘(포함) 이전이 기한인 카드. 오래 밀린 것부터 */
export async function listDueCards(todayKey: string, subjectId?: number | null): Promise<CardRow[]> {
  const db = await sql()
  if (subjectId) {
    return db.select<CardRow>('SELECT * FROM cards WHERE suspended = 0 AND due <= $1 AND subject_id = $2 ORDER BY due, id', [todayKey, subjectId])
  }
  return db.select<CardRow>('SELECT * FROM cards WHERE suspended = 0 AND due <= $1 ORDER BY due, id', [todayKey])
}
export async function countDueCards(todayKey: string): Promise<number> {
  const db = await sql()
  const r = await db.select<{ n: number }>('SELECT COUNT(*) AS n FROM cards WHERE suspended = 0 AND due <= $1', [todayKey])
  return r[0]?.n ?? 0
}
export async function addCards(items: { subject_id: number | null; front: string; back: string; source: string }[], todayKey: string): Promise<number | undefined> {
  const db = await sql()
  let last: number | undefined
  for (const c of items) {
    const r = await db.execute('INSERT INTO cards (subject_id, front, back, source, due) VALUES ($1, $2, $3, $4, $5)', [c.subject_id, c.front, c.back, c.source, todayKey])
    last = r.lastInsertId
  }
  changed()
  return last
}
export async function updateCard(id: number, c: { subject_id: number | null; front: string; back: string; suspended: number }) {
  const db = await sql()
  await db.execute('UPDATE cards SET subject_id = $1, front = $2, back = $3, suspended = $4 WHERE id = $5', [c.subject_id, c.front, c.back, c.suspended, id])
  changed()
}
export async function saveCardReview(id: number, s: { due: string; interval_days: number; ease: number; reps: number; lapses: number }, rating: number) {
  const db = await sql()
  await db.execute('UPDATE cards SET due = $1, interval_days = $2, ease = $3, reps = $4, lapses = $5 WHERE id = $6', [s.due, s.interval_days, s.ease, s.reps, s.lapses, id])
  await db.execute('INSERT INTO card_reviews (card_id, rating) VALUES ($1, $2)', [id, rating])
  changed()
}
export async function deleteCard(id: number) {
  const db = await sql()
  await db.execute('UPDATE wrong_notes SET card_id = NULL WHERE card_id = $1', [id])
  await db.execute('DELETE FROM card_reviews WHERE card_id = $1', [id])
  await db.execute('DELETE FROM cards WHERE id = $1', [id])
  changed()
}
/** 날짜별 복습 수 (기록용) */
export async function reviewCountsByDay(fromKey: string, toKey: string): Promise<Map<string, number>> {
  const db = await sql()
  const rows = await db.select<{ d: string; n: number }>(
    'SELECT substr(reviewed_at, 1, 10) AS d, COUNT(*) AS n FROM card_reviews WHERE reviewed_at >= $1 AND reviewed_at < $2 GROUP BY d',
    [fromKey, toKey],
  )
  return new Map(rows.map((r) => [r.d, r.n]))
}

// ── 복습: 오답 노트 ─────────────────────────────
export interface WrongNote {
  id: number
  subject_id: number | null
  question: string
  my_answer: string
  correct_answer: string
  explanation: string
  reason: string
  source: string
  mastered: number
  card_id: number | null
  created_at: string
}
export type WrongNoteInput = Pick<WrongNote, 'subject_id' | 'question' | 'my_answer' | 'correct_answer' | 'explanation' | 'reason' | 'source'>
export async function listWrongNotes(): Promise<WrongNote[]> {
  const db = await sql()
  return db.select<WrongNote>('SELECT * FROM wrong_notes ORDER BY mastered, id DESC')
}
export async function addWrongNote(n: WrongNoteInput): Promise<number | undefined> {
  const db = await sql()
  const r = await db.execute(
    'INSERT INTO wrong_notes (subject_id, question, my_answer, correct_answer, explanation, reason, source) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [n.subject_id, n.question, n.my_answer, n.correct_answer, n.explanation, n.reason, n.source],
  )
  changed()
  return r.lastInsertId
}
export async function updateWrongNote(id: number, n: WrongNoteInput & { mastered: number }) {
  const db = await sql()
  await db.execute(
    'UPDATE wrong_notes SET subject_id = $1, question = $2, my_answer = $3, correct_answer = $4, explanation = $5, reason = $6, source = $7, mastered = $8 WHERE id = $9',
    [n.subject_id, n.question, n.my_answer, n.correct_answer, n.explanation, n.reason, n.source, n.mastered, id],
  )
  changed()
}
export async function linkWrongNoteCard(id: number, cardId: number) {
  const db = await sql()
  await db.execute('UPDATE wrong_notes SET card_id = $1 WHERE id = $2', [cardId, id])
  changed()
}
export async function deleteWrongNote(id: number) {
  const db = await sql()
  await db.execute('DELETE FROM wrong_notes WHERE id = $1', [id])
  changed()
}
