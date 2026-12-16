use freefall_client_core::safety::KillSwitch;
use freefall_protocol::{DEFAULT_BRAIN_URL, Mode};
use serde::Serialize;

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
    use super::{current_safety_posture, AppStatus, SafetyPosture};

    #[tauri::command]
    pub fn get_app_status() -> AppStatus {
        AppStatus {
            app_name: "SARA Desktop".to_string(),
            stage: "Stage 1A Foundation".to_string(),
            brain_connected: false,
            safety: current_safety_posture(),
        }
    }

    #[tauri::command]
    pub fn get_safety_posture() -> SafetyPosture {
        current_safety_posture()
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::get_app_status,
            commands::get_safety_posture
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
