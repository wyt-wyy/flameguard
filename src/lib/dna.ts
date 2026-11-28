import { isAA, type AA } from "./aminoAcids";
import { MAX_LEN } from "./sanitize";

const CODON: Record<string, string> = {
  TTT: "F", TTC: "F", TTA: "L", TTG: "L",
  TCT: "S", TCC: "S", TCA: "S", TCG: "S",
  TAT: "Y", TAC: "Y", TAA: "*", TAG: "*",
  TGT: "C", TGC: "C", TGA: "*", TGG: "W",
  CTT: "L", CTC: "L", CTA: "L", CTG: "L",
  CCT: "P", CCC: "P", CCA: "P", CCG: "P",
  CAT: "H", CAC: "H", CAA: "Q", CAG: "Q",
  CGT: "R", CGC: "R", CGA: "R", CGG: "R",
  ATT: "I", ATC: "I", ATA: "I", ATG: "M",
  ACT: "T", ACC: "T", ACA: "T", ACG: "T",
  AAT: "N", AAC: "N", AAA: "K", AAG: "K",
  AGT: "S", AGC: "S", AGA: "R", AGG: "R",
  GTT: "V", GTC: "V", GTA: "V", GTG: "V",
  GCT: "A", GCC: "A", GCA: "A", GCG: "A",
  GAT: "D", GAC: "D", GAA: "E", GAG: "E",
  GGT: "G", GGC: "G", GGA: "G", GGG: "G",
};

function revComp(dna: string): string {
  const map: Record<string, string> = { A: "T", T: "A", G: "C", C: "G" };
  return [...dna]
    .reverse()
    .map((c) => map[c] ?? "N")
    .join("");
}

function translateFrame(dna: string, offset: number): string {
  let protein = "";
  for (let i = offset; i + 2 < dna.length; i += 3) {
    const codon = dna.slice(i, i + 3);
    protein += CODON[codon] ?? "X";
  }
  return protein;
}

function longestOrfProtein(translated: string): string {
  // Prefer ATG…stop ORFs; fall back to longest continuous non-stop stretch.
  const stops = new Set(["*"]);
  let best = "";

  for (let i = 0; i < translated.length; i++) {
    if (translated[i] !== "M") continue;
    let j = i + 1;
    while (j < translated.length && !stops.has(translated[j])) j++;
    const orf = translated.slice(i, j);
    if (orf.length > best.length) best = orf;
  }

  if (best.length >= 5) return best;

  // Fallback: longest run without stop
  for (const part of translated.split("*")) {
    const clean = part.replace(/X/g, "");
    if (clean.length > best.length) best = clean;
  }
  return best;
}

export type DnaTranslateResult = {
  ok: boolean;
  protein: string;
  residues: AA[];
  dnaLength: number;
  frameNote: string;
  warnings: string[];
};

/**
 * DNA → protein via longest ORF across 6 frames (standard genetic code).
 * Length gate mirrors protein input (returned protein may still be truncated upstream).
 */
export function translateDnaToProtein(raw: string): DnaTranslateResult {
  const warnings: string[] = [];
  const dna = String(raw ?? "")
    .toUpperCase()
    .replace(/U/g, "T")
    .replace(/[^ACGT]/g, "");

  if (dna.length < 15) {
    return {
      ok: false,
      protein: "",
      residues: [],
      dnaLength: dna.length,
      frameNote: "",
      warnings: ["Enter at least 15 DNA bases (A/C/G/T or U) to translate."],
    };
  }

  const strands = [
    { label: "+1", seq: dna, offset: 0 },
    { label: "+2", seq: dna, offset: 1 },
    { label: "+3", seq: dna, offset: 2 },
    { label: "−1", seq: revComp(dna), offset: 0 },
    { label: "−2", seq: revComp(dna), offset: 1 },
    { label: "−3", seq: revComp(dna), offset: 2 },
  ];

  let bestProtein = "";
  let bestFrame = "";

  for (const s of strands) {
    const translated = translateFrame(s.seq, s.offset);
    const orf = longestOrfProtein(translated);
    if (orf.length > bestProtein.length) {
      bestProtein = orf;
      bestFrame = s.label;
    }
  }

  const residues = [...bestProtein].filter(isAA) as AA[];
  if (residues.length < 5) {
    warnings.push(
      "Longest ORF yielded fewer than 5 amino acids — check frame or coding region.",
    );
    return {
      ok: false,
      protein: residues.join(""),
      residues,
      dnaLength: dna.length,
      frameNote: bestFrame,
      warnings,
    };
  }

  if (residues.length > MAX_LEN) {
    warnings.push(
      `Translated protein exceeds ${MAX_LEN} aa; analyzer will truncate.`,
    );
  }

  return {
    ok: true,
    protein: residues.join(""),
    residues,
    dnaLength: dna.length,
    frameNote: `Longest ORF from frame ${bestFrame}`,
    warnings,
  };
}

export function looksLikeDna(raw: string): boolean {
  const s = String(raw ?? "")
    .toUpperCase()
    .replace(/\s+/g, "");
  if (s.length < 15) return false;
  const dnaChars = (s.match(/[ACGTU]/g) ?? []).length;
  return dnaChars / s.length > 0.85;
}
