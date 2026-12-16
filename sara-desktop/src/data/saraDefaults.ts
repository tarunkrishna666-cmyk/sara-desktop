import type {
  AppStatus,
  GestureMapping,
  IntegrationItem,
  NavItem,
  RoutineItem,
  SettingsTabId,
} from "../types/sara";

export const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", group: "workspace", shortcut: "1" },
  { id: "chat", label: "Chat", group: "workspace", shortcut: "2" },
  { id: "voice", label: "Voice", group: "capabilities", shortcut: "3" },
  { id: "computer-control", label: "Computer Control", group: "capabilities", shortcut: "4" },
  { id: "vision", label: "Vision", group: "capabilities", shortcut: "5" },
  { id: "gestures", label: "Gestures", group: "capabilities", shortcut: "6" },
  { id: "history", label: "History", group: "system", shortcut: "7" },
  { id: "files", label: "Files", group: "system", shortcut: "8" },
  { id: "integrations", label: "Integrations", group: "system", shortcut: "9" },
  { id: "settings", label: "Settings", group: "system", shortcut: "0" },
];

export const INITIAL_APP_STATUS: AppStatus = {
  appName: "SARA Desktop",
  productDescription: "Intelligent desktop assistant",
  stage: "Frontend Milestone",
  brainConnected: false,
  safety: {
    defaultMode: "DryRun",
    driveModeEnabled: false,
    killSwitchReady: false,
    gesturesEnabledByDefault: false,
    cameraRequiresExplicitPermission: true,
    brainEndpoint: "ws://127.0.0.1:8765/v1/session",
    platform: "windows",
  },
};

export const INITIAL_INTEGRATIONS: IntegrationItem[] = [
  {
    id: "python-brain",
    name: "SARA Python Intelligence Engine",
    category: "ai-provider",
    status: "disconnected",
    detail: "Loopback WebSocket bridge (ws://127.0.0.1:8765/v1/session) — pending Stage 1B.",
  },
  {
    id: "cloud-providers",
    name: "Cloud LLM Providers",
    category: "ai-provider",
    status: "disconnected",
    detail: "Configured in backend environment only; keys are never exposed to the UI.",
  },
  {
    id: "local-models",
    name: "Local Inference Runtimes",
    category: "local-model",
    status: "unavailable",
    detail: "No local model runtime attached in the frontend milestone.",
  },
  {
    id: "mcp-servers",
    name: "MCP Tool Connections",
    category: "mcp",
    status: "disconnected",
    detail: "Managed by the Python engine when connected.",
  },
];

export const INITIAL_ROUTINES: RoutineItem[] = [
  {
    id: "routine-daily-brief",
    name: "Morning Workspace Brief",
    trigger: "Manual",
    mode: "DryRun",
    status: "disconnected",
  },
  {
    id: "routine-window-audit",
    name: "Active Window Accessibility Check",
    trigger: "Manual",
    mode: "Guide",
    status: "disconnected",
  },
];

export const INITIAL_GESTURE_MAPPINGS: GestureMapping[] = [
  { id: "g-palm", gesture: "Open Palm Hold", action: "Pause / Stop Action", enabled: false },
  { id: "g-pinch", gesture: "Pinch", action: "Confirm Highlighted Step", enabled: false },
  { id: "g-swipe", gesture: "Horizontal Swipe", action: "Switch Workspace View", enabled: false },
];

export const SETTINGS_TABS: Array<{ id: SettingsTabId; label: string }> = [
  { id: "general", label: "General" },
  { id: "appearance", label: "Appearance" },
  { id: "ai-providers", label: "AI Providers" },
  { id: "voice", label: "Voice" },
  { id: "computer-control", label: "Computer Control" },
  { id: "safety", label: "Safety" },
  { id: "privacy", label: "Privacy & Permissions" },
  { id: "shortcuts", label: "Shortcuts" },
  { id: "about", label: "About SARA" },
];

export const KEYBOARD_SHORTCUTS = [
  { keys: "Alt + 1..9, 0", description: "Navigate between main SARA sections" },
  { keys: "Up / Down", description: "Move focus within the sidebar navigation" },
  { keys: "Esc × 2", description: "Hardware/OS Kill Switch (active once Rust bridge connects)" },
  { keys: "Ctrl + Enter", description: "Send message in Chat or Home composer" },
];
