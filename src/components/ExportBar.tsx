"use client";

import type { FireAnalysis } from "@/lib/fireScore";
import { downloadText, stamp, toFasta, toScoreJson } from "@/lib/export";
import { generateRoughPdb } from "@/lib/pdbGenerator";
import type { AA } from "@/lib/aminoAcids";
import type { SS } from "@/lib/secondaryStructure";

type Props = {
  sequence: string;
  residues: AA[];
  ss: SS[];
  analysis: FireAnalysis;
};

export function ExportBar({ sequence, residues, ss, analysis }: Props) {
  function exportFasta() {
    const body = toFasta(
      sequence,
      `FlameGuard|score=${analysis.overall}|grade=${analysis.grade}|regime=${analysis.regime.level}`,
    );
    downloadText(stamp("flameguard", "fasta"), body, "chemical/seq-na-fasta");
  }

  function exportPdb() {
    const pdb = generateRoughPdb(residues, ss);
    downloadText(stamp("flameguard-ca", "pdb"), pdb, "chemical/x-pdb");
  }

  function exportJson() {
    const json = toScoreJson({
      sequence,
      analysis,
      regime: analysis.regime,
      ss: ss.join(""),
    });
    downloadText(stamp("flameguard-score", "json"), json, "application/json");
  }

  return (
    <div className="export-bar" role="group" aria-label="Export sequence and scores">
      <span className="export-label">Export</span>
      <button type="button" className="chip-btn" onClick={exportFasta}>
        FASTA
      </button>
      <button type="button" className="chip-btn" onClick={exportPdb}>
        PDB (Cα)
      </button>
      <button type="button" className="chip-btn" onClick={exportJson}>
        JSON scores
      </button>
    </div>
  );
}
