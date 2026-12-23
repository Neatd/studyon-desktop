//! 로컬 LLM: 모델 파일 내려받기, llama-server 실행/종료, 스트리밍 채팅.
//! 모든 통신은 이 컴퓨터 안(127.0.0.1)에서만 일어난다. 인터넷은 모델을 처음 받을 때만 쓴다.

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};

#[derive(Default)]
pub struct LlmState {
    child: Mutex<Option<Child>>,
    port: Mutex<Option<u16>>,
    model: Mutex<Option<String>>,
    log: Arc<Mutex<VecDeque<String>>>,
    cancel_download: AtomicBool,
    cancel_chat: AtomicBool,
}

impl LlmState {
    /// 앱이 끝날 때 서버도 함께 끈다
    pub fn shutdown(&self) {
        if let Some(mut c) = self.child.lock().unwrap().take() {
            let _ = c.kill();
            let _ = c.wait();
        }
        *self.port.lock().unwrap() = None;
        *self.model.lock().unwrap() = None;
    }
}

fn server_file_name() -> &'static str {
    if cfg!(windows) {
        "llama-server.exe"
    } else {
        "llama-server"
    }
}

/// llama-server 실행 파일 찾기: 앱에 들어 있는 것 → 개발용 binaries/ → Homebrew·PATH
pub fn find_server() -> Option<PathBuf> {
    let name = server_file_name();
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join(name));
        }
    }
    let ext = if cfg!(windows) { ".exe" } else { "" };
    candidates.push(
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("binaries")
            .join(format!("llama-server-{}{}", env!("TARGET_TRIPLE"), ext)),
    );
    candidates.push(PathBuf::from("/opt/homebrew/bin").join(name));
    candidates.push(PathBuf::from("/usr/local/bin").join(name));
    if let Some(path) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path) {
            candidates.push(dir.join(name));
        }
    }
    candidates.into_iter().find(|p| p.is_file())
}

fn models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("models");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

/// 파일 이름에 경로가 섞여 들어오지 않게 막는다
fn safe_name(name: &str) -> Result<&str, String> {
    let ok = !name.is_empty()
        && name.ends_with(".gguf")
        && !name.contains(['/', '\\'])
        && !name.contains("..");
    if ok {
        Ok(name)
    } else {
        Err("모델 파일 이름이 올바르지 않아요".into())
    }
}

#[derive(Serialize)]
pub struct LlmInfo {
    server_path: Option<String>,
    models_dir: String,
    total_memory_gb: f64,
    running: bool,
    port: Option<u16>,
    model: Option<String>,
}

#[tauri::command]
pub fn llm_info(app: AppHandle, state: State<'_, LlmState>) -> Result<LlmInfo, String> {
    let mut sys = sysinfo::System::new();
    sys.refresh_memory();
    // 서버가 혼자 죽었으면 정리
    let running = {
        let mut guard = state.child.lock().unwrap();
        match guard.as_mut().map(|c| c.try_wait()) {
            Some(Ok(None)) => true,
            Some(_) => {
                *guard = None;
                false
            }
            None => false,
        }
    };
    if !running {
        *state.port.lock().unwrap() = None;
        *state.model.lock().unwrap() = None;
    }
    Ok(LlmInfo {
        server_path: find_server().map(|p| p.display().to_string()),
        models_dir: models_dir(&app)?.display().to_string(),
        total_memory_gb: sys.total_memory() as f64 / 1024f64.powi(3),
        running,
        port: *state.port.lock().unwrap(),
        model: state.model.lock().unwrap().clone(),
    })
}

#[derive(Serialize)]
pub struct ModelFile {
    file_name: String,
    path: String,
    size: u64,
}

#[tauri::command]
pub fn llm_list_models(app: AppHandle) -> Result<Vec<ModelFile>, String> {
    let dir = models_dir(&app)?;
    let mut out = Vec::new();
    for entry in std::fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if !name.ends_with(".gguf") {
            continue;
        }
        let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
        out.push(ModelFile {
            file_name: name,
            path: entry.path().display().to_string(),
            size,
        });
    }
    out.sort_by(|a, b| a.file_name.cmp(&b.file_name));
    Ok(out)
}

#[tauri::command]
pub fn llm_delete_model(app: AppHandle, state: State<'_, LlmState>, file_name: String) -> Result<(), String> {
    let name = safe_name(&file_name)?;
    let path = models_dir(&app)?.join(name);
    if state.model.lock().unwrap().as_deref() == Some(path.to_string_lossy().as_ref()) {
        state.shutdown();
    }
    std::fs::remove_file(&path).map_err(|e| e.to_string())?;
    let _ = std::fs::remove_file(path.with_extension("gguf.part"));
    Ok(())
}

