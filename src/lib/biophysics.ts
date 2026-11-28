import { AA_PROPS, type AA } from "./aminoAcids";
import { predictSecondary, type SS } from "./secondaryStructure";

/**
 * Tier-1 always-on offline biophysical viability gating (CPU / local only).
 *
 * Metrics (standard protein biochemistry — no ML):
 * - GRAVY: mean Kyte–Doolittle hydrophobicity (Kyte & Doolittle, 1982)
 * - KD windows: sliding-window hydrophobic patches
 * - pI / net charge at pH 7 (approximate side-chain pKa model)
 * - Instability index (Guruprasad et al., 1990 dipeptide weights, simplified)
 * - Unpaired Cys penalty (odd Cys count → free thiol risk)
 * - Hydrophobic patch penalties
 * - SS-breaker / buried-core mutation blocks (used by redesign unless override)
 *
 * Refs: Kyte J, Doolittle RF (1982) J Mol Biol; Guruprasad K et al. (1990)
 * Protein Eng; common developability heuristics (CamSol / Solubility literature themes).
 */

export type BiophysicsReport = {
  gravy: number;
  pI: number;
  netChargePh7: number;
  instabilityIndex: number;
  unpairedCys: number;
  cysCount: number;
  hydrophobicPatchMax: number;
  hydrophobicPatchPenalty: number;
  aggregationRisk: "low" | "medium" | "high";
  solubilityOk: boolean;
  developability: number; // 0–100 higher = better
  blockers: string[];
  warnings: string[];
  overrideActive: boolean;
  /** Hard gate passed (or overridden). */
  pass: boolean;
};

/** Approximate side-chain pKa (Edsall / typical protein values). */
const PKA: Partial<Record<AA, number>> = {
  D: 3.9,
  E: 4.3,
  H: 6.0,
  C: 8.3,
  Y: 10.1,
  K: 10.5,
  R: 12.5,
};

const POSITIVE: AA[] = ["K", "R", "H"];
const NEGATIVE: AA[] = ["D", "E"];

/** Simplified Guruprasad dipeptide instability weights (subset; unknown → 1). */
const DIPEPTIDE_II: Record<string, number> = {
  WW: 1.0, WY: 1.0, WP: 20.0, WA: 1.0,
  PW: 20.0, PP: 20.0, PN: 20.0, PD: 20.0,
  NG: 1.0, NM: 1.0, NN: 1.0,
  DG: 1.0, DI: 1.0,
  IG: 1.0, IE: 1.0,
  EW: 1.0, EE: 1.0,
  RK: 1.0, RR: 1.0,
  // High-instability class samples from the published table themes:
  TW: 20.0, TI: 20.0, TY: 20.0,
  RH: 20.0, RN: 20.0,
  DH: 20.0, DW: 20.0,
  YH: 20.0, YW: 20.0,
  HW: 20.0, HN: 20.0,
  FH: 20.0, FW: 20.0,
  CW: 20.0, CN: 1.0,
  MW: 20.0, MH: 20.0,
};

function chargeAtPh(aa: AA, ph: number): number {
  if (POSITIVE.includes(aa)) {
    const pka = PKA[aa] ?? 10.5;
    return 1 / (1 + Math.pow(10, ph - pka));
  }
  if (NEGATIVE.includes(aa)) {
    const pka = PKA[aa] ?? 4.0;
    return -1 / (1 + Math.pow(10, pka - ph));
  }
  if (aa === "C" || aa === "Y") {
    const pka = PKA[aa]!;
    return -1 / (1 + Math.pow(10, pka - ph));
  }
  return 0;
}

/** Net charge including termini (N-term ~9.0, C-term ~2.0). */
export function netChargeAtPh(seq: AA[], ph: number): number {
  let q = 0;
  for (const aa of seq) q += chargeAtPh(aa, ph);
  // Termini
  q += 1 / (1 + Math.pow(10, ph - 9.0));
  q += -1 / (1 + Math.pow(10, 2.0 - ph));
  return q;
}

