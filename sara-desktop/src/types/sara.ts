export type NavSectionId =
  | "home"
  | "chat"
  | "voice"
  | "computer-control"
  | "vision"
  | "gestures"
  | "history"
  | "files"
  | "integrations"
  | "settings";

export type ThemeMode = "dark" | "light" | "system";

export type ExecutionMode = "DryRun" | "Guide" | "Background" | "Drive";

export type ConnectionState = "connected" | "disconnected" | "unavailable";

export type VoicePhase = "idle" | "listening" | "processing" | "speaking";

export type OrbState =
  | "idle"
  | "listening"
  | "processing"
  | "responding"
  | "disconnected"
  | "error";

export type CaptureScopeKind = "private-app" | "full-screen";

export type SettingsTabId =
  | "general"
  | "appearance"
  | "ai-providers"
  | "voice"
  | "computer-control"
  | "safety"
  | "privacy"
  | "shortcuts"
  | "about";

export interface NavItem {
  id: NavSectionId;
  label: string;
  group: "workspace" | "capabilities" | "system";
  shortcut: string;
}

export interface SafetyPosture {
  defaultMode: string;
  driveModeEnabled: boolean;
  killSwitchReady: boolean;
  gesturesEnabledByDefault: boolean;
  cameraRequiresExplicitPermission: boolean;
  brainEndpoint: string;
  platform: string;
}

export interface AppStatus {
  appName: string;
  productDescription: string;
  stage: string;
  brainConnected: boolean;
  safety: SafetyPosture;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  status?: "sent" | "disconnected" | "error";
  attachments?: string[];
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: "ai-provider" | "local-model" | "mcp";
  status: ConnectionState;
  detail: string;
}

export interface RoutineItem {
  id: string;
  name: string;
  trigger: string;
  mode: ExecutionMode;
  status: ConnectionState;
}

export interface TaskRecord {
  id: string;
  title: string;
  mode: ExecutionMode;
  timestamp: string;
  status: "completed" | "blocked" | "dry-run" | "disconnected";
}

export interface GestureMapping {
  id: string;
  gesture: string;
  action: string;
  enabled: boolean;
}

export interface GeneralSettings {
  launchOnStartup: boolean;
  autoCheckUpdates: boolean;
}

export interface VoiceSettings {
  pushToTalk: boolean;
  spokenResponses: boolean;
  speechModel: string;
}

export interface VisionSettings {
  captureEnabled: boolean;
  scope: CaptureScopeKind;
}

export interface GestureSettings {
  cameraConsentGranted: boolean;
  cameraEnabled: boolean;
  sensitivity: number;
  mappings: GestureMapping[];
}
