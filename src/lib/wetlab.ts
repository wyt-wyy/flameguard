/**
 * Schema for future FlameGuard wet-lab results.
 * No fabricated FlameGuard assay numbers — empty by default.
 * External FR peptide demos (e.g. iGEM PyroForge Alp) are cited only as literature examples.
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
  source: "flameguard" | "external-example";
  citation?: string;
};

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

/**
 * External reference only (iGEM HK-Joint-School / PyroForge §8 narrative).
 * Shown as citation, never as FlameGuard results.
 */
export const EXTERNAL_ALP_EXAMPLE = {
  title: "External example — PyroForge Alp peptide burnt-net assay",
  summary:
    "iGEM HK-Joint-School (PyroForge) reported optimizing a fire-retardant peptide Alp1→Alp2 with a burnt-net assay improving from ~10.5 cm to ~8.5 cm. That software optimizes thermostability (Tm/ΔG), not FlameGuard’s FR-chemistry heuristic.",
  citationUrl: "https://2026.igem.wiki/hk-joint-school/software",
  sourceLabel: "iGEM 2026 HK-Joint-School software page §8 (external)",
};

/** Live FlameGuard wet-lab table — empty until real assays exist. */
export const FLAMEGUARD_WETLAB_RESULTS: WetLabResultRow[] = [];
