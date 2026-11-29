import { AA_PROPS, type AA } from "./aminoAcids";
import type { SS } from "./secondaryStructure";

/**
 * Zero-GPU contact-map-guided spring + excluded-volume Cα relaxation.
 *
 * Distinct sequences get distinct folds via SS blocks, predicted contacts,
 * peptide geometry (Cα–Cα ≈ 3.8 Å), and steric repulsion — not a repetitive
 * linear trace. Offline / CPU only. Not experimental or AlphaFold.
 */

export type Vec3 = [number, number, number];

const CA_CA = 3.8;
const EXCL_MIN = 3.4; // soft excluded volume (Å)
const HELIX_I3 = 5.5; // approximate helix i→i+3 Cα distance
const HELIX_I4 = 6.2;
const STRAND_HB = 4.8; // strand H-bond-like contact target

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeq(seq: AA[]): number {
  let h = 2166136261;
  for (let i = 0; i < seq.length; i++) {
    h ^= seq[i].charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Kyte–Doolittle contact propensity for hydrophobic packing. */
function contactPropensity(a: AA, b: AA): number {
  const ha = AA_PROPS[a].hydrophobicity;
  const hb = AA_PROPS[b].hydrophobicity;
  const arom =
    (AA_PROPS[a].aromatic > 0 ? 0.35 : 0) +
    (AA_PROPS[b].aromatic > 0 ? 0.35 : 0);
  const hydro = Math.max(0, (ha + hb) / 2) / 4.5;
  return Math.min(1, hydro * 0.7 + arom);
}

type Contact = { i: number; j: number; target: number; weight: number };

function buildContacts(seq: AA[], ss: SS[]): Contact[] {
  const n = seq.length;
  const contacts: Contact[] = [];

  // Local peptide geometry
  for (let i = 0; i < n - 1; i++) {
    contacts.push({ i, j: i + 1, target: CA_CA, weight: 8 });
  }
  for (let i = 0; i < n - 2; i++) {
    contacts.push({ i, j: i + 2, target: 6.0, weight: 1.2 });
  }

  // SS block restraints
  for (let i = 0; i < n; i++) {
    if (ss[i] === "H") {
      if (i + 3 < n && ss[i + 3] === "H") {
        contacts.push({ i, j: i + 3, target: HELIX_I3, weight: 2.4 });
      }
      if (i + 4 < n && ss[i + 4] === "H") {
        contacts.push({ i, j: i + 4, target: HELIX_I4, weight: 2.8 });
      }
    }
  }

  // Strand pairs: antiparallel-ish pairing within contiguous E blocks
  let eStart = -1;
  for (let i = 0; i <= n; i++) {
    const isE = i < n && ss[i] === "E";
    if (isE && eStart < 0) eStart = i;
    if (!isE && eStart >= 0) {
      const eEnd = i - 1;
      const len = eEnd - eStart + 1;
      if (len >= 4) {
        for (let k = 0; k < Math.floor(len / 2); k++) {
          const a = eStart + k;
          const b = eEnd - k;
          if (b - a >= 2) {
            contacts.push({ i: a, j: b, target: STRAND_HB, weight: 1.8 });
          }
        }
      }
      eStart = -1;
    }
  }

  // Long-range hydrophobic / aromatic contacts (sequence-dependent)
  for (let i = 0; i < n; i++) {
    for (let j = i + 5; j < n; j++) {
      const p = contactPropensity(seq[i], seq[j]);
      if (p < 0.35) continue;
      // Soft target: compact but sequence-specific
      const sep = j - i;
      const target = 6.5 + Math.min(8, sep * 0.12) * (1.1 - p);
      contacts.push({ i, j, target, weight: 0.35 + p * 1.1 });
    }
  }

  return contacts;
}

function initCoords(n: number, ss: SS[], rnd: () => number): Vec3[] {
  const coords: Vec3[] = [];
  let pos: Vec3 = [0, 0, 0];
  let dir: Vec3 = [1, 0, 0];
  let helixPhase = 0;
  let strandFlip = 1;

  for (let i = 0; i < n; i++) {
    coords.push([...pos]);
    const type = ss[i] ?? "C";
    // Sequence-seeded jitter so different coils don't share identical traces
    const jitter = (rnd() - 0.5) * 0.35;
    if (type === "H") {
      helixPhase += (100 * Math.PI) / 180;
      const next: Vec3 = [
        pos[0] + CA_CA * 0.55,
        pos[1] + Math.cos(helixPhase) * 2.3 * 0.35 + jitter,
        pos[2] + 1.5 + Math.sin(helixPhase) * 2.3 * 0.15,
      ];
      dir = normalize([next[0] - pos[0], next[1] - pos[1], next[2] - pos[2]]);
      pos = next;
    } else if (type === "E") {
      pos = [
        pos[0] + dir[0] * CA_CA * 0.92,
        pos[1] + dir[1] * CA_CA * 0.15 + strandFlip * 1.35 + jitter * 0.5,
        pos[2] + dir[2] * CA_CA * 0.2 + strandFlip * 0.55,
      ];
      dir = normalize(rotY(dir, 0.14 * strandFlip + jitter * 0.05));
      strandFlip *= -1;
    } else {
      const turn = ((i * 37 + rnd() * 20) % 50) / 50 - 0.5;
      dir = normalize(rotY(rotX(dir, turn * 0.7 + jitter * 0.2), turn * 1.0));
      pos = [
        pos[0] + dir[0] * CA_CA,
        pos[1] + dir[1] * CA_CA + jitter * 0.4,
        pos[2] + dir[2] * CA_CA,
      ];
    }
  }
  return coords;
}

function rotY(v: Vec3, ang: number): Vec3 {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

function rotX(v: Vec3, ang: number): Vec3 {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

function normalize(v: Vec3): Vec3 {
  const L = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / L, v[1] / L, v[2] / L];
}

function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Relax Cα coordinates under contact springs + excluded volume.
 * Returns centered coordinates.
 */
export function relaxContactMapFold(
  seq: AA[],
  ss: SS[],
  opts: { steps?: number; seed?: number } = {},
): Vec3[] {
  const n = seq.length;
  if (n === 0) return [];
  const steps = opts.steps ?? Math.min(220, 80 + n * 2);
  const seed = (opts.seed ?? 0) ^ hashSeq(seq);
  const rnd = mulberry32(seed);
  const coords = initCoords(n, ss, rnd);
  const contacts = buildContacts(seq, ss);
  const forces: Vec3[] = Array.from({ length: n }, () => [0, 0, 0]);
  const dt = 0.08;

  for (let step = 0; step < steps; step++) {
    for (let i = 0; i < n; i++) forces[i] = [0, 0, 0];

    for (const c of contacts) {
      const a = coords[c.i];
      const b = coords[c.j];
      const d = dist(a, b) || 1e-6;
      const pull = (c.target - d) * c.weight * 0.15;
      const fx = ((b[0] - a[0]) / d) * pull;
      const fy = ((b[1] - a[1]) / d) * pull;
      const fz = ((b[2] - a[2]) / d) * pull;
      forces[c.i][0] -= fx;
      forces[c.i][1] -= fy;
      forces[c.i][2] -= fz;
      forces[c.j][0] += fx;
      forces[c.j][1] += fy;
      forces[c.j][2] += fz;
    }

    // Excluded volume (soft) — O(n²) acceptable for ≤200 aa
    for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < n; j++) {
        const a = coords[i];
        const b = coords[j];
        const d = dist(a, b) || 1e-6;
        if (d >= EXCL_MIN) continue;
        const push = ((EXCL_MIN - d) / EXCL_MIN) * 2.2;
        const fx = ((b[0] - a[0]) / d) * push;
        const fy = ((b[1] - a[1]) / d) * push;
        const fz = ((b[2] - a[2]) / d) * push;
        forces[i][0] -= fx;
        forces[i][1] -= fy;
        forces[i][2] -= fz;
        forces[j][0] += fx;
        forces[j][1] += fy;
        forces[j][2] += fz;
      }
    }

    const damp = 0.92;
    for (let i = 0; i < n; i++) {
      coords[i][0] += forces[i][0] * dt * damp;
      coords[i][1] += forces[i][1] * dt * damp;
      coords[i][2] += forces[i][2] * dt * damp;
    }
  }

  // Center
  const cx = coords.reduce((s, c) => s + c[0], 0) / n;
  const cy = coords.reduce((s, c) => s + c[1], 0) / n;
  const cz = coords.reduce((s, c) => s + c[2], 0) / n;
  return coords.map(([x, y, z]) => [x - cx, y - cy, z - cz] as Vec3);
}

/** Rough per-residue burial proxy from neighbor density within 8 Å. */
export function neighborDensityBurial(coords: Vec3[], cutoff = 8): number[] {
  const n = coords.length;
  const dens = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let c = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      if (dist(coords[i], coords[j]) < cutoff) c += 1;
    }
    dens[i] = c;
  }
  const max = Math.max(1, ...dens);
  return dens.map((d) => d / max);
}
