"use client";

import { elementalComposition } from "@/lib/composition";
import type { AA } from "@/lib/aminoAcids";

type Props = {
  residues: AA[];
};

const ELEMENTS = ["C", "H", "N", "O", "S"] as const;

export function CompositionPanel({ residues }: Props) {
  const comp = elementalComposition(residues);

  return (
    <div className="composition-panel">
      <p className="comp-formula">
        Approximate formula <code>{comp.formula}</code>
        <span className="comp-mass">
          · ~{comp.totalMass.toFixed(0)} Da (residue + termini estimate)
        </span>
      </p>

      <div className="comp-grid">
        {ELEMENTS.map((el) => (
          <div key={el} className="comp-cell">
            <span className="comp-el">{el}</span>
            <span className="comp-count">{comp.counts[el]}</span>
            <div className="comp-bar" aria-hidden>
              <div
                className="comp-fill"
                style={{ width: `${Math.min(100, comp.massPercent[el])}%` }}
              />
            </div>
            <span className="comp-pct">
              {comp.massPercent[el].toFixed(1)}% mass ·{" "}
              {comp.atomPercent[el].toFixed(1)}% atoms
            </span>
          </div>
        ))}
      </div>

      <div className="comp-highlights">
        <div>
          <span className="stat-label">Aromatic-weighted mass</span>
          <span className="stat-value">
            {comp.aromaticMassPercent.toFixed(1)}%
          </span>
        </div>
        <div>
          <span className="stat-label">N-rich-weighted mass</span>
          <span className="stat-value">
            {comp.nitrogenRichMassPercent.toFixed(1)}%
          </span>
        </div>
        <div>
          <span className="stat-label">Molar N/C</span>
          <span className="stat-value">{comp.molarNC.toFixed(3)}</span>
        </div>
        <div>
          <span className="stat-label">Molar S/C</span>
          <span className="stat-value">{comp.molarSC.toFixed(4)}</span>
        </div>
      </div>

      <p className="fine-print">
        Exact mass % from mid-chain residue formulas + terminal H₂O (peptide-bond
        water accounting) with CIAAW atomic weights. Not wet-lab EA or TGA residue.
      </p>
    </div>
  );
}