#[derive(Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum DownloadEvent {
    Progress { downloaded: u64, total: Option<u64> },
    Done { path: String },
}

/// 모델 내려받기. 중간에 끊기면 .part 파일에서 이어 받는다
#[tauri::command]
pub async fn llm_download(
    app: AppHandle,
    state: State<'_, LlmState>,
    url: String,
    file_name: String,
    on_event: Channel<DownloadEvent>,
) -> Result<String, String> {
    if !url.starts_with("https://") {
        return Err("https 주소만 받을 수 있어요".into());
    }
    let name = safe_name(&file_name)?.to_string();
    let dir = models_dir(&app)?;
    let target = dir.join(&name);
    let part = dir.join(format!("{name}.part"));
    state.cancel_download.store(false, Ordering::SeqCst);

    let have = std::fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;
    let mut req = client.get(&url);
    if have > 0 {
        req = req.header(reqwest::header::RANGE, format!("bytes={have}-"));
    }
    let res = req.send().await.map_err(|e| format!("연결하지 못했어요: {e}"))?;
    let status = res.status();
    if !status.is_success() {
        return Err(format!("내려받지 못했어요 (HTTP {})", status.as_u16()));
    }
    let resumed = status == reqwest::StatusCode::PARTIAL_CONTENT;
    let start = if resumed { have } else { 0 };
    let total = res.content_length().map(|n| n + start);
    let mut file = std::fs::OpenOptions::new()
        .create(true)
        .write(true)
        .append(resumed)
        .truncate(!resumed)
        .open(&part)
        .map_err(|e| e.to_string())?;

    let mut downloaded = start;
    let mut last = Instant::now();
    let mut stream = res.bytes_stream();
    while let Some(chunk) = stream.next().await {
        if state.cancel_download.load(Ordering::SeqCst) {
            return Err("취소했어요".into());
        }
        let bytes = chunk.map_err(|e| format!("받는 중 끊겼어요: {e}"))?;
        file.write_all(&bytes).map_err(|e| e.to_string())?;
        downloaded += bytes.len() as u64;
        if last.elapsed() >= Duration::from_millis(250) {
            last = Instant::now();
            let _ = on_event.send(DownloadEvent::Progress { downloaded, total });
        }
    }
    file.flush().map_err(|e| e.to_string())?;
    drop(file);
    if let Some(t) = total {
        if downloaded < t {
            return Err("파일을 끝까지 받지 못했어요. 다시 누르면 이어서 받아요".into());
        }
    }
    std::fs::rename(&part, &target).map_err(|e| e.to_string())?;
    let path = target.display().to_string();
    let _ = on_event.send(DownloadEvent::Done { path: path.clone() });
    Ok(path)
}

#[tauri::command]
pub fn llm_cancel_download(state: State<'_, LlmState>) {
    state.cancel_download.store(true, Ordering::SeqCst);
}

/// 모델을 올려 llama-server 를 띄우고, 준비될 때까지 기다린다
#[tauri::command]
pub async fn llm_start(state: State<'_, LlmState>, model_path: String, ctx: u32, gpu: bool) -> Result<u16, String> {
    let model = PathBuf::from(&model_path);
    if !model.is_file() {
        return Err("모델 파일을 찾지 못했어요".into());
    }
    let server = find_server().ok_or("LLM 실행 파일(llama-server)이 없어요")?;
    state.shutdown();

    let port = std::net::TcpListener::bind("127.0.0.1:0")
        .and_then(|l| l.local_addr())
        .map(|a| a.port())
        .map_err(|e| e.to_string())?;
    let mut cmd = Command::new(&server);
    cmd.arg("-m")
        .arg(&model)
        .args(["--host", "127.0.0.1", "--port", &port.to_string()])
        .args(["-c", &ctx.to_string()])
        .args(["-ngl", if gpu { "99" } else { "0" }])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // 콘솔 창을 띄우지 않음
    }
    let mut child = cmd.spawn().map_err(|e| format!("LLM 서버를 실행하지 못했어요: {e}"))?;

    // 오류 원인을 보여 주려고 마지막 로그 몇 줄을 들고 있는다
    let log = state.log.clone();
    log.lock().unwrap().clear();
    if let Some(err) = child.stderr.take() {
        std::thread::spawn(move || {
            for line in BufReader::new(err).lines().map_while(Result::ok) {
                let mut l = log.lock().unwrap();
                if l.len() >= 40 {
                    l.pop_front();
                }
                l.push_back(line);
            }
        });
    }
    *state.child.lock().unwrap() = Some(child);

    let client = reqwest::Client::new();
    let health = format!("http://127.0.0.1:{port}/health");
    let started = Instant::now();
    loop {
        let exited = {
            let mut guard = state.child.lock().unwrap();
            match guard.as_mut().map(|c| c.try_wait()) {
                Some(Ok(Some(status))) => Some(status.to_string()),
                Some(Ok(None)) => None,
                _ => Some("종료됨".into()),
            }
        };
        if let Some(status) = exited {
            state.shutdown();
            let tail: Vec<String> = state.log.lock().unwrap().iter().rev().take(6).rev().cloned().collect();
            return Err(format!("LLM 서버가 멈췄어요 ({status})\n{}", tail.join("\n")));
        }
        if let Ok(r) = client.get(&health).timeout(Duration::from_secs(2)).send().await {
            if r.status().is_success() {
                break;
            }
        }
        if started.elapsed() > Duration::from_secs(180) {
            state.shutdown();
            return Err("모델을 올리는 데 너무 오래 걸려요. 더 작은 모델을 써 보세요".into());
        }
        tokio::time::sleep(Duration::from_millis(500)).await;
    }
    *state.port.lock().unwrap() = Some(port);
    *state.model.lock().unwrap() = Some(model_path);
    Ok(port)
}

