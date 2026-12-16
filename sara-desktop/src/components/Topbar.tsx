import type { ExecutionMode, ThemeMode } from "../types/sara";
import { StatusBadge } from "./ui/Primitives";

interface TopbarProps {
  title: string;
  stage: string;
  mode: ExecutionMode;
  brainConnected: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenMenu: () => void;
}

export function Topbar({
  title,
  stage,
  mode,
  brainConnected,
  theme,
  onToggleTheme,
  onOpenMenu,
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
          {brainConnected ? "AI Engine Online" : "AI Engine Disconnected"}
        </StatusBadge>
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
          disabled
          title="Emergency Stop activates once connected to the Rust KillSwitch"
        >
          Emergency Stop (Offline)
        </button>
      </div>
    </header>
  );
}
