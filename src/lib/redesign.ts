import { AA_PROPS, type AA } from "./aminoAcids";
import { AA_CODES } from "./aminoAcids";
import { analyzeFireRetardancy, type IntumescentSubscores } from "./fireScore";
import {
  assessBiophysics,
  mutationBlocked,
} from "./biophysics";
import { approxRmsd } from "./pdbGenerator";
import { predictSecondary, ssIdentity, type SS } from "./secondaryStructure";

/**
 * Multi-objective Pareto redesign (CPU NSGA-II style).
 *
 * Objectives (all maximized after sign flip where needed):
 *   (a) FR chemistry score
 *   (b) developability / foldability proxy
 *   (c) minimal edits → maximize (1 − edits/n)
 *
 * Hard constraints: solubility/aggregation gate; max Cys additions.
 * Returns non-dominated set labeled conservative / balanced / aggressive FR
 * with **genuinely distinct** sequences when the frontier allows.
 */

export type SubScoreDelta = {
  charForming: number;
  gasDilution: number;
  acidCatalyst: number;
};

export type MutationContext = {
  index: number;
  from: AA;
  to: AA;
  ss: SS;
  burialHint: "likely-buried" | "likely-exposed" | "unclear";
};

export type RedesignWarning = {
  code: "free-cys" | "kr-loss-hydrophobic" | "kr-loss-aromatic";
  message: string;
};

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
  mutationContexts: MutationContext[];
  rationale: string;
  profile?: "conservative" | "balanced" | "aggressive";
  developability: number;
  editFraction: number;
  tradeoff: string;
  biophysicsPass: boolean;
  subScoreDelta: SubScoreDelta;
  intumescent: IntumescentSubscores;
  warnings: RedesignWarning[];
};

export type ParetoResult = {
  frontier: Suggestion[];
  picks: {
    conservative?: Suggestion;
    balanced?: Suggestion;
    aggressive?: Suggestion;
  };
  populationSize: number;
  generations: number;
  seed: number;
};

const BOOSTERS: AA[] = ["W", "Y", "F", "R", "H", "K", "N", "Q", "C", "S", "T", "P"];
const HYDROPHOBIC = new Set<AA>(["A", "V", "I", "L", "M", "F", "W", "Y", "P"]);
const AROMATIC = new Set<AA>(["F", "Y", "W", "H"]);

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

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

type Individual = {
  seq: AA[];
  fr: number;
  dev: number;
  edits: number;
  rank: number;
  crowding: number;
};

function dominates(a: Individual, b: Individual): boolean {
  const betterOrEqual =
    a.fr >= b.fr && a.dev >= b.dev && a.edits <= b.edits;
  const strictlyBetter =
    a.fr > b.fr || a.dev > b.dev || a.edits < b.edits;
  return betterOrEqual && strictlyBetter;
}

function fastNonDominatedSort(pop: Individual[]): Individual[][] {
  const S: number[][] = pop.map(() => []);
  const n = pop.map(() => 0);
  const fronts: number[][] = [[]];

  for (let p = 0; p < pop.length; p++) {
    for (let q = 0; q < pop.length; q++) {
      if (p === q) continue;
      if (dominates(pop[p], pop[q])) S[p].push(q);
      else if (dominates(pop[q], pop[p])) n[p] += 1;
    }
    if (n[p] === 0) {
      pop[p].rank = 0;
      fronts[0].push(p);
    }
  }

  let i = 0;
  while (fronts[i].length) {
    const next: number[] = [];
    for (const p of fronts[i]) {
      for (const q of S[p]) {
        n[q] -= 1;
        if (n[q] === 0) {
          pop[q].rank = i + 1;
          next.push(q);
        }
      }
    }
    i += 1;
    fronts.push(next);
  }
  fronts.pop();
  return fronts.map((idxs) => idxs.map((j) => pop[j]));
}

function crowdingDistance(front: Individual[]) {
  const m = front.length;
  for (const ind of front) ind.crowding = 0;
  if (m === 0) return;
  const objectives: (keyof Pick<Individual, "fr" | "dev" | "edits">)[] = [
    "fr",
    "dev",
    "edits",
  ];
  for (const obj of objectives) {
    front.sort((a, b) => a[obj] - b[obj]);
    front[0].crowding = Infinity;
    front[m - 1].crowding = Infinity;
    const lo = front[0][obj];
    const hi = front[m - 1][obj];
    const span = hi - lo || 1;
    for (let i = 1; i < m - 1; i++) {
      front[i].crowding += (front[i + 1][obj] - front[i - 1][obj]) / span;
    }
  }
}

function countEdits(a: AA[], b: AA[]): number {
  let e = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) e += 1;
  return e;
}

