use tauri_plugin_sql::{Migration, MigrationKind};

/// 앱 데이터 폴더의 SQLite 파일. 프론트엔드도 같은 이름으로 연다.
pub const DB_URL: &str = "sqlite:studyon.db";

fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "init",
        sql: include_str!("../migrations/001_init.sql"),
        kind: MigrationKind::Up,
    }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DB_URL, migrations())
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .run(tauri::generate_context!())
        .expect("StudyOn 실행 중 오류가 발생했습니다");
}
