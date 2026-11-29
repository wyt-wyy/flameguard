import { AA_PROPS, type AA } from "./aminoAcids";
import { elementalComposition, type ElementalComposition } from "./composition";
import { assessRegime, type RegimeFlag } from "./regime";
import { MODEL_VERSION } from "./version";
import {
  assessBiophysics,
  type BiophysicsReport,
} from "./biophysics";
import {
  estimateUncertainty,
  type UncertaintyReport,
} from "./uncertainty";
import { resolveComputeMode, type ComputeMode } from "./computeMode";
import {
  acidCatalystRaw,
  charFormingRaw,
  countPolySTRuns,
  findCk2Sites,
  gasDilutionRaw,
} from "./pyrolysis";

export {
  acidCatalystRaw,
  charFormingRaw,
  countPolySTRuns,
  findCk2Sites,
  gasDilutionRaw,
} from "./pyrolysis";

/**
 * Factor keys for the pyrolysis / intumescent FR model (v2.1).
 *
 * FR chemistry factors only enter `overall`. Context metrics (charge window,
 * hydrophobicity packing cue, chain-length fitness) are reported separately
 * so they cannot contradict char / aromatic chemistry sub-scores.
 */
export type ChemistryFactorKey =
  | "char"
  | "gasDilution"
  | "acidCatalyst"
  | "aromatic"
  | "nitrogen"
  | "crosslink";

export type ContextFactorKey = "charge" | "hydrophobic" | "length";

export type FactorKey = ChemistryFactorKey | ContextFactorKey;

export type Factor = {
  key: FactorKey;
  label: string;
  /** Normalized sub-score 0–100. */
  score: number;
  /** Weight in overall FR score; 0 for context-only factors. */
  weight: number;
  detail: string;
  /** Raw physical metric before normalization (when applicable). */
  raw?: number;
  rawUnit?: string;
  /** chemistry = FR overall; context = biophysics/length cues (not in overall). */
  group: "chemistry" | "context";
};

export type IntumescentSubscores = {
  charForming: { raw: number; score: number; detail: string };
  gasDilution: { raw: number; score: number; detail: string };
  acidCatalyst: {
    raw: number;
    score: number;
    detail: string;
    ck2Sites: number;
    polySTRuns: number;
    acidicFraction: number;
    ptmPhosphorylationAssumed: boolean;
  };
};

export type FireAnalysis = {
  overall: number;
  /** Alias of overall — FR chemistry only (excludes length/charge/hydro context). */
  chemistryScore: number;
  grade: string;
  factors: Factor[];
  /** Factors that enter overall (weights sum to 1). */
  chemistryFactors: Factor[];
  /** Biophysics / length context — displayed separately, weight 0. */
  contextFactors: Factor[];
  composition: Record<string, number>;
  elemental: ElementalComposition;
  intumescent: IntumescentSubscores;
  netCharge: number;
  meanHydrophobicity: number;
  aromaticFraction: number;
  nitrogenFraction: number;
  interpretation: string[];
  modelNote: string;
  regime: RegimeFlag;
  modelVersion: string;
  biophysics: BiophysicsReport;
  uncertainty: UncertaintyReport;
  computeMode: ComputeMode;
};

