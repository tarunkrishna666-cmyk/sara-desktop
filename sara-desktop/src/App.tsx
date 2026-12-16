import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  INITIAL_APP_STATUS,
  INITIAL_GESTURE_MAPPINGS,
  NAV_ITEMS,
} from "./data/saraDefaults";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { HomeView } from "./components/views/HomeView";
import { ChatView } from "./components/views/ChatView";
import { VoiceView } from "./components/views/VoiceView";
import { ComputerControlView } from "./components/views/ComputerControlView";
import { VisionView } from "./components/views/VisionView";
import { GesturesView } from "./components/views/GesturesView";
import { FilesView, HistoryView, IntegrationsView } from "./components/views/LibraryViews";
import { SettingsView } from "./components/views/SettingsView";
import type {
  AppStatus,
  ChatMessage,
  ExecutionMode,
  GeneralSettings,
  GestureSettings,
  NavSectionId,
  OrbState,
  TaskRecord,
  ThemeMode,
  VisionSettings,
  VoiceSettings,
} from "./types/sara";

const PREFS_KEY = "sara-desktop.prefs.v1";

interface PersistedPrefs {
  theme?: ThemeMode;
  general?: GeneralSettings;
  voice?: VoiceSettings;
  visionScope?: VisionSettings["scope"];
  gestureSensitivity?: number;
}

interface EngineStatusPayload {
  connected: boolean;
  connecting?: boolean;
  sessionId?: string | null;
  lastError?: string | null;
  killSwitchStopped?: boolean;
  endpoint?: string;
}

type FrontendBrainEvent =
  | { kind: "say"; text: string }
  | { kind: "label"; label: string; detail?: string | null }
  | { kind: "task_updated"; task_id: string; state: string; title: string }
  | { kind: "confirm_request"; confirm_id: string; summary: string }
  | { kind: "error"; code: string; message: string };

function loadPrefs(): PersistedPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    return raw ? (JSON.parse(raw) as PersistedPrefs) : {};
  } catch {
    return {};
  }
}

