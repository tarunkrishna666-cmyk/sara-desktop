import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { ChatMessage } from "../../types/sara";
import { MarkdownContent } from "../ui/MarkdownContent";
import { EmptyState, Panel, StatusBadge } from "../ui/Primitives";

interface ChatViewProps {
  brainConnected: boolean;
  killSwitchStopped: boolean;
  messages: ChatMessage[];
  isLoading: boolean;
  errorMessage: string | null;
  onSendMessage: (text: string, attachments: string[]) => void;
  onStopGeneration: () => void;
  onClearError: () => void;
  onClearMessages: () => void;
}

export function ChatView({
  brainConnected,
  killSwitchStopped,
  messages,
  isLoading,
  errorMessage,
  onSendMessage,
  onStopGeneration,
  onClearError,
  onClearMessages,
}: ChatViewProps) {
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isLoading]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).map((f) => f.name);
    if (files.length > 0) {
      setAttachments((prev) => Array.from(new Set([...prev, ...files])));
    }
    e.target.value = "";
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) {
      return;
    }
    onSendMessage(trimmed, attachments);
    setDraft("");
    setAttachments([]);
  };

  return (
    <div className="view-stack chat-shell">
      {!brainConnected ? (
        <div className="notice-banner" role="status">
          <strong>Python Engine Disconnected:</strong> SARA Desktop is running locally without an
          active AI engine connection. Messages are staged without simulated AI replies.
        </div>
      ) : null}

      {errorMessage ? (
        <div className="notice-banner" role="alert">
          <strong>Connection Notice:</strong> {errorMessage}{" "}
          <button type="button" className="btn btn-secondary" onClick={onClearError}>
            Dismiss
          </button>
        </div>
      ) : null}

      <Panel
        title="Conversation"
        badge={
          <div className="btn-row">
            <StatusBadge tone={brainConnected ? "connected" : "disconnected"}>
              {brainConnected ? "Connected" : "Disconnected"}
            </StatusBadge>
            {messages.length > 0 ? (
              <button type="button" className="btn btn-secondary" onClick={onClearMessages}>
                Clear
              </button>
            ) : null}
          </div>
        }
        className="chat-messages"
      >
        {messages.length === 0 ? (
          <EmptyState
            title="No conversation yet"
            subtitle="Enter a prompt below to stage a message. Real assistant replies will stream once the Python brain WebSocket bridge is connected."
          />
        ) : (
          <div className="chat-messages" aria-live="polite">
            {messages.map((msg) => (
              <article key={msg.id} className={`msg-bubble is-${msg.role}`}>
                <div className="msg-meta">
                  <span>
                    {msg.role === "user" ? "You" : msg.role === "assistant" ? "SARA" : "System"}
                  </span>
                  <span>{msg.timestamp}</span>
                </div>
                <MarkdownContent content={msg.content} />
                {msg.attachments && msg.attachments.length > 0 ? (
                  <div className="btn-row" style={{ marginTop: 8 }}>
                    {msg.attachments.map((name) => (
                      <StatusBadge key={name}>{name}</StatusBadge>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
            {isLoading ? (
              <div className="msg-bubble is-assistant" aria-live="polite">
                Waiting for engine response...
              </div>
            ) : null}
            <div ref={endRef} />
          </div>
        )}
      </Panel>

      <Panel title="Composer">
        {attachments.length > 0 ? (
          <div className="btn-row" style={{ marginBottom: 10 }}>
            {attachments.map((file) => (
              <button
                key={file}
                type="button"
                className="btn btn-secondary"
                onClick={() => setAttachments((prev) => prev.filter((item) => item !== file))}
                title="Remove attachment"
              >
                {file} ×
              </button>
            ))}
          </div>
        ) : null}

        <form className="composer-form" style={{ marginTop: 0 }} onSubmit={handleSubmit}>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            title="Attach local file reference"
          >
            Attach
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled
            title="Microphone capture requires native audio integration and explicit permission"
          >
            Mic (Unavailable)
          </button>
          <input
            type="text"
            className="input-field"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              brainConnected
                ? "Message SARA..."
                : "Stage a message (Python engine disconnected — no simulated replies)..."
            }
            aria-label="Chat message composer"
          />
          <button
            type="button"
            className="btn btn-danger-muted"
            disabled={!isLoading}
            onClick={onStopGeneration}
          >
            Stop
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!draft.trim() || isLoading || killSwitchStopped || !brainConnected}
            title={
              !brainConnected
                ? "Connect the Python engine before sending messages"
                : killSwitchStopped
                  ? "Reconnect after Emergency Stop before sending messages"
                  : "Send message"
            }
          >
            Send
          </button>
        </form>
      </Panel>
    </div>
  );
}
