import type { RegimeLevel } from "./regime";

const STORAGE_KEY = "flameguard.sessionHistory.v1";
const MAX_ENTRIES = 24;

export type HistoryEntry = {
  id: string;
  savedAt: number;
  label: string;
  sequence: string;
  score: number | null;
  grade: string | null;
  regime: RegimeLevel | null;
  pinned?: boolean;
};

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readAll(): HistoryEntry[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e) => e && typeof e.id === "string" && typeof e.sequence === "string",
    );
  } catch {
    return [];
  }
}

function writeAll(entries: HistoryEntry[]) {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Quota / private mode — fail silently
  }
}

export function listHistory(): HistoryEntry[] {
  return readAll().sort((a, b) => {
    if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
    return b.savedAt - a.savedAt;
  });
}

export function saveHistoryEntry(
  partial: Omit<HistoryEntry, "id" | "savedAt"> & { id?: string },
): HistoryEntry {
  const entries = readAll();
  const id =
    partial.id ??
    `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const entry: HistoryEntry = {
    id,
    savedAt: Date.now(),
    label: partial.label || `Run · ${partial.sequence.slice(0, 12)}…`,
    sequence: partial.sequence,
    score: partial.score,
    grade: partial.grade,
    regime: partial.regime,
    pinned: partial.pinned,
  };

  const without = entries.filter((e) => e.id !== id && e.sequence !== entry.sequence);
  const next = [entry, ...without].slice(0, MAX_ENTRIES);
  // Keep pinned even if over limit by re-adding pinned dropped ones
  const pinned = entries.filter((e) => e.pinned && !next.some((n) => n.id === e.id));
  writeAll([...pinned, ...next].slice(0, MAX_ENTRIES + pinned.length));
  return entry;
}

export function deleteHistoryEntry(id: string) {
  writeAll(readAll().filter((e) => e.id !== id));
}

export function togglePinHistory(id: string) {
  const entries = readAll().map((e) =>
    e.id === id ? { ...e, pinned: !e.pinned } : e,
  );
  writeAll(entries);
}

export function clearHistory() {
  writeAll([]);
}
