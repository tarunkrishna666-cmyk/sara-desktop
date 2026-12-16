import { useState, type FormEvent } from "react";
import type { AppStatus, ExecutionMode, NavSectionId, OrbState, TaskRecord } from "../../types/sara";
import { SaraOrb } from "../SaraOrb";
import { EmptyState, Panel, StatusBadge } from "../ui/Primitives";

interface HomeViewProps {
  status: AppStatus;
  mode: ExecutionMode;
  orbState: OrbState;
  killSwitchStopped: boolean;
  recentTasks: TaskRecord[];
  onNavigate: (id: NavSectionId) => void;
  onSubmitCommand: (text: string) => void;
  onConnectEngine: () => void;
}

export function HomeView({
  status,
  mode,
  orbState,
  killSwitchStopped,
  recentTasks,
  onNavigate,
  onSubmitCommand,
  onConnectEngine,
}: HomeViewProps) {
  const [command, setCommand] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = command.trim();
    if (!trimmed) {
      return;
    }
    onSubmitCommand(trimmed);
    setCommand("");
  };

  return (
    <div className="view-stack">
      <section className="hero-card">
        <div className="home-hero-grid">
          <div className="home-hero-copy">
            <div className="hero-eyebrow">SARA DESKTOP · {status.productDescription.toUpperCase()}</div>
            <h2 className="hero-title">Welcome to SARA.</h2>
            <p className="hero-description">
              Plan tasks, inspect screen context, and supervise desktop automation with explicit
              safety gates. Automation defaults to <strong>{mode}</strong>.
            </p>
          </div>
          <div className="home-hero-orb">
            <SaraOrb state={orbState} size="lg" />
            <StatusBadge tone={status.brainConnected ? "connected" : "disconnected"}>
              Orb: {orbState}
            </StatusBadge>
          </div>
        </div>

        <form className="composer-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="input-field"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Describe a task or question for SARA..."
            aria-label="Main command composer"
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!command.trim() || !status.brainConnected || killSwitchStopped}
            title={
              !status.brainConnected
                ? "Connect the Python engine first"
                : "Send to Chat"
            }
          >
            Send to Chat
          </button>
          {!status.brainConnected ? (
            <button type="button" className="btn btn-secondary" onClick={onConnectEngine}>
              Connect Engine
            </button>
          ) : null}
        </form>

        <div className="btn-row" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate("chat")}>
            Open Chat
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate("voice")}>
            Voice Shortcut
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate("vision")}>
            Vision Shortcut
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate("computer-control")}
          >
            Safety &amp; Control
          </button>
        </div>
      </section>

      <section className="card-grid">
        <article className="info-card">
          <div className="card-label">AI Intelligence Engine</div>
          <div className="card-value">
            <StatusBadge tone={status.brainConnected ? "connected" : "disconnected"}>
              {status.brainConnected ? "Connected" : "Disconnected"}
            </StatusBadge>
          </div>
          <p className="card-note">
            Loopback endpoint: <code>{status.safety.brainEndpoint}</code>
          </p>
        </article>

        <article className="info-card">
          <div className="card-label">Computer Control</div>
          <div className="card-value">
            <StatusBadge tone="safe">{mode} Default</StatusBadge>
          </div>
          <p className="card-note">
            Drive mode disabled; Rust KillSwitch integration arrives in the engine bridge stage.
          </p>
        </article>

        <article className="info-card">
          <div className="card-label">Voice &amp; Audio</div>
          <div className="card-value">
            <StatusBadge tone="unavailable">Mic Inactive</StatusBadge>
          </div>
          <p className="card-note">
            No microphone stream is opened without native integration and permission.
          </p>
        </article>

        <article className="info-card">
          <div className="card-label">Vision &amp; Gestures</div>
          <div className="card-value">
            <StatusBadge tone="unavailable">Capture Off</StatusBadge>
          </div>
          <p className="card-note">
            Screen capture and camera gestures remain disabled by default.
          </p>
        </article>
      </section>

      <Panel
        title="Recent Activity"
        badge={
          <div className="btn-row">
            <StatusBadge tone="neutral">{recentTasks.length} Recorded</StatusBadge>
            {recentTasks.length > 0 ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate("history")}
              >
                View All
              </button>
            ) : null}
          </div>
        }
      >
        {recentTasks.length === 0 ? (
          <EmptyState
            title="No session activity yet"
            subtitle="Tasks and dry-run plans will appear here once the Python intelligence engine is connected."
          />
        ) : (
          <div className="kv-list">
            {recentTasks.slice(0, 4).map((task) => (
              <div key={task.id} className="kv-row">
                <span>
                  {task.title} · <small>{task.mode} · {task.timestamp}</small>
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
