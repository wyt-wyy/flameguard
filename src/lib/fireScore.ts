import { AA_PROPS, type AA } from "./aminoAcids";
import { assessRegime, type RegimeFlag } from "./regime";
import { MODEL_VERSION } from "./version";

export type FactorKey =
  | "aromatic"
  | "nitrogen"
  | "char"
  | "charge"
  | "hydrophobic"
  | "crosslink"
  | "length";

export type Factor = {
  key: FactorKey;
  label: string;
  score: number; // 0–100
  weight: number;
  detail: string;
};

export type FireAnalysis = {
  overall: number;
  grade: string;
  factors: Factor[];
  composition: Record<string, number>;
  netCharge: number;
  meanHydrophobicity: number;
  aromaticFraction: number;
  nitrogenFraction: number;
  interpretation: string[];
  modelNote: string;
  regime: RegimeFlag;
  modelVersion: string;
};

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function gradeFrom(score: number): string {
  if (score >= 85) return "A";
  if (score >= 72) return "B+";
  if (score >= 60) return "B";
  if (score >= 48) return "C+";
  if (score >= 36) return "C";
  if (score >= 24) return "D";
  return "F";
}

/**
 * Research heuristic for fire-retardant peptide potential.
 * Inspired by char-forming aromatics, N-rich gas-phase dilution,
 * hydroxylated dehydration (S/T), and disulfide crosslinking — NOT wet-lab validated.
 */
