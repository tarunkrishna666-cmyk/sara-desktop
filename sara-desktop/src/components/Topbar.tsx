import type { ExecutionMode, ThemeMode } from "../types/sara";
import { StatusBadge } from "./ui/Primitives";

interface TopbarProps {
  title: string;
  stage: string;
  mode: ExecutionMode;
  brainConnected: boolean;
  isConnecting: boolean;
  canConnectEngine: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenMenu: () => void;
  onToggleEngine: () => void;
  onEmergencyStop: () => void;
}

export function Topbar({
  title,
  stage,
  mode,
  brainConnected,
  isConnecting,
  canConnectEngine,
  theme,
  onToggleTheme,
  onOpenMenu,
  onToggleEngine,
  onEmergencyStop,
}: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-title-group">
        <button
          type="button"
          className="btn btn-secondary mobile-menu-btn"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          Menu
        </button>
        <h1 className="topbar-title">{title}</h1>
        <span className="topbar-stage">{stage}</span>
      </div>
      <div className="topbar-controls">
        <StatusBadge tone={brainConnected ? "connected" : "disconnected"}>
          {brainConnected ? "AI Engine Online" : isConnecting ? "Connecting..." : "AI Engine Disconnected"}
        </StatusBadge>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!canConnectEngine || isConnecting}
          onClick={onToggleEngine}
          title={
            canConnectEngine
              ? "Connect or disconnect the local Python intelligence engine"
              : "Engine supervision is available in the Tauri desktop app"
          }
        >
          {brainConnected ? "Disconnect" : isConnecting ? "Connecting..." : "Connect Engine"}
        </button>
        <StatusBadge tone="safe">Mode: {mode}</StatusBadge>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onToggleTheme}
          title="Switch Dark / Light / System theme"
        >
          Theme: {theme === "light" ? "Light" : theme === "dark" ? "Dark" : "System"}
        </button>
        <button
          type="button"
          className="btn btn-danger-muted"
          disabled={!brainConnected}
          onClick={onEmergencyStop}
          title={
            brainConnected
              ? "Trigger Rust KillSwitch and stop active automation (Esc × 2)"
              : "Emergency Stop activates once connected to the Rust KillSwitch"
          }
        >
          {brainConnected ? "Emergency Stop" : "Emergency Stop (Offline)"}
        </button>
      </div>
    </header>
  );
}
