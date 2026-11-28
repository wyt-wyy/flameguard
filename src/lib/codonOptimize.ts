import type { AA } from "./aminoAcids";

/**
 * Codon optimization for wet-lab export (E. coli / Pichia pastoris).
 * Filters rare codons, extreme GC windows, and common restriction sites.
 * Deterministic given host + seed.
 */

export type CodonHost = "ecoli" | "pichia";

/** Preferred codon tables (high-usage, approximate). */
const ECOLI: Record<AA, string[]> = {
  A: ["GCG", "GCC"],
  C: ["TGC"],
  D: ["GAT", "GAC"],
  E: ["GAA", "GAG"],
  F: ["TTT", "TTC"],
  G: ["GGC", "GGT"],
  H: ["CAT", "CAC"],
  I: ["ATT", "ATC"],
  K: ["AAA", "AAG"],
  L: ["CTG", "TTA"],
  M: ["ATG"],
  N: ["AAC", "AAT"],
  P: ["CCG", "CCA"],
  Q: ["CAG", "CAA"],
  R: ["CGT", "CGC"],
  S: ["AGC", "TCT"],
  T: ["ACC", "ACG"],
  V: ["GTG", "GTT"],
  W: ["TGG"],
  Y: ["TAT", "TAC"],
};

const PICHIA: Record<AA, string[]> = {
  A: ["GCT", "GCC"],
  C: ["TGT"],
  D: ["GAT", "GAC"],
  E: ["GAA", "GAG"],
  F: ["TTT", "TTC"],
  G: ["GGT", "GGA"],
  H: ["CAT", "CAC"],
  I: ["ATT", "ATC"],
  K: ["AAG", "AAA"],
  L: ["TTG", "CTT"],
  M: ["ATG"],
  N: ["AAC", "AAT"],
  P: ["CCA", "CCT"],
  Q: ["CAA", "CAG"],
  R: ["AGA", "CGT"],
  S: ["TCT", "TCC"],
  T: ["ACT", "ACC"],
  V: ["GTT", "GTC"],
  W: ["TGG"],
  Y: ["TAC", "TAT"],
};

const RESTRICTION_SITES = [
  "GAATTC", // EcoRI
  "GGATCC", // BamHI
  "AAGCTT", // HindIII
  "CTCGAG", // XhoI
  "GTCGAC", // SalI
  "CCATGG", // NcoI
  "CATATG", // NdeI
  "GCGGCCGC", // NotI
];

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function gcFraction(dna: string): number {
  if (!dna.length) return 0;
  const gc = (dna.match(/[GC]/g) ?? []).length;
  return gc / dna.length;
}

function hasRestrictedSite(dna: string): string | null {
  for (const site of RESTRICTION_SITES) {
    if (dna.includes(site)) return site;
  }
  return null;
}

export type CodonOptimizeResult = {
  host: CodonHost;
  dna: string;
  gcOverall: number;
  warnings: string[];
  avoidedSites: string[];
  seed: number;
};

/**
 * Codon-optimize AA sequence for E. coli or Pichia.
 * Retries codon choices to avoid restriction sites and extreme local GC.
 */
export function codonOptimize(
  seq: AA[],
  host: CodonHost = "ecoli",
  opts: { seed?: number } = {},
): CodonOptimizeResult {
  const seed = opts.seed ?? 42;
  const table = host === "pichia" ? PICHIA : ECOLI;
  const warnings: string[] = [];
  const avoidedSites: string[] = [];
  const rnd = mulberry32(seed);

  const pickCodons = (): string => {
    const parts: string[] = [];
    for (let i = 0; i < seq.length; i++) {
      const choices = table[seq[i]];
      // Prefer first (highest usage); occasional second for diversity / GC
      const idx = rnd() < 0.72 ? 0 : Math.min(choices.length - 1, 1);
      parts.push(choices[idx]);
    }
    return parts.join("");
  };

  let best = pickCodons();
  let bestScore = -Infinity;

  for (let attempt = 0; attempt < 48; attempt++) {
    const dna = attempt === 0 ? best : pickCodons();
    let score = 0;
    const site = hasRestrictedSite(dna);
    if (site) {
      score -= 50;
    } else {
      score += 20;
    }
    const gc = gcFraction(dna);
    // Prefer GC 40–60%
    score -= Math.abs(gc - 0.5) * 40;
    // Local window GC extremes
    for (let i = 0; i + 30 <= dna.length; i += 15) {
      const w = gcFraction(dna.slice(i, i + 30));
      if (w < 0.25 || w > 0.75) score -= 8;
    }
    if (score > bestScore) {
      bestScore = score;
      best = dna;
    }
  }

  const site = hasRestrictedSite(best);
  if (site) {
    warnings.push(`Could not fully clear restriction site ${site}; review manually.`);
  } else {
    for (const s of RESTRICTION_SITES) avoidedSites.push(s);
  }

  const gcOverall = gcFraction(best);
  if (gcOverall < 0.35 || gcOverall > 0.65) {
    warnings.push(
      `Overall GC ${(gcOverall * 100).toFixed(1)}% outside 35–65% comfort band.`,
    );
  }

  return {
    host,
    dna: best,
    gcOverall,
    warnings,
    avoidedSites,
    seed,
  };
}

export function dnaToFasta(dna: string, header: string): string {
  const lines = [`>${header}`];
  for (let i = 0; i < dna.length; i += 60) lines.push(dna.slice(i, i + 60));
  return lines.join("\n") + "\n";
}
