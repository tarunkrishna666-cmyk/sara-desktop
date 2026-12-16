import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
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
  const [activeSection, setActiveSection] = useState<NavSectionId>("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [status, setStatus] = useState<AppStatus>(INITIAL_APP_STATUS);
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
    const hasTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    if (!hasTauri) {
      return;
    }
    invoke<Partial<AppStatus>>("get_app_status")
      .then((res) => {
        setStatus((prev) => ({
          ...prev,
          ...res,
          productDescription: prev.productDescription,
          stage: "Frontend Milestone",
          safety: {
            ...prev.safety,
            ...(res.safety ?? {}),
            killSwitchReady: false,
          },
        }));
      })
      .catch(() => {
        // Keep safe defaults when IPC is unavailable.
      });
  }, []);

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

  const handleSendMessage = (text: string, attachments: string[]) => {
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

    if (!status.brainConnected) {
      setChatError(
        "Python intelligence engine is disconnected. Message staged locally without a simulated AI response."
      );
    }
  };

  const handleStageInChat = (text: string) => {
    handleSendMessage(text, []);
    setActiveSection("chat");
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : prev === "light" ? "system" : "dark"));
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection);

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        brainConnected={status.brainConnected}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="main-workspace">
        <Topbar
          title={currentNav?.label ?? "SARA"}
          stage={status.stage}
          mode={mode}
          brainConnected={status.brainConnected}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenMenu={() => setSidebarOpen(true)}
        />

        <div className="workspace-content">
          {activeSection === "home" ? (
            <HomeView
              status={status}
              mode={mode}
              recentTasks={tasks}
              onNavigate={setActiveSection}
              onSubmitCommand={handleStageInChat}
            />
          ) : null}
          {activeSection === "chat" ? (
            <ChatView
              brainConnected={status.brainConnected}
              messages={messages}
              isLoading={false}
              errorMessage={chatError}
              onSendMessage={handleSendMessage}
              onStopGeneration={() => setChatError(null)}
              onClearError={() => setChatError(null)}
              onClearMessages={() => setMessages([])}
            />
          ) : null}
          {activeSection === "voice" ? (
            <VoiceView settings={voiceSettings} onChange={setVoiceSettings} />
          ) : null}
          {activeSection === "computer-control" ? (
            <ComputerControlView
              mode={mode}
              onModeChange={setMode}
              targetApp={targetApp}
              onTargetAppChange={setTargetApp}
              tasks={tasks}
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
