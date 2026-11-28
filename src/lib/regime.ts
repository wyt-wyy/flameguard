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
 * Trusted length window for the FR peptide heuristic is ~20–80 aa.
 * Outside that the score remains computable but is flagged.
 */
type RegimeInputs = Pick<
  FireAnalysis,
  "aromaticFraction" | "nitrogenFraction"
> | null;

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

  if (length < 12 || length > 120) {
    level = "out-of-regime";
    reasons.push(
      length < 12
        ? `Length ${length} aa is below the exploratory floor (≥12).`
        : `Length ${length} aa is above the exploratory ceiling (≤120).`,
    );
  } else if (length < 20 || length > 80) {
    level = "exploratory";
    reasons.push(
      `Length ${length} aa is outside the trusted sweet spot (20–80 aa).`,
    );
  } else {
    reasons.push(`Length ${length} aa is inside the trusted window (20–80 aa).`);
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
