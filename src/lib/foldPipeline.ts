import type { AA } from "./aminoAcids";
import { AA_PROPS } from "./aminoAcids";
import { relaxContactMapFold, type Vec3 } from "./contactRelax";
import {
  fetchAfdbByUniprot,
  fetchEsmFold,
  fetchRcsbPdb,
  isBrowserOnline,
  type RemoteFoldHit,
} from "./remoteFold";
import { estimateResidueExposure, type ResidueExposure } from "./sasaApprox";
import type { SS } from "./secondaryStructure";
import { localConfidenceProxy } from "./structureConfidence";

/**
 * Multi-source 3D fold pipeline (zero local GPU).
 *
 * Priority when online (optional):
 *   1. Explicit RCSB PDB id
 *   2. Explicit UniProt → AFDB
 *   3. Public fold API (ESM Atlas ESMFold) → real PDB + genuine pLDDT
 *
 * Offline / fallback:
 *   Contact-map-guided spring + excluded-volume relaxation
 *   → provenance: Zero-GPU Contact-Relaxed Approximation
 *   Confidence is a local proxy — NEVER labeled as real pLDDT.
 */

export type FoldProvenance =
  | "experimental"
  | "afdb"
  | "remote-fold-api"
  | "contact-relaxed";

export type FoldColorMode =
  | "ss"
  | "confidence"
  | "hydrophobicity"
  | "fr-role"
  | "burial";

export type FoldResult = {
  pdb: string;
  coords: Vec3[];
  provenance: FoldProvenance;
  provenanceLabel: string;
  provenanceDetail: string;
  /** Genuine pLDDT when from AFDB / remote fold API; null otherwise. */
  plddt: number[] | null;
  /** Local confidence proxy — never call this pLDDT for contact-relaxed. */
  localConfidence: number[];
  /** Scores used for coloring: genuine pLDDT if available else local proxy. */
  confidenceForColor: number[];
  confidenceIsPlddt: boolean;
  exposure: ResidueExposure[];
  sourceUrl?: string;
  onlineAttempted: boolean;
};

export type FoldOptions = {
  /** Prefer online APIs when available (default true in browser). */
  preferOnline?: boolean;
  /** Optional RCSB 4-char PDB id. */
  rcsbId?: string;
  /** Optional UniProt accession for AFDB. */
  uniprotId?: string;
  /** Timeout per remote call (ms). */
  timeoutMs?: number;
  /** Skip network entirely. */
  forceOffline?: boolean;
  seed?: number;
};

function coordsToPdb(
  seq: AA[],
  coords: Vec3[],
  opts: {
    title: string;
    remark: string;
    bfactors: number[];
  },
): string {
  const lines: string[] = [
    "HEADER    FLAMEGUARD FOLD",
    `TITLE     ${opts.title}`,
    `REMARK   1 ${opts.remark}`,
  ];
  let atom = 1;
  for (let i = 0; i < seq.length; i++) {
    const [x, y, z] = coords[i];
    const res = AA_PROPS[seq[i]].name.toUpperCase().padEnd(3, " ").slice(0, 3);
    const xx = x.toFixed(3).padStart(8, " ");
    const yy = y.toFixed(3).padStart(8, " ");
    const zz = z.toFixed(3).padStart(8, " ");
    const resi = String(i + 1).padStart(4, " ");
    const b = (opts.bfactors[i] ?? 40).toFixed(2).padStart(6, " ");
    lines.push(
      `ATOM  ${String(atom).padStart(5, " ")}  CA  ${res} A${resi}    ${xx}${yy}${zz}  1.00${b}           C`,
    );
    atom += 1;
  }
  for (let i = 1; i < seq.length; i++) {
    lines.push(`CONECT${String(i).padStart(5, " ")}${String(i + 1).padStart(5, " ")}`);
  }
  lines.push("END");
  return lines.join("\n");
}

export function parseCaCoords(pdb: string): Vec3[] {
  const out: Vec3[] = [];
  for (const line of pdb.split("\n")) {
    if (!line.startsWith("ATOM")) continue;
    const name = line.slice(12, 16).trim();
    if (name !== "CA") continue;
    out.push([
      parseFloat(line.slice(30, 38)),
      parseFloat(line.slice(38, 46)),
      parseFloat(line.slice(46, 54)),
    ]);
  }
  return out;
}

