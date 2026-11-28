import { AA_PROPS, type AA } from "./aminoAcids";

/** Approximate elemental counts per residue (standard residue formula, dehydrated). */
const ELEMENTAL: Record<
  AA,
  { C: number; H: number; N: number; O: number; S: number }
> = {
  A: { C: 3, H: 5, N: 1, O: 1, S: 0 },
  C: { C: 3, H: 5, N: 1, O: 1, S: 1 },
  D: { C: 4, H: 5, N: 1, O: 3, S: 0 },
  E: { C: 5, H: 7, N: 1, O: 3, S: 0 },
  F: { C: 9, H: 9, N: 1, O: 1, S: 0 },
  G: { C: 2, H: 3, N: 1, O: 1, S: 0 },
  H: { C: 6, H: 7, N: 3, O: 1, S: 0 },
  I: { C: 6, H: 11, N: 1, O: 1, S: 0 },
  K: { C: 6, H: 12, N: 2, O: 1, S: 0 },
  L: { C: 6, H: 11, N: 1, O: 1, S: 0 },
  M: { C: 5, H: 9, N: 1, O: 1, S: 1 },
  N: { C: 4, H: 6, N: 2, O: 2, S: 0 },
  P: { C: 5, H: 7, N: 1, O: 1, S: 0 },
  Q: { C: 5, H: 8, N: 2, O: 2, S: 0 },
  R: { C: 6, H: 12, N: 4, O: 1, S: 0 },
  S: { C: 3, H: 5, N: 1, O: 2, S: 0 },
  T: { C: 4, H: 7, N: 1, O: 2, S: 0 },
  V: { C: 5, H: 9, N: 1, O: 1, S: 0 },
  W: { C: 11, H: 10, N: 2, O: 1, S: 0 },
  Y: { C: 9, H: 9, N: 1, O: 2, S: 0 },
};

export type ElementalComposition = {
  counts: { C: number; H: number; N: number; O: number; S: number };
  atomPercent: { C: number; H: number; N: number; O: number; S: number };
  massPercent: { C: number; H: number; N: number; O: number; S: number };
  aromaticMassPercent: number;
  nitrogenRichMassPercent: number;
  totalMass: number;
  formula: string;
};

const ATOM_MASS = { C: 12.011, H: 1.008, N: 14.007, O: 15.999, S: 32.06 };

export function elementalComposition(seq: AA[]): ElementalComposition {
  const counts = { C: 0, H: 0, N: 0, O: 0, S: 0 };
  // Peptide bond water loss: each residue beyond first removes H2O from termini tally;
  // residue formulas above are already residue (dehydrated) form.
  let aromaticMass = 0;
  let nRichMass = 0;
  let totalMass = 0;

  for (const aa of seq) {
    const e = ELEMENTAL[aa];
    counts.C += e.C;
    counts.H += e.H;
    counts.N += e.N;
    counts.O += e.O;
    counts.S += e.S;
    const m = AA_PROPS[aa].mass;
    totalMass += m;
    if (AA_PROPS[aa].aromatic > 0) aromaticMass += m * AA_PROPS[aa].aromatic;
    if (AA_PROPS[aa].nitrogenRich > 0)
      nRichMass += m * AA_PROPS[aa].nitrogenRich;
  }
  // N- and C-termini: +H +OH relative to pure residue units
  if (seq.length > 0) {
    counts.H += 2;
    counts.O += 1;
    totalMass += 18.015; // approx water for termini
  }

  const totalAtoms =
    counts.C + counts.H + counts.N + counts.O + counts.S || 1;

  const atomPercent = {
    C: (counts.C / totalAtoms) * 100,
    H: (counts.H / totalAtoms) * 100,
    N: (counts.N / totalAtoms) * 100,
    O: (counts.O / totalAtoms) * 100,
    S: (counts.S / totalAtoms) * 100,
  };

  const massC = counts.C * ATOM_MASS.C;
  const massH = counts.H * ATOM_MASS.H;
  const massN = counts.N * ATOM_MASS.N;
  const massO = counts.O * ATOM_MASS.O;
  const massS = counts.S * ATOM_MASS.S;
  const massSum = massC + massH + massN + massO + massS || 1;

  const massPercent = {
    C: (massC / massSum) * 100,
    H: (massH / massSum) * 100,
    N: (massN / massSum) * 100,
    O: (massO / massSum) * 100,
    S: (massS / massSum) * 100,
  };

  const parts: string[] = [];
  if (counts.C) parts.push(`C${counts.C}`);
  if (counts.H) parts.push(`H${counts.H}`);
  if (counts.N) parts.push(`N${counts.N}`);
  if (counts.O) parts.push(`O${counts.O}`);
  if (counts.S) parts.push(`S${counts.S}`);

  return {
    counts,
    atomPercent,
    massPercent,
    aromaticMassPercent: totalMass ? (aromaticMass / totalMass) * 100 : 0,
    nitrogenRichMassPercent: totalMass ? (nRichMass / totalMass) * 100 : 0,
    totalMass,
    formula: parts.join(""),
  };
}
