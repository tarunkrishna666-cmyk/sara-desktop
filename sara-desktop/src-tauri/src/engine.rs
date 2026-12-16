use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use freefall_client_core::safety::KillSwitch;
use freefall_client_core::transport::{Incoming, Transport, WsTransport};
use freefall_protocol::{
    encode, ev, BrainEvent, ConfirmReply, DisplayInfo, InputNack, Mode, NackScope, SessionCreate,
    DEFAULT_BRAIN_URL,
};
use serde::Serialize;
use serde_json::json;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineStatusPayload {
    pub connected: bool,
    pub connecting: bool,
    pub session_id: Option<String>,
    pub provider: Option<String>,
    pub decider: Option<String>,
    pub last_error: Option<String>,
    pub kill_switch_stopped: bool,
    pub endpoint: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum FrontendBrainEvent {
    Say {
        text: String,
    },
    Label {
        label: String,
        detail: Option<String>,
    },
    TaskUpdated {
        task_id: String,
        state: String,
        title: String,
    },
    ConfirmRequest {
        confirm_id: String,
        summary: String,
    },
    Error {
        code: String,
        message: String,
    },
}

pub enum WorkerCmd {
    SendText(String),
    ConfirmReply { confirm_id: String, approved: bool },
    EmergencyStop,
    Disconnect,
}

pub struct EngineShared {
    pub connected: bool,
    pub connecting: bool,
    pub session_id: Option<String>,
    pub provider: Option<String>,
    pub decider: Option<String>,
    pub last_error: Option<String>,
    pub kill_switch: KillSwitch,
    pub cmd_tx: Option<Sender<WorkerCmd>>,
    pub brain_child: Option<Child>,
}

impl Default for EngineShared {
    fn default() -> Self {
        Self {
            connected: false,
            connecting: false,
            session_id: None,
            provider: None,
            decider: None,
            last_error: None,
            kill_switch: KillSwitch::new(),
            cmd_tx: None,
            brain_child: None,
        }
    }
}

impl EngineShared {
    pub fn snapshot(&self) -> EngineStatusPayload {
        EngineStatusPayload {
            connected: self.connected,
            connecting: self.connecting,
            session_id: self.session_id.clone(),
            provider: self.provider.clone(),
            decider: self.decider.clone(),
            last_error: self.last_error.clone(),
            kill_switch_stopped: self.kill_switch.stopped(),
            endpoint: DEFAULT_BRAIN_URL.to_string(),
        }
    }
}

pub struct EngineState {
    pub shared: Arc<Mutex<EngineShared>>,
}

impl Default for EngineState {
    fn default() -> Self {
        Self {
            shared: Arc::new(Mutex::new(EngineShared::default())),
        }
    }
}

impl EngineState {
    pub fn snapshot(&self) -> EngineStatusPayload {
        self.shared.lock().expect("engine lock").snapshot()
    }
}

impl Drop for EngineState {
    fn drop(&mut self) {
        shutdown_engine(&self.shared);
    }
}

/// Gracefully closes stdin (triggering `FREEFALL_EXIT_WITH_APP=1` EOF exit)
/// and falls back to bounded termination so no orphaned Python process remains.
pub fn shutdown_child(mut child: Child) {
    drop(child.stdin.take());
    let deadline = Instant::now() + Duration::from_millis(1200);
    loop {
        match child.try_wait() {
            Ok(Some(_)) => return,
            Ok(None) if Instant::now() < deadline => {
                std::thread::sleep(Duration::from_millis(60));
            }
            _ => break,
        }
    }
    let _ = child.kill();
    let _ = child.wait();
}

pub fn shutdown_engine(shared: &Arc<Mutex<EngineShared>>) {
    let (tx, child) = {
        let mut guard = match shared.lock() {
            Ok(g) => g,
            Err(_) => return,
        };
        guard.connected = false;
        guard.connecting = false;
        guard.session_id = None;
        (guard.cmd_tx.take(), guard.brain_child.take())
    };
    if let Some(tx) = tx {
        let _ = tx.send(WorkerCmd::Disconnect);
    }
    if let Some(child) = child {
        shutdown_child(child);
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PythonCandidate {
    pub source: &'static str,
    pub path: PathBuf,
    pub require_file_exists: bool,
}

pub fn dev_venv_python_path(manifest_dir: &std::path::Path) -> Option<PathBuf> {
    let repo_root = manifest_dir.parent()?.parent()?;
    Some(
        repo_root
            .join(".venv")
            .join("Scripts")
            .join("python.exe"),
    )
}

pub fn candidate_python_paths(
    sara_python: Option<&str>,
    manifest_dir: &std::path::Path,
    local_app_data: Option<&str>,
) -> Vec<PythonCandidate> {
    let mut out = Vec::new();
    if let Some(raw) = sara_python.map(str::trim).filter(|s| !s.is_empty()) {
        out.push(PythonCandidate {
            source: "SARA_PYTHON",
            path: PathBuf::from(raw),
            require_file_exists: false,
        });
    }
    if let Some(dev_py) = dev_venv_python_path(manifest_dir) {
        out.push(PythonCandidate {
            source: "repo .venv",
            path: dev_py,
            require_file_exists: true,
        });
    }
    if let Some(local_app) = local_app_data.map(str::trim).filter(|s| !s.is_empty()) {
        out.push(PythonCandidate {
            source: "LOCALAPPDATA SARA venv",
            path: PathBuf::from(local_app)
                .join("SARA")
                .join("freefall-venv")
                .join("Scripts")
                .join("python.exe"),
            require_file_exists: true,
        });
    }
    out.push(PythonCandidate {
        source: "system PATH (python)",
        path: PathBuf::from("python"),
        require_file_exists: false,
    });
    out
}

pub fn resolve_python_with<F>(
    candidates: &[PythonCandidate],
    mut validate: F,
) -> Result<PathBuf, String>
where
    F: FnMut(&PythonCandidate) -> Result<(), String>,
{
    let mut checked = Vec::new();
    for candidate in candidates {
        match validate(candidate) {
            Ok(()) => return Ok(candidate.path.clone()),
            Err(reason) => checked.push(format!(
                "{} ({}): {}",
                candidate.source,
                candidate.path.display(),
                reason
            )),
        }
    }
    Err(format!(
        "No valid Python runtime with freefall.cli found. Checked: {}",
        checked.join("; ")
    ))
}

fn validate_python_candidate(candidate: &PythonCandidate) -> Result<(), String> {
    if candidate.require_file_exists && !candidate.path.exists() {
        return Err("not found".to_string());
    }
    let status = Command::new(&candidate.path)
        .args(["-c", "import freefall.cli"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|e| format!("failed to execute: {e}"))?;
    if status.success() {
        Ok(())
    } else {
        Err("could not import freefall.cli".to_string())
    }
}

fn find_python_executable() -> Result<PathBuf, String> {
    let sara_python = std::env::var("SARA_PYTHON").ok();
    let local_app_data = std::env::var("LOCALAPPDATA").ok();
    let manifest_dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    let candidates = candidate_python_paths(
        sara_python.as_deref(),
        manifest_dir,
        local_app_data.as_deref(),
    );
    resolve_python_with(&candidates, validate_python_candidate)
}

fn spawn_local_brain() -> Result<Child, String> {
    let py = find_python_executable()?;
    Command::new(py)
        .args([
            "-m",
            "freefall.cli",
            "serve",
            "--host",
            "127.0.0.1",
            "--port",
            "8765",
        ])
        .env("FREEFALL_EXIT_WITH_APP", "1")
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Failed to start Python engine: {e}"))
}

fn emit_status(app: &AppHandle, shared: &Arc<Mutex<EngineShared>>) {
    if let Ok(guard) = shared.lock() {
        let _ = app.emit("sara://engine-status", guard.snapshot());
    }
}

/// Non-blocking connect: returns immediately and runs connection + session loop
/// on a dedicated background thread so the Tauri UI thread is never blocked.
pub fn connect(app: AppHandle, state: &EngineState) -> Result<EngineStatusPayload, String> {
    {
        let mut guard = state.shared.lock().expect("engine lock");
        if guard.connected || guard.connecting {
            return Ok(guard.snapshot());
        }
        guard.connecting = true;
        guard.kill_switch = KillSwitch::new();
        guard.last_error = None;
    }
    emit_status(&app, &state.shared);

    let shared = Arc::clone(&state.shared);
    std::thread::Builder::new()
        .name("sara-engine-ws".to_string())
        .spawn(move || {
            let transport = match WsTransport::connect(DEFAULT_BRAIN_URL, Duration::from_secs(1)) {
                Ok(ws) => ws,
                Err(_) => match spawn_local_brain() {
                    Ok(child) => {
                        {
                            let mut guard = shared.lock().expect("engine lock");
                            guard.brain_child = Some(child);
                        }
                        let deadline = Instant::now() + Duration::from_secs(8);
                        loop {
                            {
                                let mut guard = shared.lock().expect("engine lock");
                                if !guard.connecting {
                                    drop(guard);
                                    shutdown_engine(&shared);
                                    emit_status(&app, &shared);
                                    return;
                                }
                                if let Some(child) = guard.brain_child.as_mut() {
                                    if let Ok(Some(exit_status)) = child.try_wait() {
                                        guard.last_error = Some(format!(
                                            "Python engine exited during startup ({exit_status})."
                                        ));
                                        drop(guard);
                                        shutdown_engine(&shared);
                                        emit_status(&app, &shared);
                                        return;
                                    }
                                }
                            }
                            match WsTransport::connect(
                                DEFAULT_BRAIN_URL,
                                Duration::from_millis(500),
                            ) {
                                Ok(ws) => break ws,
                                Err(e) if Instant::now() >= deadline => {
                                    {
                                        let mut guard = shared.lock().expect("engine lock");
                                        guard.last_error =
                                            Some(format!("Engine connection timed out: {e}"));
                                    }
                                    shutdown_engine(&shared);
                                    emit_status(&app, &shared);
                                    return;
                                }
                                Err(_) => std::thread::sleep(Duration::from_millis(250)),
                            }
                        }
                    }
                    Err(e) => {
                        {
                            let mut guard = shared.lock().expect("engine lock");
                            guard.connecting = false;
                            guard.last_error = Some(e);
                        }
                        emit_status(&app, &shared);
                        return;
                    }
                },
            };

            let (tx, rx) = mpsc::channel();
            {
                let mut guard = shared.lock().expect("engine lock");
                if !guard.connecting {
                    drop(guard);
                    shutdown_engine(&shared);
                    emit_status(&app, &shared);
                    return;
                }
                guard.cmd_tx = Some(tx);
            }

            let app_for_event = app.clone();
            let app_for_status = app.clone();
            let status_shared = Arc::clone(&shared);
            run_session_loop(
                transport,
                rx,
                &shared,
                move |event| {
                    let _ = app_for_event.emit("sara://brain-event", event);
                },
                move || {
                    emit_status(&app_for_status, &status_shared);
                },
            );
        })
        .map_err(|e| {
            let mut guard = state.shared.lock().expect("engine lock");
            guard.connecting = false;
            guard.last_error = Some(format!("Failed to spawn engine worker thread: {e}"));
            guard.last_error.clone().unwrap()
        })?;

    Ok(state.snapshot())
}

pub fn build_session_create(os_name: &str) -> SessionCreate {
    SessionCreate {
        client: "sara-desktop/0.2".to_string(),
        displays: vec![DisplayInfo {
            id: 1,
            width_pt: 1920.0,
            height_pt: 1080.0,
            scale: 1.0,
            origin: [0.0, 0.0],
        }],
        modes: vec![Mode::DryRun],
        mode: Mode::DryRun,
        input_backend: "none".to_string(),
        target_app: None,
        capabilities: Vec::new(),
        drive_consent: Some(false),
        platform: Some(os_name.to_string()),
    }
}

pub fn run_session_loop<T, FEvent, FStatus>(
    mut transport: T,
    rx: Receiver<WorkerCmd>,
    shared: &Arc<Mutex<EngineShared>>,
    mut on_event: FEvent,
    mut on_status: FStatus,
) where
    T: Transport,
    FEvent: FnMut(FrontendBrainEvent),
    FStatus: FnMut(),
{
    struct SessionCleanupGuard<'a> {
        shared: &'a Arc<Mutex<EngineShared>>,
    }
    impl Drop for SessionCleanupGuard<'_> {
        fn drop(&mut self) {
            shutdown_engine(self.shared);
        }
    }

    let _cleanup = SessionCleanupGuard { shared };
    let started = Instant::now();
    let handshake_deadline = started + Duration::from_secs(5);
    let mut seq_id: u64 = 1;
    let mut session_id: Option<String> = None;

    let create_payload = build_session_create(std::env::consts::OS);
    let init_msg = encode(
        ev::SESSION_CREATE,
        None,
        started.elapsed().as_secs_f64(),
        seq_id,
        &create_payload,
    );
    if let Err(e) = transport.send_text(init_msg) {
        let mut guard = shared.lock().expect("engine lock");
        guard.connected = false;
        guard.connecting = false;
        guard.cmd_tx = None;
        guard.last_error = Some(format!("Failed to initialize session: {e}"));
        drop(guard);
        on_status();
        return;
    }

    loop {
        while let Ok(cmd) = rx.try_recv() {
            seq_id += 1;
            let ts = started.elapsed().as_secs_f64();
            let stopped = shared.lock().expect("engine lock").kill_switch.stopped();

            match cmd {
                WorkerCmd::SendText(text) => {
                    if stopped {
                        on_event(FrontendBrainEvent::Error {
                            code: "kill_switch_active".to_string(),
                            message: "Emergency Stop is active. Reconnect to start a new session."
                                .to_string(),
                        });
                        continue;
                    }
                    let msg = encode(
                        ev::INPUT_TEXT_APPEND,
                        session_id.as_deref(),
                        ts,
                        seq_id,
                        &json!({ "text": text }),
                    );
                    if let Err(e) = transport.send_text(msg) {
                        on_event(FrontendBrainEvent::Error {
                            code: "send_failed".to_string(),
                            message: e,
                        });
                    }
                }
                WorkerCmd::ConfirmReply {
                    confirm_id,
                    approved,
                } => {
                    let effective_approved = approved && !stopped;
                    let msg = encode(
                        ev::CONFIRM_REPLY,
                        session_id.as_deref(),
                        ts,
                        seq_id,
                        &ConfirmReply {
                            confirm_id,
                            approved: effective_approved,
                        },
                    );
                    let _ = transport.send_text(msg);
                }
                WorkerCmd::EmergencyStop => {
                    {
                        let mut guard = shared.lock().expect("engine lock");
                        guard
                            .kill_switch
                            .trigger("Emergency stop requested from SARA Desktop");
                    }
                    let msg = encode(
                        ev::INPUT_NACK,
                        session_id.as_deref(),
                        ts,
                        seq_id,
                        &InputNack {
                            scope: NackScope::Escape,
                            cmd_ids: Vec::new(),
                            released: Vec::new(),
                        },
                    );
                    let _ = transport.send_text(msg);
                    on_status();
                }
                WorkerCmd::Disconnect => {
                    let mut guard = shared.lock().expect("engine lock");
                    guard.connected = false;
                    guard.connecting = false;
                    guard.session_id = None;
                    guard.cmd_tx = None;
                    drop(guard);
                    on_status();
                    return;
                }
            }
        }

        match transport.recv(Duration::from_millis(80)) {
            Ok(Some(Incoming::Text(raw))) => match BrainEvent::parse(&raw) {
                Ok(BrainEvent::SessionCreated(created)) => {
                    session_id = Some(created.session.clone());
                    let mut guard = shared.lock().expect("engine lock");
                    guard.connected = true;
                    guard.connecting = false;
                    guard.session_id = Some(created.session);
                    guard.provider = created.provider;
                    guard.decider = created.decider;
                    guard.last_error = None;
                    drop(guard);
                    on_status();
                }
                Ok(BrainEvent::Say(s)) => on_event(FrontendBrainEvent::Say { text: s.text }),
                Ok(BrainEvent::Label(l)) => on_event(FrontendBrainEvent::Label {
                    label: l.label,
                    detail: l.detail,
                }),
                Ok(BrainEvent::TaskUpdated(t)) => on_event(FrontendBrainEvent::TaskUpdated {
                    task_id: t.task_id.to_string(),
                    state: t.state,
                    title: t.title,
                }),
                Ok(BrainEvent::ConfirmRequest(r)) => on_event(FrontendBrainEvent::ConfirmRequest {
                    confirm_id: r.confirm_id,
                    summary: r.summary,
                }),
                Ok(BrainEvent::Error(e)) => on_event(FrontendBrainEvent::Error {
                    code: e.code,
                    message: e.message,
                }),
                Ok(_) => {}
                Err(e) => on_event(FrontendBrainEvent::Error {
                    code: "protocol_parse".to_string(),
                    message: e,
                }),
            },
            Ok(Some(Incoming::Binary(_))) | Ok(None) => {
                if session_id.is_none() && Instant::now() >= handshake_deadline {
                    let mut guard = shared.lock().expect("engine lock");
                    guard.last_error = Some(
                        "Timed out waiting for session.created from Python engine.".to_string(),
                    );
                    drop(guard);
                    on_status();
                    return;
                }
            }
            Ok(Some(Incoming::Closed)) => {
                let mut guard = shared.lock().expect("engine lock");
                guard.last_error = Some("Engine WebSocket connection closed.".to_string());
                drop(guard);
                on_status();
                return;
            }
            Err(e) => {
                let mut guard = shared.lock().expect("engine lock");
                guard.last_error = Some(format!("Engine connection lost: {e}"));
                drop(guard);
                on_status();
                return;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use freefall_client_core::transport::mem_pair;

    #[test]
    fn session_create_enforces_dry_run_and_no_drive_consent() {
        let sc = build_session_create("windows");
        assert_eq!(sc.mode, Mode::DryRun);
        assert_eq!(sc.modes, vec![Mode::DryRun]);
        assert_eq!(sc.drive_consent, Some(false));
        assert_eq!(sc.platform.as_deref(), Some("windows"));
    }

    #[test]
    fn emergency_stop_blocks_subsequent_text_and_approval() {
        let (client_tx, mut brain_tx) = mem_pair();
        let shared = Arc::new(Mutex::new(EngineShared::default()));
        let (cmd_tx, cmd_rx) = mpsc::channel();
        {
            let mut guard = shared.lock().expect("lock");
            guard.cmd_tx = Some(cmd_tx.clone());
        }

        let events = Arc::new(Mutex::new(Vec::<FrontendBrainEvent>::new()));
        let events_clone = Arc::clone(&events);
        let shared_clone = Arc::clone(&shared);

        let handle = std::thread::spawn(move || {
            run_session_loop(
                client_tx,
                cmd_rx,
                &shared_clone,
                move |ev| {
                    events_clone.lock().expect("ev").push(ev);
                },
                || {},
            );
        });

        let first = brain_tx.recv(Duration::from_secs(2)).unwrap().unwrap();
        assert!(matches!(first, Incoming::Text(ref t) if t.contains("session.create")));
        let created_json = encode(
            ev::SESSION_CREATED,
            Some("sess-1"),
            0.1,
            1,
            &json!({ "session": "sess-1", "brain": "freefall-test" }),
        );
        brain_tx.send_text(created_json).unwrap();
        std::thread::sleep(Duration::from_millis(100));
        assert!(shared.lock().expect("lock").connected);

        // Trigger Emergency Stop, then attempt SendText and ConfirmReply(approved=true)
        cmd_tx.send(WorkerCmd::EmergencyStop).unwrap();
        cmd_tx
            .send(WorkerCmd::SendText("should be blocked".into()))
            .unwrap();
        cmd_tx
            .send(WorkerCmd::ConfirmReply {
                confirm_id: "c-1".into(),
                approved: true,
            })
            .unwrap();

        let nack_msg = brain_tx.recv(Duration::from_secs(2)).unwrap().unwrap();
        assert!(matches!(nack_msg, Incoming::Text(ref t) if t.contains("computer.input.nack")));
        assert!(matches!(nack_msg, Incoming::Text(ref t) if t.contains("escape")));

        // ConfirmReply must be forced to approved: false after Emergency Stop
        let reply_msg = brain_tx.recv(Duration::from_secs(2)).unwrap().unwrap();
        assert!(matches!(reply_msg, Incoming::Text(ref t) if t.contains("\"approved\":false")));

        // SendText must have been blocked (no input.text.append arrives)
        assert!(brain_tx.recv(Duration::from_millis(120)).unwrap().is_none());

        cmd_tx.send(WorkerCmd::Disconnect).unwrap();
        handle.join().unwrap();
        assert!(!shared.lock().expect("lock").connected);
        assert!(events.lock().expect("ev").iter().any(
            |e| matches!(e, FrontendBrainEvent::Error { code, .. } if code == "kill_switch_active")
        ));
    }

    #[test]
    fn python_candidate_order_prioritizes_env_then_dev_venv_then_localappdata_then_system() {
        let manifest = PathBuf::from("repo")
            .join("sara-desktop")
            .join("src-tauri");
        let candidates = candidate_python_paths(
            Some("C:\\custom\\python.exe"),
            &manifest,
            Some("C:\\Users\\test\\AppData\\Local"),
        );
        let sources: Vec<&str> = candidates.iter().map(|c| c.source).collect();
        assert_eq!(
            sources,
            vec![
                "SARA_PYTHON",
                "repo .venv",
                "LOCALAPPDATA SARA venv",
                "system PATH (python)",
            ]
        );
        assert_eq!(
            candidates[1].path,
            PathBuf::from("repo")
                .join(".venv")
                .join("Scripts")
                .join("python.exe")
        );
        assert_eq!(
            candidates[2].path,
            PathBuf::from("C:\\Users\\test\\AppData\\Local")
                .join("SARA")
                .join("freefall-venv")
                .join("Scripts")
                .join("python.exe")
        );
    }

    #[test]
    fn python_resolver_picks_first_valid_and_reports_all_checked_on_failure() {
        let manifest = PathBuf::from("repo")
            .join("sara-desktop")
            .join("src-tauri");
        let candidates = candidate_python_paths(
            Some("bad-python"),
            &manifest,
            Some("C:\\Users\\test\\AppData\\Local"),
        );

        let chosen = resolve_python_with(&candidates, |c| {
            if c.source == "repo .venv" {
                Ok(())
            } else {
                Err("missing".to_string())
            }
        })
        .unwrap();
        assert_eq!(
            chosen,
            PathBuf::from("repo")
                .join(".venv")
                .join("Scripts")
                .join("python.exe")
        );

        let err = resolve_python_with(&candidates, |_| Err("not found".to_string())).unwrap_err();
        assert!(err.contains("SARA_PYTHON"));
        assert!(err.contains("repo .venv"));
        assert!(err.contains("LOCALAPPDATA SARA venv"));
        assert!(err.contains("system PATH (python)"));
    }

    #[test]
    fn unexpected_disconnect_and_double_shutdown_clean_up_state_safely() {
        let (client_tx, mut brain_tx) = mem_pair();
        let shared = Arc::new(Mutex::new(EngineShared::default()));
        let (cmd_tx, cmd_rx) = mpsc::channel();
        {
            let mut guard = shared.lock().expect("lock");
            guard.cmd_tx = Some(cmd_tx);
            guard.connecting = true;
        }
        let shared_clone = Arc::clone(&shared);
        let handle = std::thread::spawn(move || {
            run_session_loop(client_tx, cmd_rx, &shared_clone, |_| {}, || {});
        });

        let _ = brain_tx.recv(Duration::from_secs(2)).unwrap().unwrap();
        let created_json = encode(
            ev::SESSION_CREATED,
            Some("sess-drop"),
            0.1,
            1,
            &json!({ "session": "sess-drop", "brain": "freefall-test" }),
        );
        brain_tx.send_text(created_json).unwrap();
        std::thread::sleep(Duration::from_millis(100));
        assert!(shared.lock().expect("lock").connected);

        // Simulate unexpected server drop
        drop(brain_tx);
        handle.join().unwrap();

        let guard = shared.lock().expect("lock");
        assert!(!guard.connected);
        assert!(!guard.connecting);
        assert!(guard.session_id.is_none());
        assert!(guard.cmd_tx.is_none());
        drop(guard);

        // Calling shutdown_engine again must be a safe no-op
        shutdown_engine(&shared);
        assert!(!shared.lock().expect("lock").connected);
    }

    #[test]
    fn engine_state_drop_runs_cleanly() {
        let state = EngineState::default();
        drop(state);
    }
}
