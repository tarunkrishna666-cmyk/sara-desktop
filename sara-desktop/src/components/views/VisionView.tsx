import type { VisionSettings } from "../../types/sara";
import { KeyValueRow, Panel, SegmentedControl, StatusBadge, ToggleSwitch } from "../ui/Primitives";

interface VisionViewProps {
  targetApp: string;
  settings: VisionSettings;
  onChange: (next: VisionSettings) => void;
}

export function VisionView({ targetApp, settings, onChange }: VisionViewProps) {
  return (
    <div className="view-stack">
      <div className="notice-banner" role="status">
        <strong>Screen Capture Off:</strong> Capture remains disabled by default and requires
        explicit user activation plus native screen-capture bridge integration.
      </div>

      <Panel
        title="Screen Understanding &amp; Capture Scope"
        badge={
          <StatusBadge tone={settings.captureEnabled ? "disconnected" : "unavailable"}>
            {settings.captureEnabled ? "Requested (Bridge Offline)" : "Capture Off"}
          </StatusBadge>
        }
      >
        <ToggleSwitch
          title="Enable Screen Understanding"
          description="Keep OFF unless you explicitly want SARA to inspect frames under FrameGuard."
          checked={settings.captureEnabled}
          onChange={(captureEnabled) => onChange({ ...settings, captureEnabled })}
        />

        <div style={{ marginTop: 14 }}>
          <div className="card-label">Screen-Sharing Scope</div>
          <SegmentedControl
            ariaLabel="Screen sharing scope"
            value={settings.scope}
            onChange={(scope) => onChange({ ...settings, scope })}
            options={[
              { value: "private-app", label: "Private App Only" },
              { value: "full-screen", label: "Full Screen" },
            ]}
          />
          <p className="card-note" style={{ marginTop: 8 }}>
            {settings.scope === "private-app"
              ? "Private-app mode binds capture and accessibility queries to one selected window."
              : "Full-screen mode captures the primary display when explicitly enabled."}
          </p>
        </div>

        <div className="kv-list" style={{ marginTop: 16 }}>
          <KeyValueRow
            label="Capture Status"
            value={settings.captureEnabled ? "Armed (Native Bridge Pending)" : "Off"}
          />
          <KeyValueRow label="Screen Permission Status" value="Not Requested" />
          <KeyValueRow
            label="Bound Application"
            value={
              settings.scope === "private-app"
                ? targetApp || "None selected"
                : "Entire Display"
            }
          />
        </div>
      </Panel>
    </div>
  );
}