export type AnalyzeOptions = {
  seed?: number;
  ptmPhosphoSites?: number[];
  enableTier2?: boolean;
  overrideBiophysics?: boolean;
  skipUncertainty?: boolean;
  uncertaintySamples?: number;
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

function normalizeCharScore(raw: number): number {
  return Math.round(clamp01((raw - 0.08) / 0.72) * 100);
}

function normalizeGasScore(raw: number): number {
  return Math.round(clamp01(raw) * 100);
}

function normalizeAcidScore(raw: number): number {
  return Math.round(clamp01(raw) * 100);
}

/**
 * Research FR model grounded in bio-macromolecule pyrolysis / intumescent chemistry.
 * Always-on Tier-1 biophysics + UQ; Tier-2 optional and never required.
 *
 * v2.1: aromatic & nitrogen sub-scores are monotonic with chemistry (aligned with
 * char / gas dilution) — no opposing “sweet-spot window” that contradicts CFP.
 * Charge, hydrophobicity, and length are context-only (not in overall).
 */
export function analyzeFireRetardancy(
  seq: AA[],
  opts: AnalyzeOptions = {},
): FireAnalysis {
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

  const elemental = elementalComposition(seq);
  const aromaticFraction = aromatic / n;
  const nitrogenFraction = nitrogen / n;
  const meanHydrophobicity = hydro / n;
  const charMean = char / n;

  const cfpRaw = charFormingRaw(seq, elemental);
  const gpdRaw = gasDilutionRaw(elemental);
  const acid = acidCatalystRaw(seq, opts.ptmPhosphoSites ?? []);

  const charScore = normalizeCharScore(cfpRaw);
  const gasScore = normalizeGasScore(gpdRaw);
  const acidScore = normalizeAcidScore(acid.raw);

  // Monotonic with aromatic density — aligned with CFP (no opposing window)
  const aromaticScore = Math.round(clamp01(aromaticFraction / 0.32) * 100);
  // Monotonic with N-rich motif density — consistent with gas-phase N story
  const nitrogenScore = Math.round(clamp01(nitrogenFraction / 0.4) * 100);

  // Context-only (not in overall FR chemistry score)
  const chargeBalance = clamp01(1 - Math.abs(netCharge / n) / 0.45);
  const chargeDensity = clamp01(chargeAbs / n / 0.55);
  const chargeScore = Math.round((0.55 * chargeBalance + 0.45 * chargeDensity) * 100);
  const hydroScore = Math.round(
    clamp01(1 - Math.abs(meanHydrophobicity - 0.2) / 3.2) * 100,
  );
  const cysFrac = cys / n;
  const stFrac = serThr / n;
  const proFrac = pro / n;
  const crosslinkScore = Math.round(
    (clamp01(cysFrac / 0.08) * 0.45 +
      clamp01(stFrac / 0.18) * 0.35 +
      clamp01(proFrac / 0.1) * 0.2) *
      100,
  );

  let lengthScore = 40;
  if (n >= 12 && n <= 200) {
    lengthScore = 100 - Math.abs(n - 40) * 0.9;
    lengthScore = Math.max(55, Math.min(100, lengthScore));
  } else if (n > 200) {
    lengthScore = Math.max(45, 90 - (n - 200) * 0.15);
  }
  lengthScore = Math.round(lengthScore);

  const intumescent: IntumescentSubscores = {
    charForming: {
      raw: cfpRaw,
      score: charScore,
      detail: `CFP raw ${cfpRaw.toFixed(3)}; aromatic ${(aromaticFraction * 100).toFixed(1)}%, char index ${(charMean * 100).toFixed(0)}, Cys ${cys}, aromatic mass ${elemental.aromaticMassPercent.toFixed(1)}%.`,
    },
    gasDilution: {
      raw: gpdRaw,
      score: gasScore,
      detail: `N mass ${elemental.massPercent.N.toFixed(2)}% · molar N/C ${elemental.molarNC.toFixed(3)} · S/C ${elemental.molarSC.toFixed(4)}.`,
    },
    acidCatalyst: {
      raw: acid.raw,
      score: acidScore,
      detail: `Acidic ${(acid.acidicFraction * 100).toFixed(1)}%; poly-S/T runs ${acid.polySTRuns}; CK2 motifs ${acid.ck2Sites}; PTM-P ${acid.ptmPhosphorylationAssumed ? "marked" : "not assumed"}.`,
      ck2Sites: acid.ck2Sites,
      polySTRuns: acid.polySTRuns,
      acidicFraction: acid.acidicFraction,
      ptmPhosphorylationAssumed: acid.ptmPhosphorylationAssumed,
    },
  };

  /**
   * Chemistry weights (sum = 1). Context factors have weight 0.
   * Intumescent triad dominates; aromatic/nitrogen aligned with char/gas.
   */
  const chemistryFactors: Factor[] = [
    {
      key: "char",
      label: "Char-forming potential",
      score: charScore,
      weight: 0.28,
      group: "chemistry",
      raw: cfpRaw,
      rawUnit: "CFP index 0–1",
      detail: intumescent.charForming.detail,
    },
    {
      key: "gasDilution",
      label: "Gas-phase dilution (N)",
      score: gasScore,
      weight: 0.22,
      group: "chemistry",
      raw: elemental.massPercent.N,
      rawUnit: "N wt%",
      detail: intumescent.gasDilution.detail,
    },
    {
      key: "acidCatalyst",
      label: "Condensed-phase acid / catalyst",
      score: acidScore,
      weight: 0.18,
      group: "chemistry",
      raw: acid.raw,
      rawUnit: "CAC index 0–1",
      detail: intumescent.acidCatalyst.detail,
    },
    {
      key: "aromatic",
      label: "Aromatic / char precursors",
      score: aromaticScore,
      weight: 0.14,
      group: "chemistry",
      raw: aromaticFraction,
      rawUnit: "aromatic-weighted fraction",
      detail: `${(aromaticFraction * 100).toFixed(1)}% aromatic-weighted (F/Y/W/H) — monotonic with CFP (no opposing window).`,
    },
    {
      key: "nitrogen",
      label: "Nitrogen-rich motifs",
      score: nitrogenScore,
      weight: 0.12,
      group: "chemistry",
      raw: nitrogenFraction,
      rawUnit: "N-rich residue fraction",
      detail: `${(nitrogenFraction * 100).toFixed(1)}% N-rich (R/K/H/N/Q/W) — monotonic with gas-N chemistry.`,
    },
    {
      key: "crosslink",
      label: "Crosslink / dehydrate",
      score: crosslinkScore,
      weight: 0.06,
      group: "chemistry",
      detail: `Cys ${cys}, Ser/Thr ${serThr}, Pro ${pro}.`,
    },
  ];

  const contextFactors: Factor[] = [
    {
      key: "charge",
      label: "Charge balance (context)",
      score: chargeScore,
      weight: 0,
      group: "context",
      detail: `Net charge ${netCharge >= 0 ? "+" : ""}${netCharge.toFixed(1)}; density ${(chargeAbs / n).toFixed(2)} / residue. Developability cue — not in FR chemistry overall.`,
    },
    {
      key: "hydrophobic",
      label: "Hydrophobic packing (context)",
      score: hydroScore,
      weight: 0,
      group: "context",
      raw: meanHydrophobicity,
      rawUnit: "mean Kyte–Doolittle",
      detail: `Mean Kyte–Doolittle ${meanHydrophobicity.toFixed(2)}. Context for solubility / packing — not in FR chemistry overall.`,
    },
    {
      key: "length",
      label: "Chain length fitness (context)",
      score: lengthScore,
      weight: 0,
      group: "context",
      detail: `${seq.length} residues. Preferred window ≈ 20–80 aa; capacity 200 aa. Regime cue — not in FR chemistry overall.`,
    },
  ];

  const factors = [...chemistryFactors, ...contextFactors];
  const chemistryScore = Math.round(
    chemistryFactors.reduce((s, f) => s + f.score * f.weight, 0),
  );
  const overall = chemistryScore;

  const interpretation: string[] = [];
  if (overall >= 70) {
    interpretation.push(
      "Pyrolysis / intumescent profile looks relatively strong for exploratory FR peptide design.",
    );
  } else if (overall >= 45) {
    interpretation.push(
      "Mixed profile — some FR-favorable chemistry; redesign may lift weak intumescent sub-scores.",
    );
  } else {
    interpretation.push(
      "Low FR chemistry score. Consider aromatics / N content / acid–dehydration motifs within biophysical gates.",
    );
  }

  const weakest = [...chemistryFactors].sort((a, b) => a.score - b.score).slice(0, 2);
  interpretation.push(
    `Lowest chemistry factors: ${weakest.map((w) => w.label.toLowerCase()).join(" and ")}.`,
  );
  interpretation.push(
    `Elemental mass % — C ${elemental.massPercent.C.toFixed(1)}, H ${elemental.massPercent.H.toFixed(1)}, N ${elemental.massPercent.N.toFixed(1)}, O ${elemental.massPercent.O.toFixed(1)}, S ${elemental.massPercent.S.toFixed(1)}.`,
  );
  interpretation.push(
    "Overall is FR chemistry only; charge / hydrophobicity / length are context (biophysics & regime handle developability).",
  );
  if (!acid.ptmPhosphorylationAssumed && acid.ck2Sites > 0) {
    interpretation.push(
      `${acid.ck2Sites} CK2 S/T-X-X-D/E motif(s) detected — potential phospho sites only; phosphate acid catalysis is not credited unless PTM-marked.`,
    );
  }

  const regime = assessRegime(seq.length, {
    aromaticFraction,
    nitrogenFraction,
  });

  const biophysics = assessBiophysics(seq, {
    override: opts.overrideBiophysics ?? false,
  });
  const uncertainty = opts.skipUncertainty
    ? {
        tier: "Medium" as const,
        reasons: ["UQ skipped (inner loop)."],
        pointEstimate: overall,
        mcMean: overall,
        mcLow: overall,
        mcHigh: overall,
        samples: 0,
        seed: opts.seed ?? 42,
      }
    : estimateUncertainty(seq, overall, regime, {
        seed: opts.seed ?? 42,
        samples: opts.uncertaintySamples,
      });
  const computeMode = resolveComputeMode({ enableTier2: opts.enableTier2 });

  return {
    overall,
    chemistryScore,
    grade: gradeFrom(overall),
    factors,
    chemistryFactors,
    contextFactors,
    composition,
    elemental,
    intumescent,
    netCharge,
    meanHydrophobicity,
    aromaticFraction,
    nitrogenFraction,
    interpretation,
    modelNote:
      "Pyrolysis FR chemistry (elemental mass %, intumescent sub-scores) separated from biophysics/length context — not wet-lab LOI, UL-94, TGA, or cone calorimetry. Tier-1 offline; Tier-2 optional CPU/API. Zero local GPU.",
    modelVersion: MODEL_VERSION,
    regime,
    biophysics,
    uncertainty,
    computeMode,
  };
}
