mod backup;
mod llm;

use tauri::{Manager, RunEvent};
use tauri_plugin_sql::{Migration, MigrationKind};

/// 앱 데이터 폴더의 SQLite 파일. 프론트엔드도 같은 이름으로 연다.
pub const DB_URL: &str = "sqlite:studyon.db";

fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "init",
            sql: include_str!("../migrations/001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "planner_tutor",
            sql: include_str!("../migrations/002_planner_tutor.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "review",
            sql: include_str!("../migrations/003_review.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

/// 이 빌드에 자동 업데이트가 켜져 있는지 (화면에서 버튼을 보여 줄지 정할 때)
#[tauri::command]
fn updater_enabled(app: tauri::AppHandle) -> bool {
    app.config()
        .plugins
        .0
        .get("updater")
        .and_then(|u| u.get("pubkey"))
        .and_then(|k| k.as_str())
        .is_some_and(|k| !k.trim().is_empty())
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
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            // 자동 업데이트: 공개 키가 설정된 배포판에서만 켠다 (개발 중에는 꺼 둠)
            #[cfg(desktop)]
            {
                let has_key = app
                    .config()
                    .plugins
                    .0
                    .get("updater")
                    .and_then(|u| u.get("pubkey"))
                    .and_then(|k| k.as_str())
                    .is_some_and(|k| !k.trim().is_empty());
                if has_key {
                    app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
                }
            }
            Ok(())
        })
        .manage(llm::LlmState::default())
        .invoke_handler(tauri::generate_handler![
            llm::llm_info,
            llm::llm_list_models,
            llm::llm_delete_model,
            llm::llm_download,
            llm::llm_cancel_download,
            llm::llm_start,
            llm::llm_stop,
            llm::llm_chat,
            llm::llm_cancel_chat,
            backup::backup_location,
            backup::backup_list,
            backup::backup_save,
            backup::backup_read,
            backup::backup_delete,
            backup::export_write,
            backup::import_read,
            updater_enabled,
        ])
        .build(tauri::generate_context!())
        .expect("StudyOn 실행 중 오류가 발생했습니다")
        .run(|app, event| {
            // 앱을 닫으면 LLM 서버도 함께 끈다
            if let RunEvent::Exit = event {
                app.state::<llm::LlmState>().shutdown();
            }
        });
}
