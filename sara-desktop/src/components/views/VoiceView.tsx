import { useState } from "react";
import type { VoicePhase, VoiceSettings } from "../../types/sara";
import { KeyValueRow, Panel, SegmentedControl, StatusBadge, ToggleSwitch } from "../ui/Primitives";

interface VoiceViewProps {
  settings: VoiceSettings;
  onChange: (next: VoiceSettings) => void;
}

export function VoiceView({ settings, onChange }: VoiceViewProps) {
  const [phase, setPhase] = useState<VoicePhase>("idle");

  return (
    <div className="view-stack">
      <div className="notice-banner" role="status">
        <strong>Microphone Inactive:</strong> Real audio capture is disabled until native audio
        integration and OS microphone permission handling are implemented.
      </div>

      <div className="two-col-grid">
        <Panel
          title="Microphone &amp; Push-to-Talk"
          badge={<StatusBadge tone="unavailable">Hardware Disconnected</StatusBadge>}
        >
          <div className="voice-orb" aria-label={`Voice state: ${phase}`}>
            <strong>{phase.toUpperCase()}</strong>
          </div>
          <p className="panel-copy" style={{ textAlign: "center", marginBottom: 14 }}>
            Visual state preview only. Push-to-talk hotkey and live audio streaming connect with the
            native audio bridge.
          </p>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
            <SegmentedControl
              ariaLabel="Voice phase visual state"
              value={phase}
              onChange={setPhase}
              options={[
                { value: "idle", label: "Idle" },
                { value: "listening", label: "Listening" },
                { value: "processing", label: "Processing" },
                { value: "speaking", label: "Speaking" },
              ]}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <button type="button" className="btn btn-primary" disabled>
              Hold to Talk (Requires Native Mic)
            </button>
          </div>
        </Panel>

        <Panel
          title="Voice &amp; Speech Model Settings"
          badge={<StatusBadge tone="disconnected">Engine Offline</StatusBadge>}
        >
          <ToggleSwitch
            title="Push-to-Talk Mode"
            description="Require explicit key hold before transmitting audio frames."
            checked={settings.pushToTalk}
            onChange={(pushToTalk) => onChange({ ...settings, pushToTalk })}
          />
          <ToggleSwitch
            title="Spoken Responses"
            description="Play synthesized assistant audio when live voice is connected."
            checked={settings.spokenResponses}
            onChange={(spokenResponses) => onChange({ ...settings, spokenResponses })}
          />
          <div style={{ marginTop: 14 }}>
            <label htmlFor="speech-model-select" className="card-label" style={{ display: "block" }}>
              Speech Recognition Model
            </label>
            <select
              id="speech-model-select"
              className="select-field"
              value={settings.speechModel}
              onChange={(e) => onChange({ ...settings, speechModel: e.target.value })}
            >
              <option value="whisper-local-pending">Local Whisper (Pending Native Bridge)</option>
              <option value="engine-realtime">Engine Realtime Audio (Requires Brain)</option>
            </select>
          </div>
          <div className="kv-list">
            <KeyValueRow label="Microphone Permission" value="Not Requested" />
            <KeyValueRow label="Audio Output" value="Standby" />
          </div>
        </Panel>
      </div>
    </div>
  );
}
