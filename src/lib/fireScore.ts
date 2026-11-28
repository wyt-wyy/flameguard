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
 * Factor keys for the pyrolysis / intumescent FR model (v2).
 *
 * Physical basis (not magic numbers):
 * - Char-forming: aromatic / heteroaromatic residue density + crosslinking
 *   correlates with TGA residual char in bio-macromolecules
 *   (Alongi et al., Polym Degrad Stab; protein char reviews).
 * - Gas-phase dilution: elemental N mass fraction → inert N-containing volatiles
 *   (intumescent N-synergist literature; melamine-class analogs).
 * - Condensed-phase acid/catalyst: native Brønsted acids (D/E), poly-S/T
 *   dehydration, CK2 S/T-X-X-D/E motifs as *potential* phospho-acid sites
 *   (PTM phosphorylation is NOT assumed unless marked).
 */
export type FactorKey =
  | "char"
  | "gasDilution"
  | "acidCatalyst"
  | "aromatic"
  | "nitrogen"
  | "charge"
  | "hydrophobic"
  | "crosslink"
  | "length";

export type Factor = {
  key: FactorKey;
  label: string;
  /** Normalized sub-score 0–100. */
  score: number;
  weight: number;
  detail: string;
  /** Raw physical metric before normalization (when applicable). */
  raw?: number;
  rawUnit?: string;
};

export type IntumescentSubscores = {
  /** Char-Forming Potential — condensed-phase barrier proxy. */
  charForming: { raw: number; score: number; detail: string };
  /** Gas-Phase Dilution — N mass fraction driven. */
  gasDilution: { raw: number; score: number; detail: string };
  /** Condensed-Phase Acid/Catalyst — native acids + poly-S/T + CK2 motifs. */
  acidCatalyst: {
    raw: number;
    score: number;
    detail: string;
    ck2Sites: number;
    polySTRuns: number;
    acidicFraction: number;
    /** True only if caller marked PTM phosphosites; native sequence never assumes P. */
    ptmPhosphorylationAssumed: boolean;
  };
};

