/**
 * Optional online zero-GPU structure fetchers.
 * Never required — core stays offline. Timeouts are short; failures return null.
 */

export type RemoteFoldHit = {
  pdb: string;
  /** Genuine pLDDT / B-factor when present; null if unknown. */
  plddt: number[] | null;
  source: "experimental" | "afdb" | "remote-fold-api";
  label: string;
  detail: string;
  url?: string;
};

function parsePlddtFromPdb(pdb: string): number[] | null {
  const scores: number[] = [];
  let lastResi = -1;
  for (const line of pdb.split("\n")) {
    if (!line.startsWith("ATOM")) continue;
    const atom = line.slice(12, 16).trim();
    if (atom !== "CA" && atom !== "CΑ") continue; // CΑ = unicode edge case
    const resi = parseInt(line.slice(22, 26), 10);
    if (!Number.isFinite(resi) || resi === lastResi) continue;
    lastResi = resi;
    const b = parseFloat(line.slice(60, 66));
    if (!Number.isFinite(b)) continue;
    scores.push(Math.max(0, Math.min(100, b)));
  }
  return scores.length ? scores : null;
}

function extractCaPdb(pdb: string, title: string, remark: string): string | null {
  const atoms: string[] = [];
  let atom = 1;
  let lastResi = -1;
  for (const line of pdb.split("\n")) {
    if (!line.startsWith("ATOM") && !line.startsWith("HETATM")) continue;
    const name = line.slice(12, 16).trim();
    if (name !== "CA") continue;
    const resi = parseInt(line.slice(22, 26), 10);
    if (resi === lastResi) continue;
    lastResi = resi;
    const resName = line.slice(17, 20);
    const x = line.slice(30, 38);
    const y = line.slice(38, 46);
    const z = line.slice(46, 54);
    const b = line.slice(60, 66).trim() || "50.00";
    const chain = line[21] || "A";
    atoms.push(
      `ATOM  ${String(atom).padStart(5, " ")}  CA  ${resName} ${chain}${String(resi).padStart(4, " ")}    ${x}${y}${z}  1.00 ${b.padStart(5, " ")}           C`,
    );
    atom += 1;
  }
  if (atoms.length < 5) return null;
  const conect: string[] = [];
  for (let i = 1; i < atoms.length; i++) {
    conect.push(`CONECT${String(i).padStart(5, " ")}${String(i + 1).padStart(5, " ")}`);
  }
  return [
    "HEADER    FLAMEGUARD REMOTE FOLD",
    `TITLE     ${title}`,
    `REMARK   1 ${remark}`,
    ...atoms,
    ...conect,
    "END",
  ].join("\n");
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  ms: number,
): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/**
 * ESM Atlas / ESMFold public fold API (CPU-side remote; no local GPU).
 * POST sequence → PDB with pLDDT in B-factor column.
 */
export async function fetchEsmFold(
  sequence: string,
  opts: { timeoutMs?: number } = {},
): Promise<RemoteFoldHit | null> {
  if (sequence.length < 5 || sequence.length > 400) return null;
  try {
    const res = await fetchWithTimeout(
      "https://api.esmatlas.com/foldSequence/v1/pdb/",
      {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: sequence,
      },
      opts.timeoutMs ?? 25000,
    );
    if (!res.ok) return null;
    const raw = await res.text();
    if (!raw.includes("ATOM")) return null;
    const pdb = extractCaPdb(
      raw,
      "ESMFold remote fold API",
      "Remote Fold API (ESM Atlas). B-factors are genuine model pLDDT.",
    );
    if (!pdb) return null;
    const plddt = parsePlddtFromPdb(raw);
    return {
      pdb,
      plddt,
      source: "remote-fold-api",
      label: "Remote Fold API",
      detail: "ESM Atlas ESMFold — genuine model pLDDT in B-factors. Optional online path.",
      url: "https://esmatlas.com/",
    };
  } catch {
    return null;
  }
}

/**
 * AlphaFold DB v4 CIF/PDB by UniProt accession (when caller knows an ID).
 */
export async function fetchAfdbByUniprot(
  uniprotId: string,
  opts: { timeoutMs?: number } = {},
): Promise<RemoteFoldHit | null> {
  const id = uniprotId.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,10}$/.test(id)) return null;
  const url = `https://alphafold.ebi.ac.uk/files/AF-${id}-F1-model_v4.pdb`;
  try {
    const res = await fetchWithTimeout(url, { method: "GET" }, opts.timeoutMs ?? 12000);
    if (!res.ok) return null;
    const raw = await res.text();
    const pdb = extractCaPdb(
      raw,
      `AFDB ${id}`,
      "AlphaFold DB model — genuine pLDDT in B-factors.",
    );
    if (!pdb) return null;
    return {
      pdb,
      plddt: parsePlddtFromPdb(raw),
      source: "afdb",
      label: "AFDB",
      detail: `AlphaFold DB AF-${id}-F1-model_v4 — genuine pLDDT.`,
      url: `https://alphafold.ebi.ac.uk/entry/${id}`,
    };
  } catch {
    return null;
  }
}

/**
 * RCSB experimental structure by PDB ID (first model Cα).
 */
export async function fetchRcsbPdb(
  pdbId: string,
  opts: { timeoutMs?: number } = {},
): Promise<RemoteFoldHit | null> {
  const id = pdbId.trim().toLowerCase();
  if (!/^[0-9][a-z0-9]{3}$/.test(id)) return null;
  const url = `https://files.rcsb.org/download/${id.toUpperCase()}.pdb`;
  try {
    const res = await fetchWithTimeout(url, { method: "GET" }, opts.timeoutMs ?? 12000);
    if (!res.ok) return null;
    const raw = await res.text();
    const pdb = extractCaPdb(
      raw,
      `RCSB ${id.toUpperCase()}`,
      "Experimental structure from RCSB PDB. B-factors are crystallographic, not pLDDT.",
    );
    if (!pdb) return null;
    // Experimental B-factors are not pLDDT — leave plddt null
    return {
      pdb,
      plddt: null,
      source: "experimental",
      label: "Experimental",
      detail: `RCSB PDB ${id.toUpperCase()} — experimental coordinates. B-factors ≠ pLDDT.`,
      url: `https://www.rcsb.org/structure/${id.toUpperCase()}`,
    };
  } catch {
    return null;
  }
}

export function isBrowserOnline(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.onLine !== false;
}