function evaluate(
  base: AA[],
  seq: AA[],
  baseCys: number,
  maxCysAdditions: number,
  override: boolean,
): Individual | null {
  const bp = assessBiophysics(seq, {
    override,
    maxCysAdditions,
    baseCys,
  });
  if (!bp.pass) return null;
  const analysis = analyzeFireRetardancy(seq, {
    overrideBiophysics: override,
    seed: 7,
    skipUncertainty: true,
  });
  return {
    seq,
    fr: analysis.overall,
    dev: bp.developability,
    edits: countEdits(base, seq),
    rank: 0,
    crowding: 0,
  };
}

function mutateSeq(
  base: AA[],
  parent: AA[],
  ss: SS[],
  rnd: () => number,
  override: boolean,
): AA[] {
  const next = [...parent];
  const nMut = 1 + Math.floor(rnd() * Math.min(4, Math.max(1, Math.floor(base.length * 0.08))));
  for (let m = 0; m < nMut; m++) {
    const i = Math.floor(rnd() * next.length);
    const to = BOOSTERS[Math.floor(rnd() * BOOSTERS.length)];
    if (!override) {
      const gate = mutationBlocked(next, i, to, ss);
      if (gate.blocked) continue;
    }
    next[i] = to;
  }
  if (rnd() < 0.25) {
    const i = Math.floor(rnd() * next.length);
    next[i] = base[i];
  }
  return next;
}

function burialHint(seq: AA[], i: number, ss: SS[]): MutationContext["burialHint"] {
  const hydro = AA_PROPS[seq[i]].hydrophobicity;
  if (ss[i] === "H" || ss[i] === "E") {
    if (hydro > 1.2) return "likely-buried";
    if (hydro < -1.5) return "likely-exposed";
  }
  let neigh = 0;
  let n = 0;
  for (let j = Math.max(0, i - 2); j <= Math.min(seq.length - 1, i + 2); j++) {
    if (j === i) continue;
    neigh += AA_PROPS[seq[j]].hydrophobicity;
    n += 1;
  }
  const mean = n ? neigh / n : 0;
  if (mean > 1.5 && hydro > 0.5) return "likely-buried";
  if (mean < -1 || hydro < -2) return "likely-exposed";
  return "unclear";
}