export type FireAnalysis = {
  overall: number;
  grade: string;
  factors: Factor[];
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
  /** Optional seed for Monte Carlo UQ (default 42). */
  seed?: number;
  /** Marked PTM phosphosite indices (0-based). Native seq never assumes phosphorylation. */
  ptmPhosphoSites?: number[];
  /** Allow Tier-2 optional extensions when available (still CPU / API only). */
  enableTier2?: boolean;
  /** Override biophysics hard blocks (still reported). */
  overrideBiophysics?: boolean;
  /** Skip Monte Carlo UQ (use point estimate only) — for inner redesign loops. */
  skipUncertainty?: boolean;
  /** MC sample count when UQ enabled (default 48). */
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

  // Legacy / supporting chemistry windows (transparent; lower weight than intumescent core)
  const aromaticScore = clamp01(1 - Math.abs(aromaticFraction - 0.22) / 0.28) * 100;
  const nitrogenScore = clamp01(1 - Math.abs(nitrogenFraction - 0.28) / 0.32) * 100;
  const chargeBalance = clamp01(1 - Math.abs(netCharge / n) / 0.45);
  const chargeDensity = clamp01(chargeAbs / n / 0.55);
  const chargeScore = (0.55 * chargeBalance + 0.45 * chargeDensity) * 100;
  const hydroScore = clamp01(1 - Math.abs(meanHydrophobicity - 0.2) / 3.2) * 100;
  const cysFrac = cys / n;
  const stFrac = serThr / n;
  const proFrac = pro / n;
  const crosslinkScore =
    (clamp01(cysFrac / 0.08) * 0.45 +
      clamp01(stFrac / 0.18) * 0.35 +
      clamp01(proFrac / 0.1) * 0.2) *
    100;

  let lengthScore = 40;
  if (n >= 12 && n <= 200) {
    lengthScore = 100 - Math.abs(n - 40) * 0.9;
    lengthScore = Math.max(55, Math.min(100, lengthScore));
  } else if (n > 200) {
    lengthScore = Math.max(45, 90 - (n - 200) * 0.15);
  }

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
   * Weights (sum = 1): intumescent triad dominates (0.55); supporting chemistry
   * retained for continuity with v1 UX. See MODEL_CARD.md for derivation.
   */
  const factors: Factor[] = [
    {
      key: "char",
      label: "Char-forming potential",
      score: charScore,
      weight: 0.22,
      raw: cfpRaw,
      rawUnit: "CFP index 0–1",
      detail: intumescent.charForming.detail,
    },
    {
      key: "gasDilution",
      label: "Gas-phase dilution (N)",
      score: gasScore,
      weight: 0.18,
      raw: elemental.massPercent.N,
      rawUnit: "N wt%",
      detail: intumescent.gasDilution.detail,
    },
    {
      key: "acidCatalyst",
      label: "Condensed-phase acid / catalyst",
      score: acidScore,
      weight: 0.15,
      raw: acid.raw,
      rawUnit: "CAC index 0–1",
      detail: intumescent.acidCatalyst.detail,
    },
    {
      key: "aromatic",
      label: "Aromatic / char precursors",
      score: Math.round(aromaticScore),
      weight: 0.12,
      raw: aromaticFraction,
      rawUnit: "aromatic-weighted fraction",
      detail: `${(aromaticFraction * 100).toFixed(1)}% aromatic-weighted (F/Y/W/H).`,
    },
    {
      key: "nitrogen",
      label: "Nitrogen-rich motifs",
      score: Math.round(nitrogenScore),
      weight: 0.1,
      raw: nitrogenFraction,
      rawUnit: "N-rich residue fraction",
      detail: `${(nitrogenFraction * 100).toFixed(1)}% N-rich (R/K/H/N/Q/W).`,
    },
    {
      key: "charge",
      label: "Charge balance",
      score: Math.round(chargeScore),
      weight: 0.08,
      detail: `Net charge ${netCharge >= 0 ? "+" : ""}${netCharge.toFixed(1)}; density ${(chargeAbs / n).toFixed(2)} / residue.`,
    },
    {
      key: "hydrophobic",
      label: "Hydrophobic packing",
      score: Math.round(hydroScore),
      weight: 0.06,
      raw: meanHydrophobicity,
      rawUnit: "mean Kyte–Doolittle",
      detail: `Mean Kyte–Doolittle ${meanHydrophobicity.toFixed(2)}.`,
    },
    {
      key: "crosslink",
      label: "Crosslink / dehydrate",
      score: Math.round(crosslinkScore),
      weight: 0.05,
      detail: `Cys ${cys}, Ser/Thr ${serThr}, Pro ${pro}.`,
    },
    {
      key: "length",
      label: "Chain length fitness",
      score: Math.round(lengthScore),
      weight: 0.04,
      detail: `${seq.length} residues. Preferred window ≈ 20–80 aa; capacity 200 aa.`,
    },
  ];

  const overall = Math.round(
    factors.reduce((s, f) => s + f.score * f.weight, 0),
  );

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

  const weakest = [...factors].sort((a, b) => a.score - b.score).slice(0, 2);
  interpretation.push(
    `Lowest factors: ${weakest.map((w) => w.label.toLowerCase()).join(" and ")}.`,
  );
  interpretation.push(
    `Elemental mass % — C ${elemental.massPercent.C.toFixed(1)}, H ${elemental.massPercent.H.toFixed(1)}, N ${elemental.massPercent.N.toFixed(1)}, O ${elemental.massPercent.O.toFixed(1)}, S ${elemental.massPercent.S.toFixed(1)}.`,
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
    grade: gradeFrom(overall),
    factors,
    composition,
    elemental,
    intumescent,
    netCharge,
    meanHydrophobicity,
    aromaticFraction,
    nitrogenFraction,
    interpretation,
    modelNote:
      "Pyrolysis / polymer-chemistry FR model (elemental mass %, intumescent sub-scores) — not wet-lab LOI, UL-94, or cone calorimetry. Tier-1 biophysics always on; Tier-2 optional CPU/API only.",
    modelVersion: MODEL_VERSION,
    regime,
    biophysics,
    uncertainty,
    computeMode,
  };
}