#[tauri::command]
pub fn llm_stop(state: State<'_, LlmState>) {
    state.shutdown();
}

#[derive(Deserialize, Serialize, Clone)]
pub struct ChatMessage {
    role: String,
    content: String,
}

/// 채팅: 토큰이 나오는 대로 on_token 으로 보내고, 다 끝나면 전체 답을 돌려준다
#[tauri::command]
pub async fn llm_chat(
    state: State<'_, LlmState>,
    messages: Vec<ChatMessage>,
    temperature: f32,
    max_tokens: u32,
    on_token: Channel<String>,
) -> Result<String, String> {
    let port = state.port.lock().unwrap().ok_or("LLM 이 켜져 있지 않아요")?;
    state.cancel_chat.store(false, Ordering::SeqCst);
    let body = serde_json::json!({
        "messages": messages,
        "stream": true,
        "temperature": temperature,
        "max_tokens": max_tokens,
        // Qwen3 같은 "생각 모드" 모델은 끄고 바로 답하게 한다
        "chat_template_kwargs": { "enable_thinking": false },
    });
    let res = reqwest::Client::new()
        .post(format!("http://127.0.0.1:{port}/v1/chat/completions"))
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("LLM 에 연결하지 못했어요: {e}"))?;
    if !res.status().is_success() {
        let code = res.status().as_u16();
        let text = res.text().await.unwrap_or_default();
        return Err(format!("LLM 오류 (HTTP {code}) {}", text.chars().take(300).collect::<String>()));
    }

    let mut full = String::new();
    let mut buf = String::new();
    let mut stream = res.bytes_stream();
    'outer: while let Some(chunk) = stream.next().await {
        if state.cancel_chat.load(Ordering::SeqCst) {
            break;
        }
        let bytes = chunk.map_err(|e| e.to_string())?;
        buf.push_str(&String::from_utf8_lossy(&bytes));
        while let Some(i) = buf.find('\n') {
            let line: String = buf.drain(..=i).collect();
            let line = line.trim();
            let Some(data) = line.strip_prefix("data:") else { continue };
            let data = data.trim();
            if data == "[DONE]" {
                break 'outer;
            }
            if let Some(piece) = parse_delta(data) {
                if !piece.is_empty() {
                    full.push_str(&piece);
                    let _ = on_token.send(piece);
                }
            }
        }
    }
    Ok(full)
}

/// SSE 한 줄의 JSON 에서 새로 나온 글자만 꺼낸다
pub fn parse_delta(data: &str) -> Option<String> {
    let v: serde_json::Value = serde_json::from_str(data).ok()?;
    v.get("choices")?
        .get(0)?
        .get("delta")?
        .get("content")?
        .as_str()
        .map(str::to_string)
}

#[tauri::command]
pub fn llm_cancel_chat(state: State<'_, LlmState>) {
    state.cancel_chat.store(true, Ordering::SeqCst);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn delta_parsing() {
        let d = r#"{"choices":[{"index":0,"delta":{"content":"안녕"}}]}"#;
        assert_eq!(parse_delta(d).as_deref(), Some("안녕"));
        assert_eq!(parse_delta(r#"{"choices":[{"delta":{"role":"assistant"}}]}"#), None);
        assert_eq!(parse_delta("not json"), None);
    }

    #[test]
    fn model_names_are_checked() {
        assert!(safe_name("Qwen3-4B-Q4_K_M.gguf").is_ok());
        assert!(safe_name("../x.gguf").is_err());
        assert!(safe_name("a/b.gguf").is_err());
        assert!(safe_name("model.bin").is_err());
    }
}
