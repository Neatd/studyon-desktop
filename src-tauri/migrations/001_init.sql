-- 과목
CREATE TABLE subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6366f1',
  weekly_goal_min INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 공부 기록 (타이머 한 번 = 한 행)
CREATE TABLE study_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT NOT NULL,
  focus_sec INTEGER NOT NULL,
  posture_score INTEGER,
  posture_warnings INTEGER NOT NULL DEFAULT 0,
  issue_counts TEXT NOT NULL DEFAULT '{}',
  memo TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_sessions_started ON study_sessions(started_at);

-- 시험 (D-day)
CREATE TABLE exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  date TEXT NOT NULL
);

-- 할 일
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX idx_tasks_date ON tasks(date);

-- 설정 (key-value)
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- 첫 실행용 기본 과목 (정보·컴퓨터 임용 기준, 설정에서 바꿀 수 있음)
INSERT INTO subjects (name, color, weekly_goal_min) VALUES
  ('정보교육론', '#6366f1', 240),
  ('프로그래밍·자료구조', '#0ea5e9', 360),
  ('알고리즘', '#10b981', 300),
  ('컴퓨터구조·운영체제', '#f59e0b', 300),
  ('데이터베이스·네트워크', '#ef4444', 300),
  ('인공지능·소프트웨어공학', '#a855f7', 240);
