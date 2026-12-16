import { useState } from "react";
import type { OrbState, VoicePhase, VoiceSettings } from "../../types/sara";
import { SaraOrb } from "../SaraOrb";
import { KeyValueRow, Panel, SegmentedControl, StatusBadge, ToggleSwitch } from "../ui/Primitives";

interface VoiceViewProps {
  brainConnected: boolean;
  settings: VoiceSettings;
  onChange: (next: VoiceSettings) => void;
}

export function VoiceView({ brainConnected, settings, onChange }: VoiceViewProps) {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const orbState: OrbState = !brainConnected
    ? "disconnected"
    : phase === "speaking"
      ? "responding"
      : phase;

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
          <div style={{ display: "flex", justifyContent: "center", margin: "10px 0" }}>
            <SaraOrb state={orbState} size="lg" />
          </div>
          <p className="panel-copy" style={{ textAlign: "center", marginBottom: 14 }}>
            {brainConnected
              ? `Voice phase: ${phase}.`
              : "Orb shows Disconnected while the engine and microphone are offline."}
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
