import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { INITIAL_INTEGRATIONS, INITIAL_ROUTINES } from "../../data/saraDefaults";
import type { ConnectionState, IntegrationItem, TaskRecord } from "../../types/sara";
import { EmptyState, Panel, SegmentedControl, StatusBadge } from "../ui/Primitives";

function badgeTone(status: ConnectionState) {
  return status;
}

export function HistoryView({
  tasks,
  onClearHistory,
  onStageRoutine,
}: {
  tasks: TaskRecord[];
  onClearHistory: () => void;
  onStageRoutine: (routineName: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "dry-run" | "disconnected">("all");

  const filtered = useMemo(() => {
    return tasks.filter((task) => {
      const matchesQuery = task.title.toLowerCase().includes(query.trim().toLowerCase());
      const matchesFilter = filter === "all" || task.status === filter;
      return matchesQuery && matchesFilter;
    });
  }, [tasks, query, filter]);

  return (
    <div className="view-stack">
      <Panel
        title="Previous Tasks &amp; Search"
        badge={
          tasks.length > 0 ? (
            <button type="button" className="btn btn-secondary" onClick={onClearHistory}>
              Clear History
            </button>
          ) : (
            <StatusBadge tone="neutral">0 Recorded</StatusBadge>
          )
        }
      >
        <div className="two-col-grid" style={{ marginBottom: 14 }}>
          <input
            type="search"
            className="input-field"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search previous tasks..."
            aria-label="Search task history"
          />
          <div>
            <SegmentedControl
              ariaLabel="Filter tasks by status"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "dry-run", label: "Dry-Run" },
                { value: "disconnected", label: "Staged Offline" },
              ]}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching tasks"
            subtitle="Task history will populate as you send commands when the Python engine is connected."
          />
        ) : (
          <div className="kv-list">
            {filtered.map((task) => (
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

      <Panel
        title="Saved Routines"
        badge={<StatusBadge tone="disconnected">Engine Offline</StatusBadge>}
      >
        <div className="kv-list">
          {INITIAL_ROUTINES.map((routine) => (
            <div key={routine.id} className="kv-row">
              <span>
                {routine.name} ({routine.mode} · {routine.trigger})
              </span>
              <div className="btn-row">
                <StatusBadge tone={badgeTone(routine.status)}>{routine.status}</StatusBadge>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onStageRoutine(`Run routine: ${routine.name} (${routine.mode})`)}
                >
                  Stage in Chat
                </button>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function FilesView({
  stagedAttachments,
  onAddAttachments,
  onRemoveAttachment,
}: {
  stagedAttachments: string[];
  onAddAttachments: (names: string[]) => void;
  onRemoveAttachment: (name: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const names = Array.from(e.target.files ?? []).map((f) => f.name);
    if (names.length > 0) {
      onAddAttachments(names);
    }
    e.target.value = "";
  };

  return (
    <div className="view-stack">
      <Panel
        title="Local Files &amp; Workspace Scope"
        badge={
          <div className="btn-row">
            <StatusBadge tone="disconnected">Filesystem Bridge Pending</StatusBadge>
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
            >
              Add File
            </button>
          </div>
        }
      >
        <p className="panel-copy" style={{ marginBottom: 14 }}>
          SARA Desktop only accesses files you explicitly attach or authorize within workspace
          boundaries.
        </p>

        {stagedAttachments.length === 0 ? (
          <EmptyState
            title="No local files staged"
            subtitle="Files attached in Chat or added here will appear for inspection."
          />
        ) : (
          <div className="kv-list">
            {stagedAttachments.map((name) => (
              <div key={name} className="kv-row">
                <span>{name}</span>
                <div className="btn-row">
                  <StatusBadge tone="disconnected">Staged locally</StatusBadge>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onRemoveAttachment(name)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

export function IntegrationsView() {
  const [category, setCategory] = useState<"all" | IntegrationItem["category"]>("all");

  const visible = useMemo(() => {
    if (category === "all") {
      return INITIAL_INTEGRATIONS;
    }
    return INITIAL_INTEGRATIONS.filter((item) => item.category === category);
  }, [category]);

  return (
    <div className="view-stack">
      <Panel
        title="AI Providers, Local Models &amp; MCP"
        badge={<StatusBadge tone="disconnected">0 Connected</StatusBadge>}
      >
        <p className="panel-copy" style={{ marginBottom: 12 }}>
          Status distinguishes <strong>connected</strong>, <strong>disconnected</strong> (awaiting
          the Python engine bridge), and <strong>unavailable</strong> capabilities. Provider
          credentials are never stored or displayed in the frontend.
        </p>

        <div style={{ marginBottom: 12 }}>
          <SegmentedControl
            ariaLabel="Filter integrations by category"
            value={category}
            onChange={setCategory}
            options={[
              { value: "all", label: "All" },
              { value: "ai-provider", label: "AI Providers" },
              { value: "local-model", label: "Local Models" },
              { value: "mcp", label: "MCP" },
            ]}
          />
        </div>

        <div className="kv-list">
          {visible.map((item) => (
            <div key={item.id} className="kv-row">
              <div>
                <div style={{ color: "var(--text-primary)", fontWeight: 500 }}>{item.name}</div>
                <div className="toggle-desc">{item.detail}</div>
              </div>
              <StatusBadge tone={badgeTone(item.status)}>{item.status}</StatusBadge>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
