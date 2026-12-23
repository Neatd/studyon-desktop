//! 백업 파일 읽고 쓰기. 내용(JSON)은 프론트엔드가 만들고, 여기서는 정해진 곳에만 저장한다.

use serde::Serialize;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

fn backup_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("backups");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

/// 백업 폴더 안의 파일 이름만 허용 (studyon-로 시작하는 .json)
fn checked_name(name: &str) -> Result<&str, String> {
    let ok = name.starts_with("studyon-")
        && name.ends_with(".json")
        && !name.contains(['/', '\\'])
        && !name.contains("..");
    if ok {
        Ok(name)
    } else {
        Err("백업 파일 이름이 올바르지 않아요".into())
    }
}

/// 사용자가 고른 경로는 .json 만
fn checked_path(path: &str) -> Result<&Path, String> {
    let p = Path::new(path);
    match p.extension().and_then(|e| e.to_str()) {
        Some(ext) if ext.eq_ignore_ascii_case("json") => Ok(p),
        _ => Err("JSON 파일만 쓸 수 있어요".into()),
    }
}

const MAX_READ: u64 = 500 * 1024 * 1024;

fn read_limited(path: &Path) -> Result<String, String> {
    let size = std::fs::metadata(path).map_err(|e| e.to_string())?.len();
    if size > MAX_READ {
        return Err("파일이 너무 커요 (500MB 초과)".into());
    }
    std::fs::read_to_string(path).map_err(|e| e.to_string())
}

#[derive(Serialize)]
pub struct BackupFile {
    name: String,
    size: u64,
    modified_ms: u64,
}

#[tauri::command]
pub fn backup_location(app: AppHandle) -> Result<String, String> {
    Ok(backup_dir(&app)?.display().to_string())
}

#[tauri::command]
pub fn backup_list(app: AppHandle) -> Result<Vec<BackupFile>, String> {
    let mut out = Vec::new();
    for entry in std::fs::read_dir(backup_dir(&app)?).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if checked_name(&name).is_err() {
            continue;
        }
        let meta = entry.metadata().map_err(|e| e.to_string())?;
        let modified_ms = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        out.push(BackupFile { name, size: meta.len(), modified_ms });
    }
    out.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms));
    Ok(out)
}

#[tauri::command]
pub fn backup_save(app: AppHandle, name: String, content: String) -> Result<(), String> {
    let name = checked_name(&name)?;
    let dir = backup_dir(&app)?;
    // 쓰다가 꺼져도 기존 파일이 깨지지 않게 임시 파일에 쓰고 바꾼다
    let tmp = dir.join(format!("{name}.tmp"));
    std::fs::write(&tmp, content).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, dir.join(name)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn backup_read(app: AppHandle, name: String) -> Result<String, String> {
    let name = checked_name(&name)?;
    read_limited(&backup_dir(&app)?.join(name))
}

#[tauri::command]
pub fn backup_delete(app: AppHandle, name: String) -> Result<(), String> {
    let name = checked_name(&name)?;
    std::fs::remove_file(backup_dir(&app)?.join(name)).map_err(|e| e.to_string())
}

/// 내보내기: 사용자가 저장 창에서 고른 경로에 쓴다
#[tauri::command]
pub fn export_write(path: String, content: String) -> Result<(), String> {
    std::fs::write(checked_path(&path)?, content).map_err(|e| e.to_string())
}

/// 가져오기: 사용자가 열기 창에서 고른 파일을 읽는다
#[tauri::command]
pub fn import_read(path: String) -> Result<String, String> {
    read_limited(checked_path(&path)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_and_paths() {
        assert!(checked_name("studyon-auto-20261223-1301.json").is_ok());
        assert!(checked_name("studyon-../x.json").is_err());
        assert!(checked_name("other.json").is_err());
        assert!(checked_path("/Users/me/studyon.json").is_ok());
        assert!(checked_path("/Users/me/studyon.JSON").is_ok());
        assert!(checked_path("/etc/passwd").is_err());
    }
}
