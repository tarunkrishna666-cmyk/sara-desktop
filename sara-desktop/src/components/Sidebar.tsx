import type { KeyboardEvent } from "react";
import { NAV_ITEMS } from "../data/saraDefaults";
import type { NavItem, NavSectionId, OrbState } from "../types/sara";
import { NavIcon } from "./Icons";
import { SaraOrb } from "./SaraOrb";

interface SidebarProps {
  activeSection: NavSectionId;
  onSelect: (id: NavSectionId) => void;
  brainConnected: boolean;
  orbState: OrbState;
  isOpen: boolean;
  onClose: () => void;
}

const GROUPS: Array<{ key: NavItem["group"]; label: string }> = [
  { key: "workspace", label: "Workspace" },
  { key: "capabilities", label: "Capabilities" },
  { key: "system", label: "System" },
];

export function Sidebar({
  activeSection,
  onSelect,
  brainConnected,
  orbState,
  isOpen,
  onClose,
}: SidebarProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape" && isOpen) {
      onClose();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") {
      return;
    }
    e.preventDefault();
    const currentIndex = NAV_ITEMS.findIndex((item) => item.id === activeSection);
    const delta = e.key === "ArrowDown" ? 1 : -1;
    const nextIndex = (currentIndex + delta + NAV_ITEMS.length) % NAV_ITEMS.length;
    onSelect(NAV_ITEMS[nextIndex].id);
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? "is-open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`sidebar ${isOpen ? "is-open" : ""}`}
        aria-label="Primary Navigation"
        onKeyDown={handleKeyDown}
      >
        <div className="brand-header">
          <div className="brand-mark">
            <SaraOrb state={orbState} size="sm" />
          </div>
          <div className="brand-copy">
            <span className="brand-title">SARA</span>
            <span className="brand-subtitle">Intelligent desktop assistant</span>
          </div>
        </div>

        <nav className="nav-groups">
          {GROUPS.map((group) => (
            <div key={group.key} className="nav-group">
              <div className="nav-group-label">{group.label}</div>
              <ul className="nav-list">
                {NAV_ITEMS.filter((item) => item.group === group.key).map((item) => {
                  const active = item.id === activeSection;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`nav-item ${active ? "is-active" : ""}`}
                        onClick={() => {
                          onSelect(item.id);
                          onClose();
                        }}
                        aria-current={active ? "page" : undefined}
                      >
                        <span className="nav-item-main">
                          <span className="nav-icon">
                            <NavIcon id={item.id} />
                          </span>
                          <span>{item.label}</span>
                        </span>
                        <span className="nav-shortcut" aria-hidden="true">
                          Alt+{item.shortcut}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="status-row">
            <span className={`status-dot ${brainConnected ? "is-online" : "is-standby"}`} />
            <span>{brainConnected ? "Engine Connected" : "Engine Disconnected"}</span>
          </div>
        </div>
      </aside>
    </>
  );
}
