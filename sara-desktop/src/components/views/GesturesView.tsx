import type { GestureSettings } from "../../types/sara";
import { KeyValueRow, Panel, StatusBadge, ToggleSwitch } from "../ui/Primitives";

interface GesturesViewProps {
  settings: GestureSettings;
  onChange: (next: GestureSettings) => void;
}

export function GesturesView({ settings, onChange }: GesturesViewProps) {
  const toggleMapping = (id: string) => {
    onChange({
      ...settings,
      mappings: settings.mappings.map((m) =>
        m.id === id ? { ...m, enabled: !m.enabled } : m
      ),
    });
  };

  return (
    <div className="view-stack">
      <div className="notice-banner" role="status">
        <strong>Camera &amp; Gestures Disabled by Default:</strong> No camera stream is opened and
        no hand recognition runs. Explicit camera permission and native vision integration are
        required before activation.
      </div>

      <div className="two-col-grid">
        <Panel
          title="Camera &amp; Permission Control"
          badge={<StatusBadge tone="unavailable">Camera Off</StatusBadge>}
        >
          <ToggleSwitch
            title="Explicit Camera Permission"
            description="Acknowledge camera access policy before enabling gesture controls."
            checked={settings.cameraConsentGranted}
            onChange={(cameraConsentGranted) =>
              onChange({
                ...settings,
                cameraConsentGranted,
                cameraEnabled: cameraConsentGranted ? settings.cameraEnabled : false,
              })
            }
          />
          <ToggleSwitch
            title="Activate Hand Gesture Camera"
            description="Remains off unless permission is granted and native vision pipeline is attached."
            checked={settings.cameraEnabled}
            disabled={!settings.cameraConsentGranted}
            onChange={(cameraEnabled) => onChange({ ...settings, cameraEnabled })}
          />
          <div className="kv-list">
            <KeyValueRow
              label="Camera Permission Status"
              value={
                settings.cameraConsentGranted
                  ? "Policy Acknowledged (OS Prompt Pending)"
                  : "Not Granted"
              }
            />
            <KeyValueRow label="Recognized Gesture" value="None (Camera Inactive)" />
          </div>
        </Panel>

        <Panel
          title="Sensitivity &amp; Recognition Status"
          badge={<StatusBadge tone="neutral">{settings.sensitivity}%</StatusBadge>}
        >
          <label htmlFor="gesture-sensitivity" className="card-label" style={{ display: "block" }}>
            Detection Confidence Threshold ({settings.sensitivity}%)
          </label>
          <input
            id="gesture-sensitivity"
            type="range"
            min={20}
            max={95}
            value={settings.sensitivity}
            onChange={(e) => onChange({ ...settings, sensitivity: Number(e.target.value) })}
            style={{ width: "100%" }}
          />
          <p className="card-note" style={{ marginTop: 10 }}>
            Higher sensitivity reduces false triggers. Live recognition remains inactive until the
            camera pipeline is integrated.
          </p>
        </Panel>
      </div>

      <Panel
        title="Gesture Mappings"
        badge={<StatusBadge tone="unavailable">Inactive</StatusBadge>}
      >
        {settings.mappings.map((item) => (
          <ToggleSwitch
            key={item.id}
            title={item.gesture}
            description={`Mapped action: ${item.action}`}
            checked={item.enabled}
            disabled={!settings.cameraEnabled}
            onChange={() => toggleMapping(item.id)}
          />
        ))}
      </Panel>
    </div>
  );
}
