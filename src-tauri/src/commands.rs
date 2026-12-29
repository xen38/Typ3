use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::thread;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, State};
use base64::Engine;

// ─────────────────────────────────────────────────────────────────────────────
// Serialization types matching the TypeScript FileIO contract
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReadResult {
    pub text: String,
    pub encoding: EncodingInfo,
    pub size: u64,
    pub mtime_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EncodingInfo {
    pub charset: String,
    pub has_bom: bool,
    pub line_ending: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WriteOptions {
    pub path: String,
    pub text: String,
    #[serde(default)]
    pub bytes: Option<String>,
    #[serde(default)]
    pub encoding: Option<WriteEncoding>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WriteEncoding {
    #[serde(default)]
    pub charset: Option<String>,
    #[serde(default)]
    pub has_bom: Option<bool>,
    #[serde(default)]
    pub line_ending: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WriteResult {
    pub version: u64,
    pub mtime_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StatResult {
    pub exists: bool,
    pub size: u64,
    pub mtime_ms: i64,
    pub is_read_only: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WatchEvent {
    pub r#type: String,
    pub path: String,
}

// ─────────────────────────────────────────────────────────────────────────────
// Watch state: tracks active polling watchers by ID
// ─────────────────────────────────────────────────────────────────────────────

pub struct WatchState {
    pub watchers: Mutex<HashMap<String, (thread::JoinHandle<()>, std::sync::mpsc::Sender<()>)>>,
}

impl WatchState {
    pub fn new() -> Self {
        Self {
            watchers: Mutex::new(HashMap::new()),
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn detect_encoding(data: &[u8]) -> (String, bool, Vec<u8>) {
    // UTF-8 BOM: EF BB BF
    if data.len() >= 3 && data[0] == 0xEF && data[1] == 0xBB && data[2] == 0xBF {
        return ("UTF-8".to_string(), true, data[3..].to_vec());
    }
    // UTF-16 LE BOM: FF FE
    if data.len() >= 2 && data[0] == 0xFF && data[1] == 0xFE {
        return ("UTF-16LE".to_string(), true, data[2..].to_vec());
    }
    // UTF-16 BE BOM: FE FF
    if data.len() >= 2 && data[0] == 0xFE && data[1] == 0xFF {
        return ("UTF-16BE".to_string(), true, data[2..].to_vec());
    }
    ("UTF-8".to_string(), false, data.to_vec())
}

fn detect_line_ending(text: &str) -> String {
    if text.contains("\r\n") {
        "CRLF".to_string()
    } else if text.contains('\r') {
        "CR".to_string()
    } else {
        "LF".to_string()
    }
}

fn decode_body(body: &[u8], charset: &str) -> String {
    match charset {
        "UTF-16LE" => String::from_utf16_lossy(
            body.chunks_exact(2)
                .map(|c| u16::from_le_bytes([c[0], c[1]]))
                .collect::<Vec<_>>()
                .as_slice(),
        ),
        "UTF-16BE" => String::from_utf16_lossy(
            body.chunks_exact(2)
                .map(|c| u16::from_be_bytes([c[0], c[1]]))
                .collect::<Vec<_>>()
                .as_slice(),
        ),
        _ => String::from_utf8_lossy(body).to_string(),
    }
}

fn is_read_only(path: &Path) -> bool {
    if let Ok(metadata) = std::fs::metadata(path) {
        metadata.permissions().readonly()
    } else {
        false
    }
}

static WATCH_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

fn temp_path_in_dir(target: &Path) -> Option<PathBuf> {
    let dir = target.parent()?;
    let base = target.file_name()?;
    let suffix = format!(
        "{:x}-{:x}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0),
        WATCH_COUNTER.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
    );
    Some(dir.join(format!(".typ3-tmp-{}-{}", suffix, base.to_string_lossy())))
}

// ─────────────────────────────────────────────────────────────────────────────
// Commands
// ─────────────────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn read_file(path: String) -> Result<ReadResult, String> {
    let path = PathBuf::from(path);
    let data = std::fs::read(&path)
        .map_err(|e| format!("Failed to read file {}: {}", path.display(), e))?;
    let metadata = std::fs::metadata(&path)
        .map_err(|e| format!("Failed to stat file {}: {}", path.display(), e))?;
    let mtime_ms = metadata
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0);

    let (charset, has_bom, body) = detect_encoding(&data);
    let text = decode_body(&body, &charset);
    let line_ending = detect_line_ending(&text);

    Ok(ReadResult {
        text,
        encoding: EncodingInfo {
            charset,
            has_bom,
            line_ending,
        },
        size: data.len() as u64,
        mtime_ms,
    })
}

#[tauri::command]
pub async fn read_buffer(path: String) -> Result<Vec<u8>, String> {
    let path = PathBuf::from(path);
    std::fs::read(&path)
        .map_err(|e| format!("Failed to read file {}: {}", path.display(), e))
}

#[tauri::command]
pub async fn write_file(opts: WriteOptions) -> Result<WriteResult, String> {
    let target = PathBuf::from(&opts.path);
    let temp = temp_path_in_dir(&target).ok_or_else(|| {
        format!("Cannot determine temp path for {}", opts.path)
    })?;

    // Encode content: raw bytes (base64) take precedence for binary save-back.
    let bytes = match &opts.bytes {
        Some(b64) => base64_decode(b64)?,
        None => encode_content(&opts.text, &opts.encoding),
    };

    // Write to temp file.
    std::fs::write(&temp, &bytes)
        .map_err(|e| format!("Failed to write temp file: {}", e))?;

    // Fsync the temp file before renaming.
    if let Ok(file) = std::fs::File::open(&temp) {
        let _ = file.sync_all();
    }

    // Atomic replace of the target.
    // On Windows, remove the target first if it exists (rename-over-existing
    // can fail on some Windows configurations).
    if target.exists() {
        std::fs::remove_file(&target)
            .map_err(|e| format!("Failed to remove target file: {}", e))?;
    }
    std::fs::rename(&temp, &target)
        .map_err(|e| format!("Failed to rename temp file: {}", e))?;

    let metadata = std::fs::metadata(&target)
        .map_err(|e| format!("Failed to stat written file: {}", e))?;
    let mtime_ms = metadata
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0);

    Ok(WriteResult {
        version: 1,
        mtime_ms,
    })
}

fn encode_content(text: &str, encoding: &Option<WriteEncoding>) -> Vec<u8> {
    let enc = encoding.as_ref();
    let charset = enc.and_then(|e| e.charset.as_deref()).unwrap_or("UTF-8");
    let bom = enc.and_then(|e| e.has_bom).unwrap_or(false);
    let line_ending = enc.and_then(|e| e.line_ending.as_deref()).unwrap_or("LF");

    // Normalize line endings first.
    let normalized = match line_ending {
        "CRLF" => text.replace("\r\n", "\n").replace('\n', "\r\n"),
        "LF" => text.replace("\r\n", "\n").replace('\r', "\n"),
        _ => text.to_string(),
    };

    let mut parts: Vec<Vec<u8>> = Vec::new();

    match charset {
        "UTF-16LE" => {
            if bom {
                parts.push(vec![0xFF, 0xFE]);
            }
            let mut buf = Vec::new();
            for c in normalized.encode_utf16() {
                buf.push((c & 0xFF) as u8);
                buf.push((c >> 8) as u8);
            }
            parts.push(buf);
        }
        "UTF-16BE" => {
            if bom {
                parts.push(vec![0xFE, 0xFF]);
            }
            let mut buf = Vec::new();
            for c in normalized.encode_utf16() {
                buf.push((c >> 8) as u8);
                buf.push((c & 0xFF) as u8);
            }
            parts.push(buf);
        }
        _ => {
            // UTF-8
            if bom {
                parts.push(vec![0xEF, 0xBB, 0xBF]);
            }
            parts.push(normalized.into_bytes());
        }
    }

    parts.concat()
}

fn base64_decode(input: &str) -> Result<Vec<u8>, String> {
    base64::engine::general_purpose::STANDARD
        .decode(input)
        .map_err(|e| format!("Failed to decode base64: {}", e))
}

#[tauri::command]
pub async fn stat_file(path: String) -> Result<StatResult, String> {
    let path = PathBuf::from(path);
    match std::fs::metadata(&path) {
        Ok(metadata) => {
            let mtime_ms = metadata
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as i64)
                .unwrap_or(0);
            Ok(StatResult {
                exists: true,
                size: metadata.len(),
                mtime_ms,
                is_read_only: is_read_only(&path),
            })
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(StatResult {
            exists: false,
            size: 0,
            mtime_ms: 0,
            is_read_only: false,
        }),
        Err(e) => Err(format!("Failed to stat file {}: {}", path.display(), e)),
    }
}

#[tauri::command]
pub async fn watch_start(
    path: String,
    app: AppHandle,
    state: State<'_, WatchState>,
) -> Result<String, String> {
    let path_buf = PathBuf::from(&path);
    let watch_id = format!("{:x}", now_ms());

    let (stop_tx, stop_rx) = std::sync::mpsc::channel();
    let app_clone = app.clone();
    let handle = thread::spawn(move || {
        let mut last_mtime: Option<u64> = None;
        let mut last_size: Option<u64> = None;
        let mut last_exists = true;

        loop {
            // Poll every 2 seconds, but stop immediately if requested.
            if stop_rx.recv_timeout(std::time::Duration::from_millis(2000)).is_ok() {
                return;
            }

            let stat = match std::fs::metadata(&path_buf) {
                Ok(m) => m,
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                    if last_exists {
                        let _ = app_clone.emit(
                            "typ3-file-event",
                            WatchEvent {
                                r#type: "unlink".to_string(),
                                path: path.clone(),
                            },
                        );
                        last_exists = false;
                        last_mtime = None;
                        last_size = None;
                    }
                    continue;
                }
                Err(_) => continue,
            };

            let mtime = metadata_modified_ms(&stat);
            let size = stat.len();

            if last_exists {
                if let (Some(lm), Some(ls)) = (last_mtime, last_size) {
                    if mtime != Some(lm) || size != ls {
                        let _ = app_clone.emit(
                            "typ3-file-event",
                            WatchEvent {
                                r#type: "change".to_string(),
                                path: path.clone(),
                            },
                        );
                    }
                }
            } else {
                let _ = app_clone.emit(
                    "typ3-file-event",
                    WatchEvent {
                        r#type: "change".to_string(),
                        path: path.clone(),
                    },
                );
                last_exists = true;
            }

            last_mtime = mtime;
            last_size = Some(size);
        }
    });

    state.watchers.lock().unwrap().insert(watch_id.clone(), (handle, stop_tx));
    Ok(watch_id)
}

fn metadata_modified_ms(m: &std::fs::Metadata) -> Option<u64> {
    m.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
}

/// Execute a registered keyboard shortcut by id. Emits a `typ3-execute-shortcut`
/// event that the frontend listens for and routes to the global KeyboardManager,
/// allowing external agents (via Tauri IPC) to trigger app shortcuts.
#[tauri::command]
pub async fn execute_shortcut(app: AppHandle, shortcut_id: String) -> Result<(), String> {
  app.emit("typ3-execute-shortcut", serde_json::json!({ "shortcut_id": shortcut_id }))
    .map_err(|e| format!("Failed to emit shortcut event: {}", e))?;
  Ok(())
}

#[tauri::command]
pub async fn watch_stop(watch_id: String, state: State<'_, WatchState>) -> Result<(), String> {
    if let Some((handle, stop_tx)) = state.watchers.lock().unwrap().remove(&watch_id) {
        // Signal the watcher thread to stop, then join it.
        let _ = stop_tx.send(());
        let _ = handle.join();
    }
    Ok(())
}

// Normalize path separators for cross-platform display.
pub fn normalize_separators(path: &str) -> String {
    path.replace('\\', "/")
}

// Extract the last path component (file name) in a cross-platform way.
pub fn file_name_from_path(path: &str) -> String {
    Path::new(path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(path)
        .to_string()
}
