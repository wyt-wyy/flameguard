import { AA_PROPS, type AA } from "./aminoAcids";
import type { Vec3 } from "./contactRelax";
import { neighborDensityBurial } from "./contactRelax";

/**
 * Rough buried / exposed flags from Cα neighbor density + residue hydrophobicity.
 * Not true SASA — labeled as approximation in the UI.
 */

export type BurialFlag = "buried" | "exposed" | "intermediate";

export type ResidueExposure = {
  index: number;
  aa: AA;
  burialScore: number; // 0 exposed → 1 buried
  flag: BurialFlag;
  /** Approximate relative exposure 0–1 (1 = most exposed). */
  relativeSasa: number;
};

export function estimateResidueExposure(
  seq: AA[],
  coords: Vec3[],
): ResidueExposure[] {
  const dens = neighborDensityBurial(coords, 8);
  return seq.map((aa, i) => {
    const hydroBias = Math.max(0, AA_PROPS[aa].hydrophobicity) / 4.5;
    // Dense neighbors + hydrophobic → more buried
    const burial = Math.min(1, dens[i] * 0.75 + hydroBias * 0.25 * dens[i]);
    const relativeSasa = 1 - burial;
    let flag: BurialFlag = "intermediate";
    if (burial >= 0.62) flag = "buried";
    else if (burial <= 0.35) flag = "exposed";
    return {
      index: i,
      aa,
      burialScore: burial,
      flag,
      relativeSasa,
    };
  });
}

export function frRoleColor(aa: AA): string {
  const p = AA_PROPS[aa];
  if (p.aromatic >= 0.6) return "#ff6b35"; // char / aromatic
  if (p.nitrogenRich) return "#3d9b8f"; // N-dilution
  if (aa === "C" || aa === "S" || aa === "T") return "#f0a05a"; // crosslink / dehydrate
  if (aa === "D" || aa === "E") return "#c45c8a"; // acid
  if (p.hydrophobicity > 1.5) return "#8a9ba8"; // hydrophobic packing
  return "#6b7785";
}

export function hydrophobicityColor(aa: AA): string {
  // Blue (hydrophilic) → white → orange (hydrophobic)
  const h = AA_PROPS[aa].hydrophobicity; // ~−4.5…4.5
  const t = (h + 4.5) / 9;
  if (t < 0.5) {
    const u = t * 2;
    return lerpColor("#3d7cff", "#e8eef2", u);
  }
  const u = (t - 0.5) * 2;
  return lerpColor("#e8eef2", "#ff6b35", u);
}

function lerpColor(a: string, b: string, t: number): string {
  const pa = hex(a);
  const pb = hex(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function hex(c: string): [number, number, number] {
  const h = c.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}