/** Isoelectric point via bisection on net charge. */
export function estimatePI(seq: AA[]): number {
  let lo = 0;
  let hi = 14;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (netChargeAtPh(seq, mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function gravyScore(seq: AA[]): number {
  if (!seq.length) return 0;
  let s = 0;
  for (const aa of seq) s += AA_PROPS[aa].hydrophobicity;
  return s / seq.length;
}

/** Max mean Kyte–Doolittle over a sliding window (default 7). */
export function maxHydrophobicWindow(seq: AA[], window = 7): number {
  if (seq.length < window) return gravyScore(seq);
  let max = -Infinity;
  for (let i = 0; i <= seq.length - window; i++) {
    let s = 0;
    for (let j = 0; j < window; j++) s += AA_PROPS[seq[i + j]].hydrophobicity;
    max = Math.max(max, s / window);
  }
  return max;
}

export function instabilityIndex(seq: AA[]): number {
  if (seq.length < 2) return 0;
  let sum = 0;
  for (let i = 0; i < seq.length - 1; i++) {
    const key = seq[i] + seq[i + 1];
    sum += DIPEPTIDE_II[key] ?? 1.0;
  }
  return (10 / seq.length) * sum;
}

/** Residues often treated as buried-core hydrophobic (I/L/V/F/M/W). */
export const CORE_HYDROPHOBICS = new Set<AA>(["I", "L", "V", "F", "M", "W"]);

/** Strong helix/strand breakers for soft SS preservation. */
export const SS_BREAKERS = new Set<AA>(["P", "G"]);

/**
 * Whether a proposed mutation should be blocked by Tier-1 structural gates.
 * - Replacing core hydrophobic in predicted sheet/helix core-like stretch
 * - Introducing SS-breaker into ordered SS (unless already breaker)
 */
export function mutationBlocked(
  seq: AA[],
  index: number,
  to: AA,
  ss?: SS[],
): { blocked: boolean; reason?: string } {
  const from = seq[index];
  if (from === to) return { blocked: false };
  const structure = ss ?? predictSecondary(seq);
  const local = structure[index];

  if (
    CORE_HYDROPHOBICS.has(from) &&
    !CORE_HYDROPHOBICS.has(to) &&
    (local === "H" || local === "E")
  ) {
    return {
      blocked: true,
      reason: `Buried-core-like ${from}${index + 1} in ${local} → ${to} blocked (override to allow).`,
    };
  }
  if (
    SS_BREAKERS.has(to) &&
    !SS_BREAKERS.has(from) &&
    (local === "H" || local === "E")
  ) {
    return {
      blocked: true,
      reason: `SS-breaker ${to} into ordered ${local} at ${index + 1} blocked (override to allow).`,
    };
  }
  return { blocked: false };
}

export function assessBiophysics(
  seq: AA[],
  opts: { override?: boolean; maxCysAdditions?: number; baseCys?: number } = {},
): BiophysicsReport {
  const gravy = gravyScore(seq);
  const netChargePh7 = netChargeAtPh(seq, 7);
  const pI = estimatePI(seq);
  const ii = instabilityIndex(seq);
  const cysCount = seq.filter((a) => a === "C").length;
  const unpairedCys = cysCount % 2;
  const hydrophobicPatchMax = maxHydrophobicWindow(seq, 7);

  const blockers: string[] = [];
  const warnings: string[] = [];

  // Aggregation / solubility heuristics (transparent thresholds)
  let hydrophobicPatchPenalty = 0;
  if (hydrophobicPatchMax > 2.5) {
    hydrophobicPatchPenalty = Math.min(40, (hydrophobicPatchMax - 2.5) * 20);
    warnings.push(
      `Hydrophobic patch window max KD ${hydrophobicPatchMax.toFixed(2)} (>2.5) — aggregation risk.`,
    );
  }
  if (gravy > 0.5) {
    blockers.push(`GRAVY ${gravy.toFixed(2)} > 0.5 — likely poor aqueous solubility.`);
  } else if (gravy > 0.3) {
    warnings.push(`GRAVY ${gravy.toFixed(2)} moderately hydrophobic.`);
  }
  if (Math.abs(netChargePh7) < 0.5 && seq.length >= 12) {
    warnings.push("Near-neutral net charge at pH 7 — watch colloidal stability.");
  }
  if (ii > 40) {
    warnings.push(`Instability index ${ii.toFixed(1)} > 40 (Guruprasad unstable class).`);
  }
  if (unpairedCys) {
    warnings.push(`Odd Cys count (${cysCount}) — unpaired thiol / oxidation risk.`);
  }
  if (
    opts.maxCysAdditions !== undefined &&
    opts.baseCys !== undefined &&
    cysCount - opts.baseCys > opts.maxCysAdditions
  ) {
    blockers.push(
      `Cys additions ${cysCount - opts.baseCys} exceed max ${opts.maxCysAdditions}.`,
    );
  }

  const aggregationRisk: BiophysicsReport["aggregationRisk"] =
    hydrophobicPatchMax > 3.2 || gravy > 0.5
      ? "high"
      : hydrophobicPatchMax > 2.5 || gravy > 0.3
        ? "medium"
        : "low";

  const solubilityOk = gravy <= 0.5 && hydrophobicPatchMax <= 3.5;

  // Developability 0–100
  let developability = 100;
  developability -= Math.min(35, Math.max(0, gravy) * 40);
  developability -= hydrophobicPatchPenalty;
  developability -= Math.min(20, Math.max(0, ii - 40) * 0.5);
  developability -= unpairedCys * 8;
  developability -= Math.min(15, Math.abs(netChargePh7) < 0.5 ? 10 : 0);
  developability = Math.max(0, Math.min(100, Math.round(developability)));

  const overrideActive = !!opts.override;
  const hardFail = blockers.length > 0 || !solubilityOk;
  const pass = overrideActive || !hardFail;

  if (!solubilityOk && !blockers.some((b) => b.includes("GRAVY"))) {
    blockers.push("Solubility / aggregation hard constraint failed.");
  }

  return {
    gravy,
    pI,
    netChargePh7,
    instabilityIndex: ii,
    unpairedCys,
    cysCount,
    hydrophobicPatchMax,
    hydrophobicPatchPenalty,
    aggregationRisk,
    solubilityOk,
    developability,
    blockers: overrideActive ? blockers.map((b) => `[overridden] ${b}`) : blockers,
    warnings,
    overrideActive,
    pass,
  };
}
