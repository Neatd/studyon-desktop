/** 백업 파일 형식 (순수 함수 → 단위 테스트) */

/** 넣는 순서 = 부모 먼저. 지울 때는 거꾸로 */
export const TABLES: { name: string; cols: string[] }[] = [
  { name: 'subjects', cols: ['id', 'name', 'color', 'weekly_goal_min', 'archived', 'created_at'] },
  { name: 'exams', cols: ['id', 'name', 'date'] },
  { name: 'tasks', cols: ['id', 'date', 'subject_id', 'title', 'done', 'created_at', 'start_time', 'duration_min', 'priority', 'memo', 'series_id', 'done_at'] },
  {
    name: 'study_sessions',
    cols: ['id', 'subject_id', 'started_at', 'ended_at', 'focus_sec', 'posture_score', 'posture_warnings', 'issue_counts', 'memo', 'task_id'],
  },
  { name: 'documents', cols: ['id', 'title', 'file_name', 'kind', 'subject_id', 'pages', 'chars', 'added_at'] },
  { name: 'doc_chunks', cols: ['id', 'document_id', 'page', 'seq', 'text'] },
  { name: 'chat_threads', cols: ['id', 'title', 'created_at', 'updated_at'] },
  { name: 'chat_messages', cols: ['id', 'thread_id', 'role', 'content', 'sources', 'created_at'] },
  { name: 'cards', cols: ['id', 'subject_id', 'front', 'back', 'source', 'due', 'interval_days', 'ease', 'reps', 'lapses', 'suspended', 'created_at'] },
  { name: 'card_reviews', cols: ['id', 'card_id', 'rating', 'reviewed_at'] },
  {
    name: 'wrong_notes',
    cols: ['id', 'subject_id', 'question', 'my_answer', 'correct_answer', 'explanation', 'reason', 'source', 'mastered', 'card_id', 'created_at'],
  },
  { name: 'settings', cols: ['key', 'value'] },
]

/** 컴퓨터마다 다른 설정(모델 파일 경로 등)은 옮기지 않는다 */
export const isLocalSetting = (key: string) => key.startsWith('llm.') || key.startsWith('backup.')

export type Row = Record<string, string | number | null>

export interface BackupFile {
  app: 'StudyOn'
  format: 1
  created_at: string
  app_version: string
  tables: Record<string, Row[]>
}

export function validateBackup(x: unknown): BackupFile {
  if (!x || typeof x !== 'object') throw new Error('백업 파일이 아니에요')
  const b = x as Partial<BackupFile>
  if (b.app !== 'StudyOn') throw new Error('StudyOn 백업 파일이 아니에요')
  if (b.format !== 1) throw new Error('지원하지 않는 백업 형식이에요. 앱을 업데이트해 주세요')
  if (!b.tables || typeof b.tables !== 'object') throw new Error('백업 파일이 손상됐어요')
  for (const [name, rows] of Object.entries(b.tables)) {
    if (!Array.isArray(rows)) throw new Error(`백업 파일이 손상됐어요 (${name})`)
  }
  return b as BackupFile
}

/** 여러 행을 한 문장으로 넣는다. 아는 칸만, 백업에 없는 칸은 빼고 (기본값 사용) */
export function insertStatements(table: string, cols: string[], rows: Row[], perStatement = 50): { sql: string; params: (string | number | null)[] }[] {
  if (rows.length === 0) return []
  const present = cols.filter((c) => rows.some((r) => c in r))
  const out: { sql: string; params: (string | number | null)[] }[] = []
  for (let i = 0; i < rows.length; i += perStatement) {
    const part = rows.slice(i, i + perStatement)
    const params: (string | number | null)[] = []
    const values = part
      .map((r) => {
        const ph = present.map((c) => {
          const v = r[c]
          params.push(v === undefined ? null : v)
          return `$${params.length}`
        })
        return `(${ph.join(', ')})`
      })
      .join(', ')
    out.push({ sql: `INSERT INTO ${table} (${present.join(', ')}) VALUES ${values}`, params })
  }
  return out
}

/** 2026-12-23 13:05 → studyon-auto-20261223-1305.json */
export function backupName(kind: 'auto' | 'manual' | 'before-restore' | 'before-update', d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `studyon-${kind}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.json`
}

export function summarize(b: BackupFile): string {
  const n = (t: string) => b.tables[t]?.length ?? 0
  return `공부 기록 ${n('study_sessions')}개, 할 일 ${n('tasks')}개, 카드 ${n('cards')}장, 오답 노트 ${n('wrong_notes')}개, 자료 ${n('documents')}개, 대화 ${n('chat_threads')}개`
}