function collectWarnings(base: AA[], mut: AA[]): RedesignWarning[] {
  const warnings: RedesignWarning[] = [];
  const cys = mut.filter((a) => a === "C").length;
  if (cys % 2 === 1) {
    warnings.push({
      code: "free-cys",
      message: `Odd Cys count (${cys}) — free thiol risk (oxidation / non-specific crosslinking).`,
    });
  }

  for (let i = 0; i < base.length; i++) {
    if (base[i] === mut[i]) continue;
    if (base[i] !== "K" && base[i] !== "R") continue;
    // Lost K/R in hydrophobic or aromatic neighborhood
    let hydroN = 0;
    let aromN = 0;
    let n = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(base.length - 1, i + 2); j++) {
      if (j === i) continue;
      n += 1;
      if (HYDROPHOBIC.has(mut[j])) hydroN += 1;
      if (AROMATIC.has(mut[j])) aromN += 1;
    }
    if (n && hydroN / n >= 0.5) {
      warnings.push({
        code: "kr-loss-hydrophobic",
        message: `${base[i]}${i + 1}${mut[i]} removes charged K/R in a hydrophobic window — solubility / aggregation risk.`,
      });
    }
    if (n && aromN / n >= 0.4) {
      warnings.push({
        code: "kr-loss-aromatic",
        message: `${base[i]}${i + 1}${mut[i]} removes K/R near aromatics — may alter packing / cation–π context.`,
      });
    }
  }

  // Dedup by code+message
  const seen = new Set<string>();
  return warnings.filter((w) => {
    const k = `${w.code}:${w.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function toSuggestion(
  base: AA[],
  ind: Individual,
  id: string,
  profile?: Suggestion["profile"],
): Suggestion {
  const baseSS = predictSecondary(base);
  const nextSS = predictSecondary(ind.seq);
  const identity = ssIdentity(baseSS, nextSS);
  const rmsd = approxRmsd(base, baseSS, ind.seq, nextSS);
  const compDist = compositionDistance(base, ind.seq);
  const mutations: Suggestion["mutations"] = [];
  const mutationContexts: MutationContext[] = [];
  for (let i = 0; i < base.length; i++) {
    if (base[i] !== ind.seq[i]) {
      mutations.push({ index: i, from: base[i], to: ind.seq[i] });
      mutationContexts.push({
        index: i,
        from: base[i],
        to: ind.seq[i],
        ss: nextSS[i] ?? "C",
        burialHint: burialHint(ind.seq, i, nextSS),
      });
    }
  }
  const editFraction = ind.edits / (base.length || 1);
  const baseAnalysis = analyzeFireRetardancy(base, { skipUncertainty: true });
  const mutAnalysis = analyzeFireRetardancy(ind.seq, { skipUncertainty: true });
  const delta = mutAnalysis.overall - baseAnalysis.overall;
  const subScoreDelta: SubScoreDelta = {
    charForming:
      mutAnalysis.intumescent.charForming.score -
      baseAnalysis.intumescent.charForming.score,
    gasDilution:
      mutAnalysis.intumescent.gasDilution.score -
      baseAnalysis.intumescent.gasDilution.score,
    acidCatalyst:
      mutAnalysis.intumescent.acidCatalyst.score -
      baseAnalysis.intumescent.acidCatalyst.score,
  };
  const tradeoff =
    profile === "conservative"
      ? `Few edits (${ind.edits}) preserving developability ${ind.dev}/100; modest FR gain.`
      : profile === "aggressive"
        ? `Higher FR (${ind.fr}) with ${ind.edits} edits; developability ${ind.dev}/100 — check wet-lab risk.`
        : `Balanced: FR ${ind.fr}, developability ${ind.dev}, ${ind.edits} edit(s).`;

  return {
    id,
    sequence: ind.seq.join(""),
    residues: ind.seq,
    score: mutAnalysis.overall,
    deltaScore: delta,
    ssIdentity: identity,
    approxRmsd: rmsd,
    compositionDistance: compDist,
    mutations,
    mutationContexts,
    rationale:
      profile === "aggressive"
        ? "Pareto aggressive FR — maximize char/N chemistry under hard biophysics gates."
        : profile === "conservative"
          ? "Pareto conservative — minimize edits while improving FR."
          : "Pareto balanced — trade FR chemistry vs developability vs edit budget.",
    profile,
    developability: ind.dev,
    editFraction,
    tradeoff,
    biophysicsPass: true,
    subScoreDelta,
    intumescent: mutAnalysis.intumescent,
    warnings: collectWarnings(base, ind.seq),
  };
}

/**
 * Pick three genuinely distinct archetypes from the non-dominated set.
 * Prefers unique sequences; falls back with diversity pressure on edits/FR.
 */
function curateDistinctPicks(
  base: AA[],
  nd: Individual[],
): ParetoResult["picks"] {
  if (!nd.length) return {};

  const byEdits = [...nd].sort((a, b) => a.edits - b.edits || b.fr - a.fr);
  const byFr = [...nd].sort((a, b) => b.fr - a.fr || a.edits - b.edits);
  const byBal = [...nd].sort((a, b) => {
    const sa = a.fr + a.dev - a.edits * 3;
    const sb = b.fr + b.dev - b.edits * 3;
    return sb - sa;
  });

  const used = new Set<string>();
  const take = (
    ranked: Individual[],
    prefer: (ind: Individual) => boolean,
  ): Individual | undefined => {
    for (const ind of ranked) {
      const key = ind.seq.join("");
      if (used.has(key)) continue;
      if (!prefer(ind) && ranked.length > 1) continue;
      used.add(key);
      return ind;
    }
    // Relax prefer filter
    for (const ind of ranked) {
      const key = ind.seq.join("");
      if (used.has(key)) continue;
      used.add(key);
      return ind;
    }
    return undefined;
  };

  const cons = take(byEdits, (ind) => ind.edits <= Math.max(1, Math.ceil(base.length * 0.08)));
  const agg = take(byFr, (ind) => {
    if (!cons) return true;
    return ind.fr > cons.fr || ind.edits > cons.edits;
  });
  const bal = take(byBal, (ind) => {
    if (!cons && !agg) return true;
    // Prefer mid edit / mid FR band
    const frs = nd.map((x) => x.fr);
    const mid = (Math.min(...frs) + Math.max(...frs)) / 2;
    return Math.abs(ind.fr - mid) <= Math.max(4, (Math.max(...frs) - Math.min(...frs)) * 0.35);
  });

  const picks: ParetoResult["picks"] = {};
  if (cons) picks.conservative = toSuggestion(base, cons, "pf-cons", "conservative");
  if (bal) picks.balanced = toSuggestion(base, bal, "pf-bal", "balanced");
  if (agg) picks.aggressive = toSuggestion(base, agg, "pf-agg", "aggressive");
  return picks;
}

export function suggestRedesignsPareto(
  seq: AA[],
  opts: {
    limit?: number;
    seed?: number;
    generations?: number;
    popSize?: number;
    maxCysAdditions?: number;
    overrideBiophysics?: boolean;
  } = {},
): ParetoResult {
  const limit = opts.limit ?? 6;
  const seed = opts.seed ?? 42;
  const generations = opts.generations ?? 12;
  const popSize = opts.popSize ?? 24;
  const maxCysAdditions = opts.maxCysAdditions ?? 2;
  const override = opts.overrideBiophysics ?? false;
  const rnd = mulberry32(seed);

  if (seq.length < 5) {
    return { frontier: [], picks: {}, populationSize: 0, generations: 0, seed };
  }

  const baseCys = seq.filter((a) => a === "C").length;
  const baseSS = predictSecondary(seq);
  const baseInd = evaluate(seq, seq, baseCys, maxCysAdditions, true);
  let population: Individual[] = [];
  if (baseInd) population.push(baseInd);

  const weak = seq
    .map((_, i) => i)
    .sort((a, b) => {
      const score = (i: number) => {
        let s = 0;
        if ("FYWH".includes(seq[i])) s += 3;
        if ("RKHNQ".includes(seq[i])) s += 2;
        if (baseSS[i] === "C") s -= 0.5;
        return s;
      };
      return score(a) - score(b);
    });

  for (let t = 0; t < popSize * 2 && population.length < popSize; t++) {
    const next = [...seq];
    const nMut = 1 + (t % 4);
    for (let m = 0; m < nMut; m++) {
      const pos = weak[m % weak.length];
      const to = BOOSTERS[(t + m) % BOOSTERS.length];
      if (!override) {
        const gate = mutationBlocked(seq, pos, to, baseSS);
        if (gate.blocked) continue;
      }
      next[pos] = to;
    }
    const ind = evaluate(seq, next, baseCys, maxCysAdditions, override);
    if (ind && ind.edits > 0) population.push(ind);
  }

  while (population.length < popSize) {
    const mutant = mutateSeq(seq, seq, baseSS, rnd, override);
    const ind = evaluate(seq, mutant, baseCys, maxCysAdditions, override);
    if (ind && ind.edits > 0) population.push(ind);
    else break;
  }

  for (let gen = 0; gen < generations; gen++) {
    const offspring: Individual[] = [];
    for (let k = 0; k < popSize; k++) {
      const parent = population[Math.floor(rnd() * population.length)] ?? baseInd;
      if (!parent) break;
      const childSeq = mutateSeq(seq, parent.seq, baseSS, rnd, override);
      const child = evaluate(seq, childSeq, baseCys, maxCysAdditions, override);
      if (child && child.edits > 0) offspring.push(child);
    }
    const combined = [...population, ...offspring];
    const bySeq = new Map<string, Individual>();
    for (const ind of combined) {
      const key = ind.seq.join("");
      const prev = bySeq.get(key);
      if (!prev || dominates(ind, prev)) bySeq.set(key, ind);
    }
    const uniq = [...bySeq.values()];
    const fronts = fastNonDominatedSort(uniq);
    const nextPop: Individual[] = [];
    for (const front of fronts) {
      crowdingDistance(front);
      front.sort((a, b) => b.crowding - a.crowding);
      for (const ind of front) {
        if (nextPop.length >= popSize) break;
        nextPop.push(ind);
      }
      if (nextPop.length >= popSize) break;
    }
    population = nextPop;
  }

  const fronts = fastNonDominatedSort(population);
  const nd = (fronts[0] ?? []).filter((ind) => ind.edits > 0);
  crowdingDistance(nd);

  const frontier = nd
    .sort((a, b) => b.fr - a.fr || a.edits - b.edits)
    .slice(0, limit)
    .map((ind, i) => toSuggestion(seq, ind, `pf-${i}`));

  const picks = curateDistinctPicks(seq, nd);

  const merged = new Map<string, Suggestion>();
  for (const s of Object.values(picks)) {
    if (s) merged.set(s.sequence, s);
  }
  for (const s of frontier) {
    if (!merged.has(s.sequence)) merged.set(s.sequence, s);
  }

  return {
    frontier: [...merged.values()].slice(0, Math.max(limit, 3)),
    picks,
    populationSize: popSize,
    generations,
    seed,
  };
}

export function suggestRedesigns(seq: AA[], limit = 4): Suggestion[] {
  const result = suggestRedesignsPareto(seq, { limit });
  const ordered: Suggestion[] = [];
  if (result.picks.conservative) ordered.push(result.picks.conservative);
  if (result.picks.balanced) ordered.push(result.picks.balanced);
  if (result.picks.aggressive) ordered.push(result.picks.aggressive);
  for (const s of result.frontier) {
    if (!ordered.some((o) => o.sequence === s.sequence)) ordered.push(s);
  }
  return ordered.slice(0, limit);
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
