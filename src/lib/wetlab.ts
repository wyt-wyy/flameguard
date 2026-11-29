/**
 * Wet-lab results log — user-addable TGA / LOI / UL-94 / burnt-net / cone rows.
 * Persisted in localStorage. Schema sample is not real FlameGuard data.
 */

export type WetLabAssayKind =
  | "burnt-net"
  | "LOI"
  | "UL-94"
  | "TGA"
  | "cone-calorimetry"
  | "other";

export type WetLabResultRow = {
  id: string;
  designId: string;
  sequence: string;
  assay: WetLabAssayKind;
  metric: string;
  value: number | null;
  unit: string;
  notes: string;
  source: "flameguard" | "external-example" | "user";
  citation?: string;
  createdAt?: string;
};

const STORAGE_KEY = "flameguard.wetlab.v1";

export const WETLAB_ASSAYS: WetLabAssayKind[] = [
  "TGA",
  "LOI",
  "UL-94",
  "burnt-net",
  "cone-calorimetry",
  "other",
];

/** Sample schema / column contract for integrators — not real FlameGuard data. */
export const WETLAB_SCHEMA_SAMPLE: WetLabResultRow[] = [
  {
    id: "schema-example-1",
    designId: "FG-DESIGN-ID",
    sequence: "AEAAAK…",
    assay: "burnt-net",
    metric: "char length",
    value: null,
    unit: "cm",
    notes: "Placeholder row — replace with measured FlameGuard assay data.",
    source: "flameguard",
  },
];

export const EXTERNAL_ALP_EXAMPLE = {
  title: "External example — PyroForge Alp peptide burnt-net assay",
  summary:
    "iGEM HK-Joint-School (PyroForge) reported optimizing a fire-retardant peptide Alp1→Alp2 with a burnt-net assay improving from ~10.5 cm to ~8.5 cm. That software optimizes thermostability (Tm/ΔG), not FlameGuard’s FR-chemistry heuristic.",
  citationUrl: "https://2026.igem.wiki/hk-joint-school/software",
  sourceLabel: "iGEM 2026 HK-Joint-School software page §8 (external)",
};

/** Built-in empty table (legacy export). Prefer loadWetLabRows(). */
export const FLAMEGUARD_WETLAB_RESULTS: WetLabResultRow[] = [];

export function loadWetLabRows(): WetLabResultRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WetLabResultRow[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveWetLabRows(rows: WetLabResultRow[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
}

export function addWetLabRow(
  input: Omit<WetLabResultRow, "id" | "source" | "createdAt"> & {
    id?: string;
  },
): WetLabResultRow[] {
  const rows = loadWetLabRows();
  const row: WetLabResultRow = {
    ...input,
    id: input.id ?? `wl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source: "user",
    createdAt: new Date().toISOString(),
  };
  const next = [row, ...rows];
  saveWetLabRows(next);
  return next;
}

export function deleteWetLabRow(id: string): WetLabResultRow[] {
  const next = loadWetLabRows().filter((r) => r.id !== id);
  saveWetLabRows(next);
  return next;
}

export function clearWetLabRows(): WetLabResultRow[] {
  saveWetLabRows([]);
  return [];
}

export function wetLabToCsv(rows: WetLabResultRow[]): string {
  const header = [
    "id",
    "designId",
    "sequence",
    "assay",
    "metric",
    "value",
    "unit",
    "notes",
    "source",
    "createdAt",
  ];
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        r.designId,
        r.sequence,
        r.assay,
        r.metric,
        r.value,
        r.unit,
        r.notes,
        r.source,
        r.createdAt ?? "",
      ]
        .map(esc)
        .join(","),
    );
  }
  return lines.join("\n");
}

export function wetLabToJson(rows: WetLabResultRow[]): string {
  return JSON.stringify(
    {
      format: "flameguard-wetlab-v1",
      exportedAt: new Date().toISOString(),
      rows,
    },
    null,
    2,
  );
}
