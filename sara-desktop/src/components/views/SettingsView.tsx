import { useState } from "react";
import { KEYBOARD_SHORTCUTS, SETTINGS_TABS } from "../../data/saraDefaults";
import type {
  AppStatus,
  ExecutionMode,
  GeneralSettings,
  SettingsTabId,
  ThemeMode,
  VisionSettings,
  VoiceSettings,
} from "../../types/sara";
import { KeyValueRow, Panel, SegmentedControl, StatusBadge, ToggleSwitch } from "../ui/Primitives";

interface SettingsViewProps {
  status: AppStatus;
  theme: ThemeMode;
  onThemeChange: (next: ThemeMode) => void;
  mode: ExecutionMode;
  onModeChange: (next: ExecutionMode) => void;
  generalSettings: GeneralSettings;
  onGeneralChange: (next: GeneralSettings) => void;
  voiceSettings: VoiceSettings;
  onVoiceChange: (next: VoiceSettings) => void;
  visionSettings: VisionSettings;
  onVisionChange: (next: VisionSettings) => void;
}

export function SettingsView({
  status,
  theme,
  onThemeChange,
  mode,
  onModeChange,
  generalSettings,
  onGeneralChange,
  voiceSettings,
  onVoiceChange,
  visionSettings,
  onVisionChange,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>("general");

  return (
    <div className="view-stack">
      <div className="settings-layout">
        <Panel title="Sections">
          <ul className="nav-list">
            {SETTINGS_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <li key={tab.id}>
                  <button
                    type="button"
                    className={`nav-item ${active ? "is-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <span>{tab.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <div>
          {activeTab === "general" ? (
            <Panel title="General">
              <ToggleSwitch
                title="Launch SARA on System Startup"
                description="Start SARA Desktop in standby when you sign in (desktop packaging stage)."
                checked={generalSettings.launchOnStartup}
                onChange={(launchOnStartup) =>
                  onGeneralChange({ ...generalSettings, launchOnStartup })
                }
              />
              <ToggleSwitch
                title="Check for Updates Automatically"
                description="Verify signed release metadata without auto-installing."
                checked={generalSettings.autoCheckUpdates}
                onChange={(autoCheckUpdates) =>
                  onGeneralChange({ ...generalSettings, autoCheckUpdates })
                }
              />
            </Panel>
          ) : null}

          {activeTab === "appearance" ? (
            <Panel title="Appearance">
              <p className="panel-copy" style={{ marginBottom: 14 }}>
                Choose between Dark, Light, or System theme across all SARA Desktop surfaces.
              </p>
              <SegmentedControl
                ariaLabel="Theme selector"
                value={theme}
                onChange={onThemeChange}
                options={[
                  { value: "dark", label: "Dark" },
                  { value: "light", label: "Light" },
                  { value: "system", label: "System" },
                ]}
              />
            </Panel>
          ) : null}

          {activeTab === "ai-providers" ? (
            <Panel
              title="AI Providers"
              badge={<StatusBadge tone="safe">Backend Managed</StatusBadge>}
            >
              <p className="panel-copy">
                API keys and provider credentials are read exclusively by the Python engine from the
                local environment. No secrets are stored in frontend state or configuration files.
              </p>
              <div className="kv-list">
                <KeyValueRow label="Engine Endpoint" value={status.safety.brainEndpoint} />
                <KeyValueRow label="Engine Connection" value="Disconnected" />
              </div>
            </Panel>
          ) : null}

          {activeTab === "voice" ? (
            <Panel title="Voice" badge={<StatusBadge tone="unavailable">Inactive</StatusBadge>}>
              <ToggleSwitch
                title="Push-to-Talk Mode"
                description="Require explicit key hold before transmitting audio frames."
                checked={voiceSettings.pushToTalk}
                onChange={(pushToTalk) => onVoiceChange({ ...voiceSettings, pushToTalk })}
              />
              <ToggleSwitch
                title="Spoken Responses"
                description="Play synthesized assistant audio when live voice is connected."
                checked={voiceSettings.spokenResponses}
                onChange={(spokenResponses) =>
                  onVoiceChange({ ...voiceSettings, spokenResponses })
                }
              />
            </Panel>
          ) : null}

          {activeTab === "computer-control" ? (
            <Panel title="Computer Control" badge={<StatusBadge tone="safe">{mode}</StatusBadge>}>
              <p className="panel-copy" style={{ marginBottom: 12 }}>
                Dry-run is the default. Drive mode remains locked until consent and Rust SafetyGate
                verification are complete.
              </p>
              <SegmentedControl
                ariaLabel="Default execution mode"
                value={mode}
                onChange={(next) => {
                  if (next !== "Drive") {
                    onModeChange(next);
                  }
                }}
                options={[
                  { value: "DryRun", label: "Dry-Run" },
                  { value: "Guide", label: "Guide" },
                  { value: "Background", label: "Background" },
                  { value: "Drive", label: "Drive (Locked)", disabled: true },
                ]}
              />
            </Panel>
          ) : null}

          {activeTab === "safety" ? (
            <Panel title="Safety" badge={<StatusBadge tone="safe">Enforced</StatusBadge>}>
              <div className="kv-list">
                <KeyValueRow label="SafetyGate" value="Authoritative (Rust core)" />
                <KeyValueRow label="Sensitive Confirmations" value="Never Auto-Approved" />
                <KeyValueRow label="Kill Switch Shortcut" value="Esc × 2 (Engine Bridge Pending)" />
              </div>
            </Panel>
          ) : null}

          {activeTab === "privacy" ? (
            <Panel title="Privacy &amp; Permissions">
              <div style={{ marginBottom: 12 }}>
                <div className="card-label">Default Screen-Sharing Scope</div>
                <SegmentedControl
                  ariaLabel="Default capture scope"
                  value={visionSettings.scope}
                  onChange={(scope) => onVisionChange({ ...visionSettings, scope })}
                  options={[
                    { value: "private-app", label: "Private App Only" },
                    { value: "full-screen", label: "Full Screen" },
                  ]}
                />
              </div>
              <div className="kv-list">
                <KeyValueRow label="Camera / Gestures" value="Disabled by Default" />
                <KeyValueRow label="Microphone" value="Disabled by Default" />
                <KeyValueRow label="Screen Capture" value="Off by Default (FrameGuard)" />
              </div>
            </Panel>
          ) : null}

          {activeTab === "shortcuts" ? (
            <Panel title="Keyboard Shortcuts">
              <div className="kv-list">
                {KEYBOARD_SHORTCUTS.map((sc) => (
                  <KeyValueRow key={sc.keys} label={sc.description} value={<code>{sc.keys}</code>} />
                ))}
              </div>
            </Panel>
          ) : null}

          {activeTab === "about" ? (
            <Panel title="About SARA">
              <div className="kv-list">
                <KeyValueRow label="Product Name" value="SARA" />
                <KeyValueRow label="Application" value={status.appName} />
                <KeyValueRow label="Description" value={status.productDescription} />
                <KeyValueRow label="Milestone" value={status.stage} />
                <KeyValueRow label="Platform" value={status.safety.platform} />
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
