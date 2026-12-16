import { useState } from "react";
import type { ExecutionMode, TaskRecord } from "../../types/sara";
import { EmptyState, KeyValueRow, Panel, SegmentedControl, StatusBadge } from "../ui/Primitives";

interface ComputerControlViewProps {
  mode: ExecutionMode;
  onModeChange: (next: ExecutionMode) => void;
  targetApp: string;
  onTargetAppChange: (app: string) => void;
  tasks: TaskRecord[];
}

export function ComputerControlView({
  mode,
  onModeChange,
  targetApp,
  onTargetAppChange,
  tasks,
}: ComputerControlViewProps) {
  const [confirmState, setConfirmState] = useState<"idle" | "denied">("idle");

  return (
    <div className="view-stack">
      <Panel
        title="Execution Mode &amp; SafetyGate"
        badge={<StatusBadge tone="safe">{mode} Active</StatusBadge>}
      >
        <p className="panel-copy" style={{ marginBottom: 14 }}>
          <code>DryRun</code> is the default mode. <code>Drive</code> mode remains disabled until
          explicit user consent and Rust SafetyGate integration are verified in Stage 1B.
        </p>

        <SegmentedControl
          ariaLabel="Execution mode selector"
          value={mode}
          onChange={(next) => {
            if (next !== "Drive") {
              onModeChange(next);
            }
          }}
          options={[
            { value: "DryRun", label: "Dry-Run (Default)" },
            { value: "Guide", label: "Guide" },
            { value: "Background", label: "Background" },
            { value: "Drive", label: "Drive (Locked)", disabled: true },
          ]}
        />

        <div style={{ marginTop: 16 }}>
          <label htmlFor="target-app-input" className="card-label" style={{ display: "block" }}>
            Target Application Binding (Private Mode)
          </label>
          <input
            id="target-app-input"
            type="text"
            className="input-field"
            value={targetApp}
            onChange={(e) => onTargetAppChange(e.target.value)}
            placeholder="None bound (e.g. notepad.exe)"
          />
        </div>
      </Panel>

      <div className="two-col-grid">
        <Panel
          title="Emergency Stop (KillSwitch)"
          badge={<StatusBadge tone="unavailable">Not Connected</StatusBadge>}
        >
          <p className="panel-copy" style={{ marginBottom: 14 }}>
            The hardware/OS KillSwitch (<code>Esc × 2</code> and input release) is implemented in
            <code>freefall-client-core</code> and will bind to this control in Stage 1B.
          </p>
          <button
            type="button"
            className="btn btn-danger-muted"
            disabled
            title="Disabled until connected to the Rust KillSwitch"
          >
            Emergency Stop (Offline)
          </button>
          <div className="kv-list">
            <KeyValueRow label="Rust KillSwitch" value="Pending Stage 1B Worker" />
            <KeyValueRow label="Drive Consent" value="Disabled" />
          </div>
        </Panel>

        <Panel
          title="Sensitive Action Confirmation"
          badge={<StatusBadge tone="safe">Default Deny</StatusBadge>}
        >
          <p className="panel-copy" style={{ marginBottom: 14 }}>
            Sensitive actions never auto-approve. When the engine raises a{" "}
            <code>confirm.request</code>, SARA pauses execution until you explicitly approve or deny.
          </p>
          <div className="kv-list">
            <KeyValueRow label="Pending Request" value="None (Engine Disconnected)" />
            <KeyValueRow
              label="Policy"
              value={confirmState === "denied" ? "Denied (Default)" : "Explicit Prompt"}
            />
          </div>
          <div className="btn-row" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" disabled>
              Approve Action
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled
              onClick={() => setConfirmState("denied")}
            >
              Deny Action
            </button>
          </div>
        </Panel>
      </div>

      <Panel
        title="Task Activity &amp; Step Timeline"
        badge={<StatusBadge tone="neutral">{tasks.length} Steps</StatusBadge>}
      >
        {tasks.length === 0 ? (
          <EmptyState
            title="No active automation timeline"
            subtitle="Command plans, dry-run previews, and execution results will stream here once connected to the Python engine."
          />
        ) : (
          <div className="kv-list">
            {tasks.map((task) => (
              <div key={task.id} className="kv-row">
                <span>
                  {task.title} ({task.mode})
                </span>
                <StatusBadge tone="disconnected">{task.status}</StatusBadge>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
