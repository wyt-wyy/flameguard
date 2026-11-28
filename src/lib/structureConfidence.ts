import type { AA } from "./aminoAcids";
import type { SS } from "./secondaryStructure";

/**
 * Local per-residue confidence proxy on a 0–100 scale, colored like
 * AlphaFold pLDDT for familiarity — NOT AlphaFold / real pLDDT.
 *
 * Combines Chou–Fasman propensity margin, local SS consistency, and a
 * coil soft-penalty. Honest label: "local confidence proxy".
 */

const P_H: Record<string, number> = {
  A: 1.42, C: 0.7, D: 1.01, E: 1.51, F: 1.13, G: 0.57, H: 1.0, I: 1.08,
  K: 1.16, L: 1.21, M: 1.45, N: 0.67, P: 0.57, Q: 1.11, R: 0.98, S: 0.77,
  T: 0.83, V: 1.06, W: 1.08, Y: 0.69,
};

const P_E: Record<string, number> = {
  A: 0.83, C: 1.19, D: 0.54, E: 0.37, F: 1.38, G: 0.75, H: 0.87, I: 1.6,
  K: 0.74, L: 1.3, M: 1.05, N: 0.89, P: 0.55, Q: 1.1, R: 0.93, S: 0.75,
  T: 1.19, V: 1.7, W: 1.37, Y: 1.47,
};

export type ConfidenceBand = "veryHigh" | "high" | "low" | "veryLow";

/** AlphaFold-inspired blues→oranges scale (visual language only). */
export function confidenceColor(score: number): string {
  if (score >= 90) return "#0053d6"; // very high — dark blue
  if (score >= 70) return "#65cbf3"; // confident — cyan
  if (score >= 50) return "#ffdb13"; // low — yellow
  return "#ff7d45"; // very low — orange
}

export function confidenceBand(score: number): ConfidenceBand {
  if (score >= 90) return "veryHigh";
  if (score >= 70) return "high";
  if (score >= 50) return "low";
  return "veryLow";
}

export function confidenceBandLabel(band: ConfidenceBand): string {
  switch (band) {
    case "veryHigh":
      return "Very high (≥90)";
    case "high":
      return "High (70–90)";
    case "low":
      return "Low (50–70)";
    case "veryLow":
      return "Very low (<50)";
  }
}

function windowMargin(seq: AA[], i: number, ss: SS): number {
  const n = seq.length;
  let h = 0;
  let e = 0;
  let c = 0;
  const lo = Math.max(0, i - 2);
  const hi = Math.min(n - 1, i + 2);
  for (let j = lo; j <= hi; j++) {
    const aa = seq[j];
    h += P_H[aa] ?? 1;
    e += P_E[aa] ?? 1;
    c += 1;
  }
  const hm = h / c;
  const em = e / c;
  if (ss === "H") return hm - Math.max(em, 1);
  if (ss === "E") return em - Math.max(hm, 1);
  // Coil: confident when neither helix nor strand is strongly preferred
  return 1.05 - Math.max(hm, em);
}

function localConsistency(ss: SS[], i: number): number {
  const n = ss.length;
  let same = 0;
  let total = 0;
  for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) {
    total += 1;
    if (ss[j] === ss[i]) same += 1;
  }
  return same / total;
}

/**
 * Per-residue local confidence proxy (0–100).
 * Higher when assigned SS has a clear propensity margin and neighbors agree.
 */
export function localConfidenceProxy(seq: AA[], ss: SS[]): number[] {
  const n = seq.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const margin = windowMargin(seq, i, ss[i] ?? "C");
    const cons = localConsistency(ss, i);
    // Map margin (~−0.4…0.6) + consistency → 0–100
    const raw = 52 + margin * 55 + cons * 28;
    const coilSoft = (ss[i] ?? "C") === "C" ? -8 : 0;
    out[i] = Math.max(20, Math.min(98, Math.round(raw + coilSoft)));
  }
  return out;
}

export function meanConfidence(scores: number[]): number {
  if (!scores.length) return 0;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}
