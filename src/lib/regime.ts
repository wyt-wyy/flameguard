import type { FireAnalysis } from "./fireScore";

/** Reliability / trusted-regime cue analogous to High / Low / Unavailable flags. */
export type RegimeLevel = "high" | "exploratory" | "out-of-regime" | "unavailable";

export type RegimeFlag = {
  level: RegimeLevel;
  label: string;
  short: string;
  reasons: string[];
};

/**
 * Preferred / trusted length window for the FR peptide heuristic is ~20–80 aa.
 * Analyzer capacity is 200 aa: lengths through 200 remain scoreable (exploratory
 * above the sweet spot) and are not rejected. Outside 5–200 the score is flagged.
 */
type RegimeInputs = Pick<
  FireAnalysis,
  "aromaticFraction" | "nitrogenFraction"
> | null;

/** Preferred High-regime window (composition permitting). */
export const TRUSTED_LEN_MIN = 20;
export const TRUSTED_LEN_MAX = 80;
/** Exploratory band floors/ceilings (inclusive); hard analyzer max is 200. */
export const EXPLORATORY_LEN_MIN = 12;
export const EXPLORATORY_LEN_MAX = 200;

export function assessRegime(
  length: number,
  analysis: RegimeInputs,
): RegimeFlag {
  if (!analysis || length < 5) {
    return {
      level: "unavailable",
      label: "Unavailable",
      short: "Score unavailable",
      reasons: ["Need at least 5 standard amino acids to score."],
    };
  }

  const reasons: string[] = [];
  let level: RegimeLevel = "high";

  if (length < EXPLORATORY_LEN_MIN || length > EXPLORATORY_LEN_MAX) {
    level = "out-of-regime";
    reasons.push(
      length < EXPLORATORY_LEN_MIN
        ? `Length ${length} aa is below the exploratory floor (≥${EXPLORATORY_LEN_MIN}).`
        : `Length ${length} aa is above analyzer capacity (≤${EXPLORATORY_LEN_MAX} aa).`,
    );
  } else if (length < TRUSTED_LEN_MIN || length > TRUSTED_LEN_MAX) {
    level = "exploratory";
    reasons.push(
      `Length ${length} aa is outside the preferred sweet spot (${TRUSTED_LEN_MIN}–${TRUSTED_LEN_MAX} aa); still within the ≤${EXPLORATORY_LEN_MAX} aa capacity.`,
    );
  } else {
    reasons.push(
      `Length ${length} aa is inside the preferred window (${TRUSTED_LEN_MIN}–${TRUSTED_LEN_MAX} aa).`,
    );
  }

  // Extreme composition pushes confidence down even inside length window
  if (analysis.aromaticFraction < 0.02 && analysis.nitrogenFraction < 0.05) {
    if (level === "high") level = "exploratory";
    reasons.push(
      "Very low aromatic and N-rich content — chemistry far from FR-leaning motifs.",
    );
  }

  if (analysis.aromaticFraction > 0.55) {
    if (level === "high") level = "exploratory";
    reasons.push(
      "Extremely aromatic — outside typical peptide FR composition bands.",
    );
  }

  const label =
    level === "high"
      ? "High"
      : level === "exploratory"
        ? "Exploratory"
        : level === "out-of-regime"
          ? "Out of regime"
          : "Unavailable";

  const short =
    level === "high"
      ? "In trusted regime"
      : level === "exploratory"
        ? "Exploratory regime"
        : level === "out-of-regime"
          ? "Outside intended regime"
          : "Unavailable";

  return { level, label, short, reasons };
}