export function analyzeFireRetardancy(seq: AA[]): FireAnalysis {
  const n = seq.length || 1;
  const composition: Record<string, number> = {};
  let aromatic = 0;
  let nitrogen = 0;
  let char = 0;
  let chargeAbs = 0;
  let netCharge = 0;
  let hydro = 0;
  let cys = 0;
  let serThr = 0;
  let pro = 0;

  for (const aa of seq) {
    composition[aa] = (composition[aa] ?? 0) + 1;
    const p = AA_PROPS[aa];
    aromatic += p.aromatic;
    nitrogen += p.nitrogenRich;
    char += p.charForming;
    chargeAbs += Math.abs(p.charge);
    netCharge += p.charge;
    hydro += p.hydrophobicity;
    if (aa === "C") cys += 1;
    if (aa === "S" || aa === "T") serThr += 1;
    if (aa === "P") pro += 1;
  }

  const aromaticFraction = aromatic / n;
  const nitrogenFraction = nitrogen / n;
  const meanHydrophobicity = hydro / n;
  const charMean = char / n;

  // Target windows from FR polymer / char literature analogs (heuristic)
  const aromaticScore = clamp01(1 - Math.abs(aromaticFraction - 0.22) / 0.28) * 100;
  const nitrogenScore = clamp01(1 - Math.abs(nitrogenFraction - 0.28) / 0.32) * 100;
  const charScore = clamp01((charMean - 0.25) / 0.55) * 100;

  // Mild net charge aids solubility; extreme charge can hurt packing
  const chargeBalance = clamp01(1 - Math.abs(netCharge / n) / 0.45);
  const chargeDensity = clamp01(chargeAbs / n / 0.55);
  const chargeScore = (0.55 * chargeBalance + 0.45 * chargeDensity) * 100;

  // Amphipathic-ish: moderate hydrophobicity preferred
  const hydroScore =
    clamp01(1 - Math.abs(meanHydrophobicity - 0.2) / 3.2) * 100;

  // Disulfides + Ser/Thr dehydration + Pro rigidity
  const cysFrac = cys / n;
  const stFrac = serThr / n;
  const proFrac = pro / n;
  const crosslinkScore =
    (clamp01(cysFrac / 0.08) * 0.45 +
      clamp01(stFrac / 0.18) * 0.35 +
      clamp01(proFrac / 0.1) * 0.2) *
    100;

  // Length: short peptides score lower for bulk FR coatings; preferred ~20–80,
  // full analyzer capacity 200 aa (exploratory above the sweet spot).
  let lengthScore = 40;
  if (n >= 12 && n <= 200) {
    lengthScore = 100 - Math.abs(n - 40) * 0.9;
    lengthScore = Math.max(55, Math.min(100, lengthScore));
  } else if (n > 200) {
    lengthScore = Math.max(45, 90 - (n - 200) * 0.15);
  }

  const factors: Factor[] = [
    {
      key: "aromatic",
      label: "Aromatic / char precursors",
      score: Math.round(aromaticScore),
      weight: 0.22,
      detail: `${(aromaticFraction * 100).toFixed(1)}% aromatic-weighted residues (F/Y/W/H). Char-forming rings aid condensed-phase FR.`,
    },
    {
      key: "nitrogen",
      label: "Nitrogen-rich dilution",
      score: Math.round(nitrogenScore),
      weight: 0.2,
      detail: `${(nitrogenFraction * 100).toFixed(1)}% N-rich (R/K/H/N/Q/W). Nitrogen can favor gas-phase dilution analogs.`,
    },
    {
      key: "char",
      label: "Char-forming potential",
      score: Math.round(charScore),
      weight: 0.2,
      detail: `Mean char index ${(charMean * 100).toFixed(0)}/100 from residue propensity tables.`,
    },
    {
      key: "charge",
      label: "Charge balance",
      score: Math.round(chargeScore),
      weight: 0.12,
      detail: `Net charge ${netCharge >= 0 ? "+" : ""}${netCharge.toFixed(1)}; density ${(chargeAbs / n).toFixed(2)} per residue.`,
    },
    {
      key: "hydrophobic",
      label: "Hydrophobic packing",
      score: Math.round(hydroScore),
      weight: 0.1,
      detail: `Mean Kyte–Doolittle ${meanHydrophobicity.toFixed(2)}. Moderate hydrophobicity supports cohesive films.`,
    },
    {
      key: "crosslink",
      label: "Crosslink / dehydrate",
      score: Math.round(crosslinkScore),
      weight: 0.1,
      detail: `Cys ${cys}, Ser/Thr ${serThr}, Pro ${pro} — disulfide, dehydration, and kink rigidity cues.`,
    },
    {
      key: "length",
      label: "Chain length fitness",
      score: Math.round(lengthScore),
      weight: 0.06,
      detail: `${seq.length} residues. Preferred window ≈ 20–80 aa; analyzer accepts up to 200 aa.`,
    },
  ];

  const overall = Math.round(
    factors.reduce((s, f) => s + f.score * f.weight, 0),
  );

  const interpretation: string[] = [];
  if (overall >= 70) {
    interpretation.push(
      "Heuristic profile looks relatively strong for exploratory FR peptide design.",
    );
  } else if (overall >= 45) {
    interpretation.push(
      "Mixed profile — some FR-favorable chemistry, but redesign could lift weak factors.",
    );
  } else {
    interpretation.push(
      "Low heuristic score. Consider enriching aromatics, N-rich residues, or Ser/Thr/Cys within structural constraints.",
    );
  }

  const weakest = [...factors].sort((a, b) => a.score - b.score).slice(0, 2);
  interpretation.push(
    `Lowest factors: ${weakest.map((w) => w.label.toLowerCase()).join(" and ")}.`,
  );

  if (aromaticFraction < 0.08) {
    interpretation.push("Very few aromatics — char formation may be limited.");
  }
  if (nitrogenFraction < 0.1) {
    interpretation.push("Low nitrogen content relative to N-based FR motifs.");
  }
  if (cys >= 2) {
    interpretation.push("Multiple cysteines may enable disulfide crosslinking under oxidative cure.");
  }

  const regime = assessRegime(seq.length, {
    aromaticFraction,
    nitrogenFraction,
  });

  return {
    overall,
    grade: gradeFrom(overall),
    factors,
    composition,
    netCharge,
    meanHydrophobicity,
    aromaticFraction,
    nitrogenFraction,
    interpretation,
    modelNote:
      "Research heuristic model based on residue chemistry analogs — not wet-lab combustion data, LOI, or UL-94 results.",
    modelVersion: MODEL_VERSION,
    regime,
  };
}
