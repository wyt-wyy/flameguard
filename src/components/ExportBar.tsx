"use client";

import type { FireAnalysis } from "@/lib/fireScore";
import {
  downloadText,
  stamp,
  toCodonCsv,
  toCodonFasta,
  toDesignCardExport,
  toFasta,
  toScoreJson,
} from "@/lib/export";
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
      `FlameGuard|score=${analysis.overall}|grade=${analysis.grade}|uq=${analysis.uncertainty.tier}|mode=${analysis.computeMode.id}`,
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

  function exportDesignCard() {
    const { json, markdown } = toDesignCardExport({
      sequence,
      residues,
      analysis,
      host: "ecoli",
    });
    downloadText(stamp("flameguard-design", "json"), json, "application/json");
    downloadText(stamp("flameguard-design", "md"), markdown, "text/markdown");
  }

  function exportCodon() {
    downloadText(
      stamp("flameguard-codon-ecoli", "fasta"),
      toCodonFasta(residues, "ecoli"),
      "chemical/seq-na-fasta",
    );
    downloadText(
      stamp("flameguard-codon-ecoli", "csv"),
      toCodonCsv(residues, "ecoli"),
      "text/csv",
    );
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
      <button type="button" className="chip-btn" onClick={exportDesignCard}>
        Design card
      </button>
      <button type="button" className="chip-btn" onClick={exportCodon}>
        Codon DNA
      </button>
    </div>
  );
}
