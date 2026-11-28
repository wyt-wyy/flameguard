"use client";

import { useEffect, useState } from "react";
import {
  clearHistory,
  deleteHistoryEntry,
  listHistory,
  togglePinHistory,
  type HistoryEntry,
} from "@/lib/history";

type Props = {
  open: boolean;
  onClose: () => void;
  onOpen: (entry: HistoryEntry) => void;
  refreshKey: number;
};

function formatWhen(ts: number): string {
  try {
    return new Intl.DateTimeFormat("en-HK", {
      timeZone: "Asia/Hong_Kong",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export function HistorySidebar({ open, onClose, onOpen, refreshKey }: Props) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    setEntries(listHistory());
  }, [open, refreshKey]);

  if (!open) return null;

  return (
    <aside className="history-drawer" aria-label="Session history">
      <div className="history-head">
        <h3>Local history</h3>
        <button type="button" className="chip-btn" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="history-note">
        Saved in this browser only (localStorage). No accounts.
      </p>

      {entries.length === 0 ? (
        <p className="history-empty">No saved runs yet. Analyze a sequence, then Save run.</p>
      ) : (
        <ul className="history-list">
          {entries.map((e) => (
            <li key={e.id} className="history-item">
              <button
                type="button"
                className="history-open"
                onClick={() => onOpen(e)}
              >
                <span className="history-label">
                  {e.pinned ? "Pinned · " : ""}
                  {e.label}
                </span>
                <span className="history-meta">
                  {e.score != null ? `${e.score}/100 · ${e.grade}` : " unscored"}
                  {e.regime ? ` · ${e.regime}` : ""}
                  <br />
                  {formatWhen(e.savedAt)} · {e.sequence.length} aa
                </span>
                <code className="history-seq">{e.sequence.slice(0, 28)}
                  {e.sequence.length > 28 ? "…" : ""}</code>
              </button>
              <div className="history-actions">
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    togglePinHistory(e.id);
                    setEntries(listHistory());
                  }}
                >
                  {e.pinned ? "Unpin" : "Pin"}
                </button>
                <button
                  type="button"
                  className="chip-btn danger-chip"
                  onClick={() => {
                    deleteHistoryEntry(e.id);
                    setEntries(listHistory());
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {entries.length > 0 && (
        <button
          type="button"
          className="chip-btn danger-chip history-clear"
          onClick={() => {
            if (window.confirm("Clear all local history?")) {
              clearHistory();
              setEntries([]);
            }
          }}
        >
          Clear all
        </button>
      )}
    </aside>
  );
}
