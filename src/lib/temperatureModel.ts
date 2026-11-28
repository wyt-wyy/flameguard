import type { AA } from "./aminoAcids";
import { localConfidenceProxy } from "./structureConfidence";
import { predictSecondary, type SS } from "./secondaryStructure";

/**
 * Heuristic temperature response for structure schematics.
 * Research / teaching model only — not molecular dynamics, not ΔG / Tm.
 */

export const TEMP_MIN_C = 5;
export const TEMP_MAX_C = 95;
export const TEMP_REF_C = 25;

export type TempSnapshot = {
  temperatureC: number;
  /** Softened secondary structure at this T. */
  ss: SS[];
  /** Local confidence proxy after softening (drops as SS melts). */
  confidence: number[];
  /** Per-residue RMSF-like amplitude (Å-ish units, relative). */
  rmsf: number[];
  /** Relative stability 0–1 (1 = most ordered at ref T). */
  relativeStability: number;
  /** Helix / strand / coil fractions after softening. */
  fractions: { helix: number; strand: number; coil: number };
};

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

/** How much ordered structure melts as T rises above reference. */
export function meltFactor(temperatureC: number): number {
  // Sigmoid-ish melt centered ~55 °C; cool temps slightly tighten order.
  const t = temperatureC;
  if (t <= TEMP_REF_C) {
    return Math.max(-0.12, (t - TEMP_REF_C) / 80);
  }
  const x = (t - 40) / 18;
  return clamp01(1 / (1 + Math.exp(-x))) * 0.95;
}

/**
 * Soften H/E toward coil using propensity margins and melt factor.
 * Deterministic — same sequence + T → same schematic.
 */
export function softenSecondary(
  seq: AA[],
  baseSs: SS[],
  temperatureC: number,
): SS[] {
  const melt = meltFactor(temperatureC);
  if (melt <= 0) return [...baseSs];

  const n = seq.length;
  const out: SS[] = [...baseSs];
  const conf = localConfidenceProxy(seq, baseSs);

  for (let i = 0; i < n; i++) {
    if (out[i] === "C") continue;
    // Low-confidence ordered residues melt first
    const vulnerability = (100 - conf[i]) / 100;
    const threshold = 0.28 + vulnerability * 0.55;
    if (melt > threshold) {
      out[i] = "C";
    } else if (melt > threshold * 0.65 && i > 0 && i < n - 1) {
      // Edge of segments fray earlier
      if (baseSs[i - 1] !== baseSs[i] || baseSs[i + 1] !== baseSs[i]) {
        out[i] = "C";
      }
    }
  }

  // Collapse short leftover H/E runs (<3) to coil (same rule as predictor)
  let i = 0;
  while (i < n) {
    let j = i;
    while (j < n && out[j] === out[i]) j++;
    if ((out[i] === "H" || out[i] === "E") && j - i < 3) {
      for (let k = i; k < j; k++) out[k] = "C";
    }
    i = j;
  }

  return out;
}

/** Relative RMSF-like amplitude; higher for coil and high T. */
export function rmsfProxy(
  ss: SS[],
  temperatureC: number,
  confidence: number[],
): number[] {
  const melt = Math.max(0, meltFactor(temperatureC));
  const thermal = 0.35 + melt * 1.8 + Math.max(0, (temperatureC - TEMP_REF_C) / 70);
  return ss.map((s, i) => {
    const base = s === "C" ? 1.35 : s === "E" ? 0.7 : 0.55;
    const soft = (100 - (confidence[i] ?? 60)) / 100;
    return Number((base * thermal * (0.75 + soft * 0.6)).toFixed(3));
  });
}

/** Relative stability curve point (heuristic, not free energy). */
export function relativeStability(
  seq: AA[],
  baseSs: SS[],
  temperatureC: number,
): number {
  const soft = softenSecondary(seq, baseSs, temperatureC);
  const ordered = soft.filter((s) => s !== "C").length;
  const n = Math.max(seq.length, 1);
  const orderFrac = ordered / n;
  const melt = meltFactor(temperatureC);
  // Pack a bit of composition rigidity (Pro/Cys/aromatics resist melt visually)
  let rigid = 0;
  for (const aa of seq) {
    if (aa === "P" || aa === "C" || aa === "W" || aa === "Y" || aa === "F") {
      rigid += 1;
    }
  }
  const rigidBonus = Math.min(0.12, (rigid / n) * 0.35);
  return clamp01(orderFrac * (1 - melt * 0.55) + rigidBonus * (1 - melt));
}

export function stabilityCurve(
  seq: AA[],
  baseSs: SS[],
  steps = 19,
): { temperatureC: number; stability: number }[] {
  const out: { temperatureC: number; stability: number }[] = [];
  for (let i = 0; i < steps; i++) {
    const temperatureC =
      TEMP_MIN_C + ((TEMP_MAX_C - TEMP_MIN_C) * i) / (steps - 1);
    out.push({
      temperatureC,
      stability: relativeStability(seq, baseSs, temperatureC),
    });
  }
  return out;
}

export function snapshotAtTemperature(
  seq: AA[],
  temperatureC: number,
  baseSs?: SS[],
): TempSnapshot {
  const base = baseSs ?? predictSecondary(seq);
  const ss = softenSecondary(seq, base, temperatureC);
  const confidence = localConfidenceProxy(seq, ss);
  // Confidence drifts down with melt even for remaining order
  const melt = Math.max(0, meltFactor(temperatureC));
  const adjusted = confidence.map((c) =>
    Math.max(18, Math.round(c * (1 - melt * 0.35))),
  );
  const rmsf = rmsfProxy(ss, temperatureC, adjusted);
  const n = Math.max(seq.length, 1);
  const helix = ss.filter((s) => s === "H").length;
  const strand = ss.filter((s) => s === "E").length;
  const coil = ss.filter((s) => s === "C").length;
  return {
    temperatureC,
    ss,
    confidence: adjusted,
    rmsf,
    relativeStability: relativeStability(seq, base, temperatureC),
    fractions: {
      helix: helix / n,
      strand: strand / n,
      coil: coil / n,
    },
  };
}
