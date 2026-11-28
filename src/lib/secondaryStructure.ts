import type { AA } from "./aminoAcids";

export type SS = "H" | "E" | "C";

/** Simplified Chou–Fasman-style propensity tables. */
const P_H: Record<string, number> = {
  A: 1.42, C: 0.7, D: 1.01, E: 1.51, F: 1.13, G: 0.57, H: 1.0, I: 1.08,
  K: 1.16, L: 1.21, M: 1.45, N: 0.67, P: 0.57, Q: 1.11, R: 0.98, S: 0.77,
  T: 0.83, V: 1.06, W: 1.08, Y: 0.69,
};

const P_E: Record<string, number> = {
  A: 0.83, C: 1.19, D: 0.54, E: 0.37, F: 1.38, G: 0.75, H: 0.87, I: 1.6,
  K: 0.74, L: 1.3, M: 1.05, N: 0.89, P: 0.55, Q: 1.1, R: 0.93, S: 0.75,
  T: 1.19, V: 1.7, W: 1.37, Y: 1.47,
};

export function predictSecondary(seq: AA[]): SS[] {
  const n = seq.length;
  const out: SS[] = new Array(n).fill("C");
  if (n === 0) return out;

  const h = seq.map((a) => P_H[a] ?? 1);
  const e = seq.map((a) => P_E[a] ?? 1);

  // Nucleation windows
  for (let i = 0; i < n; i++) {
    let hSum = 0;
    let eSum = 0;
    let count = 0;
    for (let j = i; j < Math.min(n, i + 6); j++) {
      hSum += h[j];
      eSum += e[j];
      count += 1;
    }
    const hm = hSum / count;
    const em = eSum / count;
    if (hm >= 1.03 && hm >= em) out[i] = "H";
    else if (em >= 1.05 && em > hm) out[i] = "E";
    else out[i] = "C";
  }

  // Smooth short runs
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < n - 1; i++) {
      if (out[i - 1] === out[i + 1] && out[i] !== out[i - 1]) {
        out[i] = out[i - 1];
      }
    }
  }

  // Enforce min helix length 3, strand 3
  let i = 0;
  while (i < n) {
    let j = i;
    while (j < n && out[j] === out[i]) j++;
    if ((out[i] === "H" || out[i] === "E") && j - i < 3) {
      for (let k = i; k < j; k++) out[k] = "C";
    }
    i = j;
  }

  return out;
}

export function ssIdentity(a: SS[], b: SS[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let match = 0;
  for (let i = 0; i < n; i++) if (a[i] === b[i]) match += 1;
  return match / Math.max(a.length, b.length);
}

export function ssSegments(ss: SS[]): { type: SS; start: number; end: number }[] {
  const segs: { type: SS; start: number; end: number }[] = [];
  let i = 0;
  while (i < ss.length) {
    let j = i;
    while (j < ss.length && ss[j] === ss[i]) j++;
    segs.push({ type: ss[i], start: i, end: j - 1 });
    i = j;
  }
  return segs;
}

export function ssLabel(s: SS): string {
  return s === "H" ? "Helix" : s === "E" ? "Strand" : "Coil";
}
