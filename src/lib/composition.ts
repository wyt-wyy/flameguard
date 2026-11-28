import { AA_PROPS, type AA } from "./aminoAcids";

/**
 * Exact mid-chain residue elemental formulas (peptide unit after H₂O loss).
 * Free AA − H₂O condensation: each peptide bond removes H₂O; termini restore
 * +H (N-term) + OH (C-term) ≡ +H₂O once for the whole chain.
 *
 * Refs: IUPAC atomic weights (CIAAW); protein elemental analysis practice
 * (e.g. Rouilly & Rigal, 2002 — protein pyrolysis / composition).
 */
export const RESIDUE_ELEMENTAL: Record<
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

/** CIAAW standard atomic weights (dimensionless). */
export const ATOM_MASS = {
  C: 12.011,
  H: 1.00794,
  N: 14.0067,
  O: 15.999,
  S: 32.065,
} as const;

export const H2O_MASS = 2 * ATOM_MASS.H + ATOM_MASS.O;

export type ElementalComposition = {
  counts: { C: number; H: number; N: number; O: number; S: number };
  atomPercent: { C: number; H: number; N: number; O: number; S: number };
  /** Elemental mass percent of the intact peptide (residue units + terminal H₂O). */
  massPercent: { C: number; H: number; N: number; O: number; S: number };
  /** Molar N/C and S/C (atom ratios) — common pyrolysis / EA correlates. */
  molarNC: number;
  molarSC: number;
  aromaticMassPercent: number;
  nitrogenRichMassPercent: number;
  totalMass: number;
  formula: string;
};

/**
 * Exact elemental mass % from AA sequence with peptide-bond water accounting.
 *
 * Method: sum mid-chain residue formulas, then add terminal H₂O (+2 H, +1 O).
 * Equivalent to summing free-AA formulas and subtracting (n−1)×H₂O.
 */
export function elementalComposition(seq: AA[]): ElementalComposition {
  const counts = { C: 0, H: 0, N: 0, O: 0, S: 0 };
  let aromaticMass = 0;
  let nRichMass = 0;
  let residueMassSum = 0;

  for (const aa of seq) {
    const e = RESIDUE_ELEMENTAL[aa];
    counts.C += e.C;
    counts.H += e.H;
    counts.N += e.N;
    counts.O += e.O;
    counts.S += e.S;
    const m = AA_PROPS[aa].mass;
    residueMassSum += m;
    if (AA_PROPS[aa].aromatic > 0) aromaticMass += m * AA_PROPS[aa].aromatic;
    if (AA_PROPS[aa].nitrogenRich > 0)
      nRichMass += m * AA_PROPS[aa].nitrogenRich;
  }

  // Termini: +H (N) + OH (C) relative to pure residue units
  if (seq.length > 0) {
    counts.H += 2;
    counts.O += 1;
  }

  const totalMass =
    counts.C * ATOM_MASS.C +
    counts.H * ATOM_MASS.H +
    counts.N * ATOM_MASS.N +
    counts.O * ATOM_MASS.O +
    counts.S * ATOM_MASS.S;

  const totalAtoms =
    counts.C + counts.H + counts.N + counts.O + counts.S || 1;

  const atomPercent = {
    C: (counts.C / totalAtoms) * 100,
    H: (counts.H / totalAtoms) * 100,
    N: (counts.N / totalAtoms) * 100,
    O: (counts.O / totalAtoms) * 100,
    S: (counts.S / totalAtoms) * 100,
  };

  const massSum = totalMass || 1;
  const massPercent = {
    C: ((counts.C * ATOM_MASS.C) / massSum) * 100,
    H: ((counts.H * ATOM_MASS.H) / massSum) * 100,
    N: ((counts.N * ATOM_MASS.N) / massSum) * 100,
    O: ((counts.O * ATOM_MASS.O) / massSum) * 100,
    S: ((counts.S * ATOM_MASS.S) / massSum) * 100,
  };

  const parts: string[] = [];
  if (counts.C) parts.push(`C${counts.C}`);
  if (counts.H) parts.push(`H${counts.H}`);
  if (counts.N) parts.push(`N${counts.N}`);
  if (counts.O) parts.push(`O${counts.O}`);
  if (counts.S) parts.push(`S${counts.S}`);

  const massForFrac = residueMassSum + (seq.length > 0 ? H2O_MASS : 0) || 1;

  return {
    counts,
    atomPercent,
    massPercent,
    molarNC: counts.C > 0 ? counts.N / counts.C : 0,
    molarSC: counts.C > 0 ? counts.S / counts.C : 0,
    aromaticMassPercent: (aromaticMass / massForFrac) * 100,
    nitrogenRichMassPercent: (nRichMass / massForFrac) * 100,
    totalMass,
    formula: parts.join(""),
  };
}
