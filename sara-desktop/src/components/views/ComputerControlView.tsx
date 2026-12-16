import type { ExecutionMode, TaskRecord } from "../../types/sara";
import { EmptyState, KeyValueRow, Panel, SegmentedControl, StatusBadge } from "../ui/Primitives";

interface PendingConfirmation {
  confirmId: string;
  summary: string;
}

interface ComputerControlViewProps {
  brainConnected: boolean;
  killSwitchStopped: boolean;
  mode: ExecutionMode;
  onModeChange: (next: ExecutionMode) => void;
  targetApp: string;
  onTargetAppChange: (app: string) => void;
  tasks: TaskRecord[];
  pendingConfirm: PendingConfirmation | null;
  onConfirmReply: (confirmId: string, approved: boolean) => void;
  onEmergencyStop: () => void;
}

export function ComputerControlView({
  brainConnected,
  killSwitchStopped,
  mode,
  onModeChange,
  targetApp,
  onTargetAppChange,
  tasks,
  pendingConfirm,
  onConfirmReply,
  onEmergencyStop,
}: ComputerControlViewProps) {
  return (
    <div className="view-stack">
      <Panel
        title="Execution Mode &amp; SafetyGate"
        badge={<StatusBadge tone="safe">{mode} Active</StatusBadge>}
      >
        <p className="panel-copy" style={{ marginBottom: 14 }}>
          <code>DryRun</code> is the default mode. <code>Drive</code> mode remains disabled until
          explicit user consent and Rust SafetyGate verification are complete.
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
          badge={
            <StatusBadge tone={brainConnected ? "safe" : "unavailable"}>
              {brainConnected ? "Armed" : "Not Connected"}
            </StatusBadge>
          }
        >
          <p className="panel-copy" style={{ marginBottom: 14 }}>
            Triggers <code>KillSwitch</code> in <code>freefall-client-core</code> and emits{" "}
            <code>computer.input.nack</code> (Escape scope) to halt active commands.
          </p>
          <button
            type="button"
            className="btn btn-danger-muted"
            disabled={!brainConnected}
            onClick={onEmergencyStop}
            title="Trigger Rust KillSwitch"
          >
            {brainConnected ? "Emergency Stop" : "Emergency Stop (Offline)"}
          </button>
          <div className="kv-list">
            <KeyValueRow
              label="Rust KillSwitch"
              value={
                killSwitchStopped
                  ? "Stopped (Reconnect Required)"
                  : brainConnected
                    ? "Armed"
                    : "Engine Disconnected"
              }
            />
            <KeyValueRow label="Drive Consent" value="Disabled" />
          </div>
        </Panel>

        <Panel
          title="Sensitive Action Confirmation"
          badge={
            <StatusBadge tone={pendingConfirm ? "disconnected" : "safe"}>
              {pendingConfirm ? "Action Pending" : "Default Deny"}
            </StatusBadge>
          }
        >
          <p className="panel-copy" style={{ marginBottom: 14 }}>
            Sensitive actions never auto-approve. When the engine raises a{" "}
            <code>confirm.request</code>, SARA pauses execution until you explicitly approve or deny.
          </p>
          <div className="kv-list">
            <KeyValueRow
              label="Pending Request"
              value={pendingConfirm ? pendingConfirm.summary : "None"}
            />
            <KeyValueRow label="Policy" value="Explicit Prompt" />
          </div>
          <div className="btn-row" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!pendingConfirm || killSwitchStopped}
              onClick={() => pendingConfirm && onConfirmReply(pendingConfirm.confirmId, true)}
            >
              Approve Action
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!pendingConfirm}
              onClick={() => pendingConfirm && onConfirmReply(pendingConfirm.confirmId, false)}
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
