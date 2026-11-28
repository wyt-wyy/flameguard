import type { FireAnalysis } from "./fireScore";
import type { RegimeFlag } from "./regime";
import { PROVENANCE } from "./version";
import {
  buildDesignCard,
  designCardToJson,
  designCardToMarkdown,
} from "./designCard";
import type { AA } from "./aminoAcids";
import { codonOptimize, dnaToFasta, type CodonHost } from "./codonOptimize";

export function toFasta(sequence: string, header = "FlameGuard|sequence"): string {
  const clean = sequence.replace(/\s+/g, "").toUpperCase();
  const lines = [`>${header}`];
  for (let i = 0; i < clean.length; i += 60) {
    lines.push(clean.slice(i, i + 60));
  }
  return lines.join("\n") + "\n";
}

export function toScoreJson(opts: {
  sequence: string;
  analysis: FireAnalysis;
  regime: RegimeFlag;
  ss?: string;
  redesignApplied?: boolean;
}): string {
  const payload = {
    format: "flameguard-score-export",
    ...PROVENANCE,
    exportedAt: new Date().toISOString(),
    sequence: opts.sequence,
    length: opts.sequence.length,
    secondaryStructure: opts.ss ?? null,
    redesignApplied: opts.redesignApplied ?? false,
    computeMode: opts.analysis.computeMode,
    uncertainty: opts.analysis.uncertainty,
    biophysics: opts.analysis.biophysics,
    intumescent: opts.analysis.intumescent,
    elemental: opts.analysis.elemental,
    regime: {
      level: opts.regime.level,
      label: opts.regime.label,
      reasons: opts.regime.reasons,
    },
    score: {
      overall: opts.analysis.overall,
      grade: opts.analysis.grade,
      factors: opts.analysis.factors,
      netCharge: opts.analysis.netCharge,
      meanHydrophobicity: opts.analysis.meanHydrophobicity,
      aromaticFraction: opts.analysis.aromaticFraction,
      nitrogenFraction: opts.analysis.nitrogenFraction,
      composition: opts.analysis.composition,
      interpretation: opts.analysis.interpretation,
      modelNote: opts.analysis.modelNote,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function toDesignCardExport(opts: {
  sequence: string;
  residues: AA[];
  analysis: FireAnalysis;
  host?: CodonHost;
}): { json: string; markdown: string } {
  const card = buildDesignCard(opts);
  return {
    json: designCardToJson(card),
    markdown: designCardToMarkdown(card),
  };
}

export function toCodonCsv(
  residues: AA[],
  host: CodonHost = "ecoli",
  seed = 42,
): string {
  const result = codonOptimize(residues, host, { seed });
  const rows = ["position,aa,codon"];
  for (let i = 0; i < residues.length; i++) {
    rows.push(`${i + 1},${residues[i]},${result.dna.slice(i * 3, i * 3 + 3)}`);
  }
  return rows.join("\n") + "\n";
}

export function toCodonFasta(
  residues: AA[],
  host: CodonHost = "ecoli",
  header = "FlameGuard|codon",
  seed = 42,
): string {
  const result = codonOptimize(residues, host, { seed });
  return dnaToFasta(
    result.dna,
    `${header}|host=${host}|gc=${(result.gcOverall * 100).toFixed(1)}`,
  );
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function stamp(prefix: string, ext: string): string {
  const t = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `${prefix}-${t}.${ext}`;
}
