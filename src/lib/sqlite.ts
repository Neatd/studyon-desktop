/**
 * DB 연결. 앱(Tauri)에서는 tauri-plugin-sql 로 로컬 SQLite 파일을 쓰고,
 * 브라우저로 화면만 띄워 볼 때(npm run dev)는 sql.js 메모리 DB로 같은 SQL을 돌린다.
 */
export type Params = (string | number | null)[]

export interface Sql {
  select<T>(query: string, params?: Params): Promise<T[]>
  execute(query: string, params?: Params): Promise<{ lastInsertId?: number }>
}

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

let conn: Promise<Sql> | null = null

export function sql(): Promise<Sql> {
  conn ??= isTauri ? openTauri() : openMemory()
  return conn
}

async function openTauri(): Promise<Sql> {
  const { default: Database } = await import('@tauri-apps/plugin-sql')
  const db = await Database.load('sqlite:studyon.db')
  await db.execute('PRAGMA foreign_keys = ON')
  return {
    select: (q, p = []) => db.select(q, p),
    execute: async (q, p = []) => {
      const r = await db.execute(q, p)
      return { lastInsertId: r.lastInsertId }
    },
  }
}

/** 브라우저 미리보기용: 마이그레이션 SQL을 그대로 실행한 메모리 DB (새로고침하면 사라짐) */
async function openMemory(): Promise<Sql> {
  const [{ default: initSqlJs }, { default: wasmUrl }, { default: m1 }, { default: m2 }, { default: m3 }] = await Promise.all([
    import('sql.js'),
    import('sql.js/dist/sql-wasm.wasm?url'),
    import('../../src-tauri/migrations/001_init.sql?raw'),
    import('../../src-tauri/migrations/002_planner_tutor.sql?raw'),
    import('../../src-tauri/migrations/003_review.sql?raw'),
  ])
  const SQL = await initSqlJs({ locateFile: () => wasmUrl })
  const db = new SQL.Database()
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(m1)
  db.exec(m2)
  db.exec(m3)
  const bind = (p: Params) => Object.fromEntries(p.map((v, i) => [`$${i + 1}`, v]))
  return {
    select: async <T,>(q: string, p: Params = []) => {
      const stmt = db.prepare(q)
      stmt.bind(bind(p))
      const rows: T[] = []
      while (stmt.step()) rows.push(stmt.getAsObject() as T)
      stmt.free()
      return rows
    },
    execute: async (q, p = []) => {
      db.run(q, bind(p))
      const id = db.exec('SELECT last_insert_rowid()')[0]?.values[0]?.[0]
      return { lastInsertId: typeof id === 'number' ? id : undefined }
    },
  }
}
