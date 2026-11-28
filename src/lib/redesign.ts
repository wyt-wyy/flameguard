import type { AA } from "./aminoAcids";
import { AA_CODES } from "./aminoAcids";
import { analyzeFireRetardancy } from "./fireScore";
import { approxRmsd } from "./pdbGenerator";
import { predictSecondary, ssIdentity, type SS } from "./secondaryStructure";

export type Suggestion = {
  id: string;
  sequence: string;
  residues: AA[];
  score: number;
  deltaScore: number;
  ssIdentity: number;
  approxRmsd: number;
  compositionDistance: number;
  mutations: { index: number; from: AA; to: AA }[];
  rationale: string;
};

const BOOSTERS: AA[] = ["W", "Y", "F", "R", "H", "K", "N", "Q", "C", "S", "T", "P"];

function compositionDistance(a: AA[], b: AA[]): number {
  const counts = (seq: AA[]) => {
    const c: Record<string, number> = {};
    for (const ch of AA_CODES) c[ch] = 0;
    for (const aa of seq) c[aa] = (c[aa] ?? 0) + 1;
    const n = seq.length || 1;
    for (const k of Object.keys(c)) c[k] /= n;
    return c;
  };
  const ca = counts(a);
  const cb = counts(b);
  let sum = 0;
  for (const ch of AA_CODES) {
    const d = (ca[ch] ?? 0) - (cb[ch] ?? 0);
    sum += d * d;
  }
  return Math.sqrt(sum);
}

function mutate(
  seq: AA[],
  positions: number[],
  targets: AA[],
): AA[] {
  const next = [...seq];
  positions.forEach((p, i) => {
    if (p >= 0 && p < next.length) next[p] = targets[i % targets.length];
  });
  return next;
}

function pickWeakPositions(seq: AA[], ss: SS[], count: number): number[] {
  const scoreAt = (i: number) => {
    const aa = seq[i];
    // Prefer mutating non-aromatic, non-N-rich coils first
    let s = 0;
    if ("FYWH".includes(aa)) s += 3;
    if ("RKHNQ".includes(aa)) s += 2;
    if ("CST".includes(aa)) s += 1;
    if (ss[i] === "C") s -= 0.5;
    return s;
  };
  const idxs = seq.map((_, i) => i).sort((a, b) => scoreAt(a) - scoreAt(b));
  return idxs.slice(0, count);
}

/**
 * Suggest modified sequences that improve FR score under soft structural constraints.
 */
export function suggestRedesigns(seq: AA[], limit = 4): Suggestion[] {
  if (seq.length < 5) return [];
  const baseSS = predictSecondary(seq);
  const baseScore = analyzeFireRetardancy(seq).overall;
  const candidates: Suggestion[] = [];

  const plans: { name: string; mutCount: number; pool: AA[]; rationale: string }[] = [
    {
      name: "aromatic-boost",
      mutCount: Math.min(3, Math.max(1, Math.floor(seq.length * 0.08))),
      pool: ["W", "Y", "F", "H"],
      rationale: "Introduce char-forming aromatics at low-propensity sites.",
    },
    {
      name: "nitrogen-enrich",
      mutCount: Math.min(4, Math.max(1, Math.floor(seq.length * 0.1))),
      pool: ["R", "K", "H", "N", "Q"],
      rationale: "Raise nitrogen-rich content for gas-phase dilution analogs.",
    },
    {
      name: "crosslink-cure",
      mutCount: Math.min(3, Math.max(1, Math.floor(seq.length * 0.06))),
      pool: ["C", "S", "T", "P"],
      rationale: "Add Cys/Ser/Thr/Pro cues for crosslinking and dehydration.",
    },
    {
      name: "balanced-fr",
      mutCount: Math.min(5, Math.max(2, Math.floor(seq.length * 0.12))),
      pool: BOOSTERS,
      rationale: "Multi-factor FR enrichment while limiting composition drift.",
    },
  ];

  let id = 0;

  const consider = (
    next: AA[],
    rationale: string,
  ) => {
    if (next.join("") === seq.join("")) return;
    const nextSS = predictSecondary(next);
    const identity = ssIdentity(baseSS, nextSS);
    const rmsd = approxRmsd(seq, baseSS, next, nextSS);
    const compDist = compositionDistance(seq, next);
    const score = analyzeFireRetardancy(next).overall;

    // Soft constraints (slightly permissive so FR-strong seeds still get options)
    if (identity < 0.65) return;
    if (rmsd > 7.5) return;
    if (compDist > 0.65) return;
    if (score <= baseScore) return;

    const mutations: Suggestion["mutations"] = [];
    for (let i = 0; i < seq.length; i++) {
      if (seq[i] !== next[i]) {
        mutations.push({ index: i, from: seq[i], to: next[i] });
      }
    }
    if (mutations.length === 0) return;

    candidates.push({
      id: `sg-${id++}`,
      sequence: next.join(""),
      residues: next,
      score,
      deltaScore: score - baseScore,
      ssIdentity: identity,
      approxRmsd: rmsd,
      compositionDistance: compDist,
      mutations,
      rationale,
    });
  };

  for (const plan of plans) {
    const positions = pickWeakPositions(seq, baseSS, plan.mutCount);
    for (let t = 0; t < 4; t++) {
      const targets = positions.map(
        (_, i) => plan.pool[(i + t) % plan.pool.length],
      );
      consider(mutate(seq, positions, targets), plan.rationale);
    }
  }

  // Point-scan top booster AAs at weakest sites for extra diversity
  const weak = pickWeakPositions(seq, baseSS, Math.min(6, seq.length));
  for (const pos of weak) {
    for (const aa of ["W", "Y", "R", "H", "C", "S"] as AA[]) {
      if (seq[pos] === aa) continue;
      const next = [...seq];
      next[pos] = aa;
      consider(next, `Point swap at site ${pos + 1} toward FR-favorable chemistry.`);
    }
  }

  // Deduplicate by sequence, keep best
  const bySeq = new Map<string, Suggestion>();
  for (const c of candidates) {
    const prev = bySeq.get(c.sequence);
    if (!prev || c.score > prev.score) bySeq.set(c.sequence, c);
  }

  return [...bySeq.values()]
    .sort((a, b) => {
      // Prefer score gain, then higher SS identity, then lower RMSD
      if (b.deltaScore !== a.deltaScore) return b.deltaScore - a.deltaScore;
      if (b.ssIdentity !== a.ssIdentity) return b.ssIdentity - a.ssIdentity;
      return a.approxRmsd - b.approxRmsd;
    })
    .slice(0, limit);
}

export function sequenceDiff(
  a: string,
  b: string,
): { index: number; from: string; to: string }[] {
  const diffs: { index: number; from: string; to: string }[] = [];
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const from = a[i] ?? "-";
    const to = b[i] ?? "-";
    if (from !== to) diffs.push({ index: i, from, to });
  }
  return diffs;
}