function contactRelaxedFold(
  seq: AA[],
  ss: SS[],
  seed?: number,
): FoldResult {
  const coords = relaxContactMapFold(seq, ss, { seed });
  const localConfidence = localConfidenceProxy(seq, ss);
  const exposure = estimateResidueExposure(seq, coords);
  const pdb = coordsToPdb(seq, coords, {
    title: "ZERO-GPU CONTACT-RELAXED APPROXIMATION",
    remark:
      "Not experimental / not AFDB / not ESMFold. Local confidence proxy in B-factors — NOT real pLDDT.",
    bfactors: localConfidence,
  });
  return {
    pdb,
    coords,
    provenance: "contact-relaxed",
    provenanceLabel: "Zero-GPU Contact-Relaxed Approximation",
    provenanceDetail:
      "CPU contact-map springs + excluded-volume relaxation (SS blocks, hydrophobic contacts, peptide geometry). Local confidence proxy — not real pLDDT.",
    plddt: null,
    localConfidence,
    confidenceForColor: localConfidence,
    confidenceIsPlddt: false,
    exposure,
    onlineAttempted: false,
  };
}

function fromRemote(
  seq: AA[],
  ss: SS[],
  hit: RemoteFoldHit,
  onlineAttempted: boolean,
): FoldResult {
  const coords = parseCaCoords(hit.pdb);
  // If remote length mismatches (truncation), fall back locally for that path
  if (coords.length < Math.min(5, seq.length)) {
    return contactRelaxedFold(seq, ss);
  }
  const localConfidence = localConfidenceProxy(seq.slice(0, coords.length), ss.slice(0, coords.length));
  const plddt =
    hit.plddt && hit.plddt.length === coords.length ? hit.plddt : hit.plddt;
  const confidenceIsPlddt = hit.source !== "experimental" && !!plddt?.length;
  const exposure = estimateResidueExposure(
    seq.slice(0, coords.length),
    coords,
  );
  const provenance: FoldProvenance =
    hit.source === "experimental"
      ? "experimental"
      : hit.source === "afdb"
        ? "afdb"
        : "remote-fold-api";
  return {
    pdb: hit.pdb,
    coords,
    provenance,
    provenanceLabel: hit.label,
    provenanceDetail: hit.detail,
    plddt: confidenceIsPlddt ? plddt : hit.source === "experimental" ? null : plddt,
    localConfidence,
    confidenceForColor: confidenceIsPlddt && plddt ? plddt : localConfidence,
    confidenceIsPlddt,
    exposure,
    sourceUrl: hit.url,
    onlineAttempted,
  };
}

/**
 * Synchronous offline fold (always available).
 */
export function foldOffline(seq: AA[], ss: SS[], seed?: number): FoldResult {
  return contactRelaxedFold(seq, ss, seed);
}

/**
 * Async multi-source fold. Safe to call from the browser; never throws on network.
 */
export async function foldSequence(
  seq: AA[],
  ss: SS[],
  opts: FoldOptions = {},
): Promise<FoldResult> {
  const preferOnline = opts.preferOnline ?? true;
  const forceOffline = opts.forceOffline ?? false;
  const online =
    !forceOffline &&
    preferOnline &&
    (typeof window === "undefined" ? false : isBrowserOnline());

  if (online) {
    // Explicit RCSB
    if (opts.rcsbId) {
      const hit = await fetchRcsbPdb(opts.rcsbId, { timeoutMs: opts.timeoutMs });
      if (hit) return fromRemote(seq, ss, hit, true);
    }
    // Explicit AFDB
    if (opts.uniprotId) {
      const hit = await fetchAfdbByUniprot(opts.uniprotId, {
        timeoutMs: opts.timeoutMs,
      });
      if (hit) return fromRemote(seq, ss, hit, true);
    }
    // Public fold API for arbitrary sequences (length-capped for latency)
    if (seq.length <= 200) {
      const hit = await fetchEsmFold(seq.join(""), {
        timeoutMs: opts.timeoutMs ?? 25000,
      });
      if (hit) return fromRemote(seq, ss, hit, true);
    }
  }

  const local = contactRelaxedFold(seq, ss, opts.seed);
  return { ...local, onlineAttempted: online };
}

export function provenanceBadgeClass(p: FoldProvenance): string {
  switch (p) {
    case "experimental":
      return "fold-prov fold-prov-exp";
    case "afdb":
      return "fold-prov fold-prov-afdb";
    case "remote-fold-api":
      return "fold-prov fold-prov-api";
    default:
      return "fold-prov fold-prov-approx";
  }
}
