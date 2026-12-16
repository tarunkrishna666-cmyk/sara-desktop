pub mod engine;

use engine::{EngineState, EngineStatusPayload, WorkerCmd};
use freefall_client_core::safety::KillSwitch;
use freefall_protocol::{DEFAULT_BRAIN_URL, Mode};
use serde::Serialize;
use tauri::{AppHandle, State};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SafetyPosture {
    pub default_mode: String,
    pub drive_mode_enabled: bool,
    pub kill_switch_ready: bool,
    pub gestures_enabled_by_default: bool,
    pub camera_requires_explicit_permission: bool,
    pub brain_endpoint: String,
    pub platform: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatus {
    pub app_name: String,
    pub stage: String,
    pub brain_connected: bool,
    pub safety: SafetyPosture,
}

pub fn current_safety_posture() -> SafetyPosture {
    let default_mode = Mode::DryRun;
    let kill_switch = KillSwitch::new();
    SafetyPosture {
        default_mode: format!("{default_mode:?}"),
        drive_mode_enabled: false,
        kill_switch_ready: !kill_switch.stopped(),
        gestures_enabled_by_default: false,
        camera_requires_explicit_permission: true,
        brain_endpoint: DEFAULT_BRAIN_URL.to_string(),
        platform: std::env::consts::OS.to_string(),
    }
}

pub mod commands {
    use super::*;

    #[tauri::command]
    pub fn get_app_status(state: State<'_, EngineState>) -> AppStatus {
        let engine = state.snapshot();
        AppStatus {
            app_name: "SARA Desktop".to_string(),
            stage: "0.2 Engine Integration".to_string(),
            brain_connected: engine.connected,
            safety: current_safety_posture(),
        }
    }

    #[tauri::command]
    pub fn get_safety_posture() -> SafetyPosture {
        current_safety_posture()
    }

    #[tauri::command]
    pub fn get_engine_status(state: State<'_, EngineState>) -> EngineStatusPayload {
        state.snapshot()
    }

    #[tauri::command]
    pub fn connect_engine(
        app: AppHandle,
        state: State<'_, EngineState>,
    ) -> Result<EngineStatusPayload, String> {
        engine::connect(app, &state)
    }

    #[tauri::command]
    pub fn disconnect_engine(state: State<'_, EngineState>) -> EngineStatusPayload {
        engine::shutdown_engine(&state.shared);
        state.snapshot()
    }

    #[tauri::command]
    pub fn send_chat_message(state: State<'_, EngineState>, text: String) -> Result<(), String> {
        let trimmed = text.trim();
        if trimmed.is_empty() {
            return Err("Message cannot be empty.".to_string());
        }
        let guard = state.shared.lock().expect("engine lock");
        if guard.kill_switch.stopped() {
            return Err("Emergency Stop is active. Reconnect before sending messages.".to_string());
        }
        if !guard.connected {
            return Err("Python intelligence engine is disconnected.".to_string());
        }
        let tx = guard
            .cmd_tx
            .as_ref()
            .ok_or_else(|| "Engine worker channel is unavailable.".to_string())?;
        tx.send(WorkerCmd::SendText(trimmed.to_string()))
            .map_err(|_| "Failed to deliver message to engine worker.".to_string())
    }

    #[tauri::command]
    pub fn reply_confirmation(
        state: State<'_, EngineState>,
        confirm_id: String,
        approved: bool,
    ) -> Result<(), String> {
        let guard = state.shared.lock().expect("engine lock");
        if approved && guard.kill_switch.stopped() {
            return Err("Cannot approve action while Emergency Stop is active.".to_string());
        }
        let tx = guard
            .cmd_tx
            .as_ref()
            .ok_or_else(|| "Engine worker is not connected.".to_string())?;
        tx.send(WorkerCmd::ConfirmReply {
            confirm_id,
            approved,
        })
        .map_err(|_| "Failed to send confirmation reply.".to_string())
    }

    #[tauri::command]
    pub fn emergency_stop(state: State<'_, EngineState>) -> Result<EngineStatusPayload, String> {
        let guard = state.shared.lock().expect("engine lock");
        if !guard.connected {
            return Err("Cannot trigger Emergency Stop while engine is disconnected.".to_string());
        }
        let tx = guard
            .cmd_tx
            .as_ref()
            .ok_or_else(|| "Engine worker is unavailable.".to_string())?;
        tx.send(WorkerCmd::EmergencyStop)
            .map_err(|_| "Failed to send Emergency Stop to engine worker.".to_string())?;
        drop(guard);
        Ok(state.snapshot())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(EngineState::default())
        .invoke_handler(tauri::generate_handler![
            commands::get_app_status,
            commands::get_safety_posture,
            commands::get_engine_status,
            commands::connect_engine,
            commands::disconnect_engine,
            commands::send_chat_message,
            commands::reply_confirmation,
            commands::emergency_stop
        ])
        .run(tauri::generate_context!())
        .expect("error while running SARA Desktop");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn safety_defaults_enforce_dry_run_and_disabled_camera() {
        let posture = current_safety_posture();
        assert_eq!(posture.default_mode, "DryRun");
        assert!(!posture.drive_mode_enabled);
        assert!(posture.kill_switch_ready);
        assert!(!posture.gestures_enabled_by_default);
        assert!(posture.camera_requires_explicit_permission);
        assert!(posture.brain_endpoint.starts_with("ws://127.0.0.1:"));
    }
}
