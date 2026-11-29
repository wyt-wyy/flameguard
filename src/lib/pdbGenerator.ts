import type { AA } from "./aminoAcids";
import { foldOffline, parseCaCoords } from "./foldPipeline";
import type { SS } from "./secondaryStructure";

/**
 * Build a Cα-trace PDB via zero-GPU contact-relaxed approximation.
 * Local / offline — not experimental or AlphaFold. B-factors = local
 * confidence proxy (NOT real pLDDT).
 */
export function generateRoughPdb(seq: AA[], ss: SS[]): string {
  return foldOffline(seq, ss).pdb;
}

/** Approximate backbone RMSD between two equal-length Cα traces (Å). */
export function approxRmsd(seqA: AA[], ssA: SS[], seqB: AA[], ssB: SS[]): number {
  const pdbA = parseCaCoords(generateRoughPdb(seqA, ssA));
  const pdbB = parseCaCoords(generateRoughPdb(seqB, ssB));
  const n = Math.min(pdbA.length, pdbB.length);
  if (n === 0) return 99;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const dx = pdbA[i][0] - pdbB[i][0];
    const dy = pdbA[i][1] - pdbB[i][1];
    const dz = pdbA[i][2] - pdbB[i][2];
    sum += dx * dx + dy * dy + dz * dz;
  }
  return Math.sqrt(sum / n);
}