function resolveTheme(mode: ThemeMode): "dark" | "light" {
  if (mode === "dark" || mode === "light") {
    return mode;
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches) {
    return "light";
  }
  return "dark";
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function App() {
  const initialPrefs = loadPrefs();
  const hasTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

  const [activeSection, setActiveSection] = useState<NavSectionId>("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [status, setStatus] = useState<AppStatus>(INITIAL_APP_STATUS);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [killSwitchStopped, setKillSwitchStopped] = useState(false);
  const [engineLabel, setEngineLabel] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    confirmId: string;
    summary: string;
  } | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme ?? "dark");
  const [mode, setMode] = useState<ExecutionMode>("DryRun");
  const [targetApp, setTargetApp] = useState("");
  const [generalSettings, setGeneralSettings] = useState<GeneralSettings>(
    initialPrefs.general ?? { launchOnStartup: false, autoCheckUpdates: true }
  );
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(
    initialPrefs.voice ?? {
      pushToTalk: true,
      spokenResponses: true,
      speechModel: "whisper-local-pending",
    }
  );
  const [visionSettings, setVisionSettings] = useState<VisionSettings>({
    captureEnabled: false,
    scope: initialPrefs.visionScope ?? "private-app",
  });
  const [gestureSettings, setGestureSettings] = useState<GestureSettings>({
    cameraConsentGranted: false,
    cameraEnabled: false,
    sensitivity: initialPrefs.gestureSensitivity ?? 50,
    mappings: INITIAL_GESTURE_MAPPINGS,
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [stagedAttachments, setStagedAttachments] = useState<string[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = resolveTheme(theme);
  }, [theme]);

  useEffect(() => {
    try {
      const payload: PersistedPrefs = {
        theme,
        general: generalSettings,
        voice: voiceSettings,
        visionScope: visionSettings.scope,
        gestureSensitivity: gestureSettings.sensitivity,
      };
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota/availability errors.
    }
  }, [theme, generalSettings, voiceSettings, visionSettings.scope, gestureSettings.sensitivity]);

  useEffect(() => {
    if (!hasTauri) {
      return;
    }
    invoke<Partial<AppStatus>>("get_app_status")
      .then((res) => {
        setStatus((prev) => ({
          ...prev,
          ...res,
          productDescription: prev.productDescription,
          safety: {
            ...prev.safety,
            ...(res.safety ?? {}),
          },
        }));
      })
      .catch(() => {
        // Keep safe defaults when IPC is unavailable.
      });

    let unlistenStatus: (() => void) | undefined;
    let unlistenEvent: (() => void) | undefined;

    listen<EngineStatusPayload>("sara://engine-status", (event) => {
      const p = event.payload;
      setIsConnecting(Boolean(p.connecting));
      setKillSwitchStopped(Boolean(p.killSwitchStopped));
      setStatus((prev) => ({
        ...prev,
        brainConnected: p.connected,
      }));
      if (!p.connected) {
        setIsGenerating(false);
        setEngineLabel(null);
        setPendingConfirm(null);
      }
      if (p.lastError) {
        setChatError(p.lastError);
      }
    }).then((fn) => {
      unlistenStatus = fn;
    });

    listen<FrontendBrainEvent>("sara://brain-event", (event) => {
      const ev = event.payload;
      const timestamp = nowTime();
      if (ev.kind === "say") {
        setIsGenerating(false);
        setEngineLabel("Responding");
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            role: "assistant",
            content: ev.text,
            timestamp,
            status: "sent",
          },
        ]);
      } else if (ev.kind === "label") {
        setEngineLabel(ev.label);
        if (ev.label === "Paused" || ev.label === "Listening") {
          setIsGenerating(false);
        }
      } else if (ev.kind === "task_updated") {
        setTasks((prev) => [
          {
            id: `${ev.task_id}-${Date.now()}`,
            title: ev.title,
            mode,
            timestamp,
            status: ev.state === "done" ? "completed" : ev.state === "blocked" ? "blocked" : "dry-run",
          },
          ...prev,
        ]);
      } else if (ev.kind === "confirm_request") {
        setPendingConfirm({ confirmId: ev.confirm_id, summary: ev.summary });
        setActiveSection("computer-control");
      } else if (ev.kind === "error") {
        setIsGenerating(false);
        setChatError(`${ev.code}: ${ev.message}`);
      }
    }).then((fn) => {
      unlistenEvent = fn;
    });

    return () => {
      unlistenStatus?.();
      unlistenEvent?.();
    };
  }, [hasTauri]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) {
        return;
      }
      const match = NAV_ITEMS.find((item) => item.shortcut === e.key);
      if (match) {
        e.preventDefault();
        setActiveSection(match.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleToggleEngine = async () => {
    if (!hasTauri) {
      return;
    }
    if (status.brainConnected) {
      await invoke("disconnect_engine").catch((err) => setChatError(String(err)));
      return;
    }
    setIsConnecting(true);
    setChatError(null);
    try {
      await invoke("connect_engine");
    } catch (err) {
      setIsConnecting(false);
      setChatError(String(err));
    }
  };

  const handleEmergencyStop = async () => {
    if (!hasTauri || !status.brainConnected) {
      return;
    }
    try {
      await invoke("emergency_stop");
      setIsGenerating(false);
      setKillSwitchStopped(true);
      setPendingConfirm(null);
      setEngineLabel("Paused");
    } catch (err) {
      setChatError(String(err));
    }
  };

  const handleConfirmReply = async (confirmId: string, approved: boolean) => {
    if (!hasTauri) {
      return;
    }
    try {
      await invoke("reply_confirmation", { confirmId, approved });
      setPendingConfirm(null);
    } catch (err) {
      setChatError(String(err));
    }
  };

  const handleSendMessage = async (text: string, attachments: string[]) => {
    const timestamp = nowTime();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    setMessages((prev) => [
      ...prev,
      {
        id,
        role: "user",
        content: text,
        timestamp,
        status: status.brainConnected ? "sent" : "disconnected",
        attachments,
      },
    ]);

    if (attachments.length > 0) {
      setStagedAttachments((prev) => Array.from(new Set([...prev, ...attachments])));
    }

    setTasks((prev) => [
      {
        id,
        title: text,
        mode,
        timestamp,
        status: status.brainConnected ? "dry-run" : "disconnected",
      },
      ...prev,
    ]);

    if (killSwitchStopped) {
      setChatError("Emergency Stop is active. Disconnect and reconnect to start a new session.");
      return;
    }

    if (!status.brainConnected || !hasTauri) {
      setChatError(
        "Python intelligence engine is disconnected. Message staged locally without a simulated AI response."
      );
      return;
    }

    setIsGenerating(true);
    setChatError(null);
    try {
      await invoke("send_chat_message", { text });
    } catch (err) {
      setIsGenerating(false);
      setChatError(String(err));
    }
  };

  const handleStageInChat = (text: string) => {
    void handleSendMessage(text, []);
    setActiveSection("chat");
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : prev === "light" ? "system" : "dark"));
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection);
  const orbState: OrbState = chatError
    ? "error"
    : !status.brainConnected
      ? "disconnected"
      : isGenerating || engineLabel === "Thinking" || engineLabel === "Acting"
        ? "processing"
        : engineLabel === "Responding"
          ? "responding"
          : engineLabel === "Listening"
            ? "listening"
            : "idle";

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        brainConnected={status.brainConnected}
        orbState={orbState}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="main-workspace">
        <Topbar
          title={currentNav?.label ?? "SARA"}
          stage={status.stage}
          mode={mode}
          brainConnected={status.brainConnected}
          isConnecting={isConnecting}
          canConnectEngine={hasTauri}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenMenu={() => setSidebarOpen(true)}
          onToggleEngine={() => void handleToggleEngine()}
          onEmergencyStop={() => void handleEmergencyStop()}
        />

        <div className="workspace-content">
          {activeSection === "home" ? (
            <HomeView
              status={status}
              mode={mode}
              orbState={orbState}
              killSwitchStopped={killSwitchStopped}
              recentTasks={tasks}
              onNavigate={setActiveSection}
              onSubmitCommand={handleStageInChat}
              onConnectEngine={() => void handleToggleEngine()}
            />
          ) : null}
          {activeSection === "chat" ? (
            <ChatView
              brainConnected={status.brainConnected}
              killSwitchStopped={killSwitchStopped}
              messages={messages}
              isLoading={isGenerating}
              errorMessage={chatError}
              onSendMessage={(text, attachments) => void handleSendMessage(text, attachments)}
              onStopGeneration={() => void handleEmergencyStop()}
              onClearError={() => setChatError(null)}
              onClearMessages={() => setMessages([])}
            />
          ) : null}
          {activeSection === "voice" ? (
            <VoiceView
              brainConnected={status.brainConnected}
              settings={voiceSettings}
              onChange={setVoiceSettings}
            />
          ) : null}
          {activeSection === "computer-control" ? (
            <ComputerControlView
              brainConnected={status.brainConnected}
              killSwitchStopped={killSwitchStopped}
              mode={mode}
              onModeChange={setMode}
              targetApp={targetApp}
              onTargetAppChange={setTargetApp}
              tasks={tasks}
              pendingConfirm={pendingConfirm}
              onConfirmReply={(id, approved) => void handleConfirmReply(id, approved)}
              onEmergencyStop={() => void handleEmergencyStop()}
            />
          ) : null}
          {activeSection === "vision" ? (
            <VisionView
              targetApp={targetApp}
              settings={visionSettings}
              onChange={setVisionSettings}
            />
          ) : null}
          {activeSection === "gestures" ? (
            <GesturesView settings={gestureSettings} onChange={setGestureSettings} />
          ) : null}
          {activeSection === "history" ? (
            <HistoryView
              tasks={tasks}
              onClearHistory={() => setTasks([])}
              onStageRoutine={handleStageInChat}
            />
          ) : null}
          {activeSection === "files" ? (
            <FilesView
              stagedAttachments={stagedAttachments}
              onAddAttachments={(names) =>
                setStagedAttachments((prev) => Array.from(new Set([...prev, ...names])))
              }
              onRemoveAttachment={(name) =>
                setStagedAttachments((prev) => prev.filter((item) => item !== name))
              }
            />
          ) : null}
          {activeSection === "integrations" ? <IntegrationsView /> : null}
          {activeSection === "settings" ? (
            <SettingsView
              status={status}
              theme={theme}
              onThemeChange={setTheme}
              mode={mode}
              onModeChange={setMode}
              generalSettings={generalSettings}
              onGeneralChange={setGeneralSettings}
              voiceSettings={voiceSettings}
              onVoiceChange={setVoiceSettings}
              visionSettings={visionSettings}
              onVisionChange={setVisionSettings}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default App;
