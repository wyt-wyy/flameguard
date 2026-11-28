import type { AA } from "./aminoAcids";
import { AA_PROPS } from "./aminoAcids";
import type { SS } from "./secondaryStructure";

const CA_CA = 3.8;

function rotY(v: [number, number, number], ang: number): [number, number, number] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

function rotX(v: [number, number, number], ang: number): [number, number, number] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

function normalize(v: [number, number, number]): [number, number, number] {
  const L = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / L, v[1] / L, v[2] / L];
}

/**
 * Build a rough Cα-trace PDB from secondary-structure assignment.
 * Local / offline heuristic — not an experimental or AlphaFold structure.
 */
export function generateRoughPdb(seq: AA[], ss: SS[]): string {
  const n = seq.length;
  const coords: [number, number, number][] = [];
  let pos: [number, number, number] = [0, 0, 0];
  let dir: [number, number, number] = [1, 0, 0];
  let helixPhase = 0;
  let strandFlip = 1;

  for (let i = 0; i < n; i++) {
    coords.push([...pos]);
    const type = ss[i] ?? "C";
    if (type === "H") {
      // α-helix-like: rise ~1.5 Å, ~100° turn (scaled to Cα step)
      helixPhase += (100 * Math.PI) / 180;
      const rise = 1.5;
      const radius = 2.3;
      const next: [number, number, number] = [
        pos[0] + CA_CA * 0.55,
        pos[1] + Math.cos(helixPhase) * radius * 0.35,
        pos[2] + rise + Math.sin(helixPhase) * radius * 0.15,
      ];
      dir = normalize([next[0] - pos[0], next[1] - pos[1], next[2] - pos[2]]);
      pos = next;
    } else if (type === "E") {
      // Pleated strand: alternate up/down with a slight twist for readable 3D
      const step: [number, number, number] = [
        dir[0] * CA_CA * 0.92,
        dir[1] * CA_CA * 0.15 + strandFlip * 1.35,
        dir[2] * CA_CA * 0.2 + strandFlip * 0.55,
      ];
      pos = [pos[0] + step[0], pos[1] + step[1], pos[2] + step[2]];
      dir = normalize(rotY(dir, 0.14 * strandFlip));
      strandFlip *= -1;
    } else {
      const turn = ((i * 37) % 50) / 50 - 0.5;
      dir = normalize(rotY(rotX(dir, turn * 0.6), turn * 0.9));
      pos = [
        pos[0] + dir[0] * CA_CA,
        pos[1] + dir[1] * CA_CA,
        pos[2] + dir[2] * CA_CA,
      ];
    }
  }

  // Center
  const cx = coords.reduce((s, c) => s + c[0], 0) / Math.max(1, n);
  const cy = coords.reduce((s, c) => s + c[1], 0) / Math.max(1, n);
  const cz = coords.reduce((s, c) => s + c[2], 0) / Math.max(1, n);

  const lines: string[] = [
    "HEADER    FLAMEGUARD ROUGH MODEL",
    "TITLE     LOCAL HEURISTIC CA TRACE — LOW CONFIDENCE",
    "REMARK   1 Not experimental. Offline fold placeholder from SS propensities.",
  ];

  let atom = 1;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = coords[i];
    const res = AA_PROPS[seq[i]].name.toUpperCase().padEnd(3, " ").slice(0, 3);
    const xx = (x - cx).toFixed(3).padStart(8, " ");
    const yy = (y - cy).toFixed(3).padStart(8, " ");
    const zz = (z - cz).toFixed(3).padStart(8, " ");
    const resi = String(i + 1).padStart(4, " ");
    lines.push(
      `ATOM  ${String(atom).padStart(5, " ")}  CA  ${res} A${resi}    ${xx}${yy}${zz}  1.00 50.00           C`,
    );
    atom += 1;
  }

  for (let i = 1; i < n; i++) {
    lines.push(`CONECT${String(i).padStart(5, " ")}${String(i + 1).padStart(5, " ")}`);
  }
  lines.push("END");
  return lines.join("\n");
}

/** Approximate backbone RMSD between two equal-length Cα traces (Å). */
export function approxRmsd(seqA: AA[], ssA: SS[], seqB: AA[], ssB: SS[]): number {
  const pdbA = parseCa(generateRoughPdb(seqA, ssA));
  const pdbB = parseCa(generateRoughPdb(seqB, ssB));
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

function parseCa(pdb: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const line of pdb.split("\n")) {
    if (!line.startsWith("ATOM")) continue;
    out.push([
      parseFloat(line.slice(30, 38)),
      parseFloat(line.slice(38, 46)),
      parseFloat(line.slice(46, 54)),
    ]);
  }
  return out;
}
