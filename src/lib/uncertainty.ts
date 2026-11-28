import type { AA } from "./aminoAcids";
import { AA_CODES } from "./aminoAcids";
import type { RegimeFlag } from "./regime";
import { quickFrProxy } from "./pyrolysis";

/**
 * Uncertainty quantification for FR scores.
 *
 * - Confidence tier High / Medium / Low from regime + sequence length +
 *   Monte Carlo score dispersion.
 * - Monte Carlo: random single-residue perturbations (composition sensitivity),
 *   report mean ± interval — not only point estimates.
 *
 * This is epistemic/sensitivity UQ around the heuristic, not experimental SEM.
 */

export type ConfidenceTier = "High" | "Medium" | "Low";

export type UncertaintyReport = {
  tier: ConfidenceTier;
  reasons: string[];
  /** Point overall score that was analyzed. */
  pointEstimate: number;
  /** Monte Carlo mean of perturbed overall proxies. */
  mcMean: number;
  /** Approximate 90% interval from MC samples. */
  mcLow: number;
  mcHigh: number;
  samples: number;
  seed: number;
};

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] * (hi - idx) + sorted[hi] * (idx - lo);
}

export function estimateUncertainty(
  seq: AA[],
  pointEstimate: number,
  regime: RegimeFlag,
  opts: { seed?: number; samples?: number } = {},
): UncertaintyReport {
  const seed = opts.seed ?? 42;
  const samples = opts.samples ?? 48;
  const rnd = mulberry32(seed);
  const codes = AA_CODES.split("") as AA[];
  const scores: number[] = [];

  for (let s = 0; s < samples; s++) {
    const next = [...seq];
    const nMut = 1 + Math.floor(rnd() * 3);
    for (let m = 0; m < nMut; m++) {
      const i = Math.floor(rnd() * next.length);
      next[i] = codes[Math.floor(rnd() * codes.length)];
    }
    scores.push(quickFrProxy(next));
  }

  scores.sort((a, b) => a - b);
  const mcMean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const mcLow = percentile(scores, 0.05);
  const mcHigh = percentile(scores, 0.95);
  const spread = mcHigh - mcLow;

  const reasons: string[] = [];
  let tier: ConfidenceTier = "High";

  if (regime.level === "unavailable" || regime.level === "out-of-regime") {
    tier = "Low";
    reasons.push(`Regime ${regime.label} — heuristic outside trusted window.`);
  } else if (regime.level === "exploratory") {
    tier = "Medium";
    reasons.push("Exploratory regime — length or composition extremes.");
  }

  if (seq.length < 12) {
    tier = "Low";
    reasons.push("Short sequence (<12 aa) — high sensitivity to single edits.");
  } else if (seq.length > 120) {
    if (tier === "High") tier = "Medium";
    reasons.push("Long chain (>120) — local heuristics average out signals.");
  }

  if (spread > 35) {
    tier = tier === "High" ? "Medium" : "Low";
    reasons.push(
      `Wide MC interval (±~${(spread / 2).toFixed(0)}) — composition-sensitive.`,
    );
  } else if (spread > 22 && tier === "High") {
    tier = "Medium";
    reasons.push("Moderate MC dispersion under residue perturbations.");
  }

  if (reasons.length === 0) {
    reasons.push("In-regime length/composition with tight Monte Carlo interval.");
  }

  return {
    tier,
    reasons,
    pointEstimate,
    mcMean: Math.round(mcMean * 10) / 10,
    mcLow: Math.round(mcLow),
    mcHigh: Math.round(mcHigh),
    samples,
    seed,
  };
}
