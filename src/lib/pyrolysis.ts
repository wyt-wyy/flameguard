import { AA_PROPS, type AA } from "./aminoAcids";
import {
  elementalComposition,
  type ElementalComposition,
} from "./composition";

/**
 * Intumescent / pyrolysis raw metrics shared by scoring and UQ.
 * See fireScore.ts and MODEL_CARD.md for physical basis + literature.
 */

export function findCk2Sites(seq: AA[]): number[] {
  const sites: number[] = [];
  for (let i = 0; i < seq.length - 3; i++) {
    const a = seq[i];
    if ((a === "S" || a === "T") && (seq[i + 3] === "D" || seq[i + 3] === "E")) {
      sites.push(i);
    }
  }
  return sites;
}

export function countPolySTRuns(seq: AA[]): { runs: number; maxLen: number } {
  let runs = 0;
  let maxLen = 0;
  let cur = 0;
  for (const aa of seq) {
    if (aa === "S" || aa === "T") {
      cur += 1;
    } else {
      if (cur >= 3) {
        runs += 1;
        maxLen = Math.max(maxLen, cur);
      }
      cur = 0;
    }
  }
  if (cur >= 3) {
    runs += 1;
    maxLen = Math.max(maxLen, cur);
  }
  return { runs, maxLen };
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

/**
 * Char-Forming Potential raw index ∈ [0, 1].
 * Refs: Alongi et al. polymer char reviews; protein TGA char correlates.
 */
export function charFormingRaw(seq: AA[], elemental: ElementalComposition): number {
  const n = seq.length || 1;
  let aromatic = 0;
  let char = 0;
  let cys = 0;
  for (const aa of seq) {
    const p = AA_PROPS[aa];
    aromatic += p.aromatic;
    char += p.charForming;
    if (aa === "C") cys += 1;
  }
  const aromaticFrac = aromatic / n;
  const charMean = char / n;
  const cysFrac = cys / n;
  const aromaticMass = elemental.aromaticMassPercent / 100;

  return clamp01(
    0.35 * aromaticFrac / 0.28 +
      0.35 * charMean / 0.7 +
      0.15 * clamp01(cysFrac / 0.1) +
      0.15 * aromaticMass / 0.35,
  );
}

/** Gas-phase dilution from elemental N mass fraction. */
export function gasDilutionRaw(elemental: ElementalComposition): number {
  return clamp01(elemental.massPercent.N / 20);
}

export function acidCatalystRaw(
  seq: AA[],
  ptmPhosphoSites: number[] = [],
): {
  raw: number;
  ck2Sites: number;
  polySTRuns: number;
  acidicFraction: number;
  ptmPhosphorylationAssumed: boolean;
} {
  const n = seq.length || 1;
  let acidic = 0;
  for (const aa of seq) {
    if (aa === "D" || aa === "E") acidic += 1;
  }
  const acidicFraction = acidic / n;
  const ck2 = findCk2Sites(seq);
  const poly = countPolySTRuns(seq);
  const ptmSet = new Set(ptmPhosphoSites.filter((i) => i >= 0 && i < seq.length));
  const ptmCount = ptmSet.size;
  const ptmAssumed = ptmCount > 0;

  const ck2Cue = clamp01((ck2.length / n) * 8);
  const polyCue = clamp01(poly.runs / 3 + poly.maxLen / 12);
  const acidCue = clamp01(acidicFraction / 0.2);
  const ptmCue = clamp01(ptmCount / Math.max(3, n * 0.05));

  const raw = clamp01(
    0.4 * acidCue + 0.25 * polyCue + 0.15 * ck2Cue + 0.2 * ptmCue,
  );

  return {
    raw,
    ck2Sites: ck2.length,
    polySTRuns: poly.runs,
    acidicFraction,
    ptmPhosphorylationAssumed: ptmAssumed,
  };
}

export function quickFrProxy(seq: AA[]): number {
  const el = elementalComposition(seq);
  const c = charFormingRaw(seq, el);
  const g = gasDilutionRaw(el);
  const a = acidCatalystRaw(seq).raw;
  return Math.round((0.4 * c + 0.33 * g + 0.27 * a) * 100);
}
