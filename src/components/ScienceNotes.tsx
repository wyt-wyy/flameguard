"use client";

import { MODEL_TABLE_HASH, MODEL_VERSION, PROVENANCE } from "@/lib/version";

const FACTORS = [
  {
    name: "Aromatic / char precursors",
    weight: "22%",
    detail:
      "F, Y, W, H weighted aromatic propensity. Char-forming rings are classic condensed-phase FR motifs in polymer chemistry.",
  },
  {
    name: "Nitrogen-rich dilution",
    weight: "20%",
    detail:
      "R, K, H, N, Q, W. Nitrogen content as a gas-phase dilution / inert-release analog (heuristic, not measured NOx).",
  },
  {
    name: "Char-forming potential",
    weight: "20%",
    detail:
      "Mean residue char index from fixed propensity tables (see table hash below).",
  },
  {
    name: "Charge balance",
    weight: "12%",
    detail:
      "Mild net charge for solubility vs packing; extreme charge density is penalized.",
  },
  {
    name: "Hydrophobic packing",
    weight: "10%",
    detail:
      "Mean Kyte–Doolittle hydrophobicity; moderate values preferred for cohesive films.",
  },
  {
    name: "Crosslink / dehydrate",
    weight: "10%",
    detail:
      "Cys (disulfide), Ser/Thr (dehydration), Pro (rigidity) cues for cured networks.",
  },
  {
    name: "Chain length fitness",
    weight: "6%",
    detail:
      "Preferred window ≈ 20–80 aa; exploratory 12–200 (analyzer capacity); outside that is flagged out-of-regime.",
  },
];

const LIMITS = [
  {
    claim: "What FlameGuard is",
    text: "A transparent, client-side residue-chemistry heuristic for exploratory fire-retardant peptide / protein design, with local secondary-structure and rough Cα fold views, plus constrained redesign.",
  },
  {
    claim: "What it is not",
    text: "Not LOI, UL-94, TGA, cone calorimetry, burnt-net assay data, AlphaFold, crystallography, or a trained ML thermostability model (Tm / ΔG / ΔΔG).",
  },
  {
    claim: "Trusted length regime",
    text: "20–80 residues: High regime cue when composition is not extreme. 12–19 or 81–200: Exploratory (200 aa is the analyzer capacity — allowed, not rejected). <12 or >200: Out of regime (score still shown with flag when computable).",
  },
  {
    claim: "Structure confidence",
    text: "Chou–Fasman-style SS + on-device Cα trace. The 2D blue→orange strip is a local confidence proxy (propensity margin × neighbor agreement), AlphaFold-inspired in color only — not real pLDDT. Temperature slider softens SS / adds RMSF-like wiggle as a research schematic, not MD. Redesign RMSD is approximate backbone distance between two such traces.",
  },
  {
    claim: "Combustion assays",
    text: "Heuristic chemistry ≠ flammability performance. Validate candidates with wet-lab FR assays before any materials claim.",
  },
];

export function ScienceNotes() {
  return (
    <section id="science" className="science science-structured">
      <h2>Science &amp; limits</h2>
      <p className="science-lede">
        FlameGuard scores fire-retardant chemistry analogs from sequence — openly,
        on-device, and with explicit regime flags. Read this before treating any
        grade as a materials result. For the full pipeline, formula, and
        factor-by-factor chemistry rationale, see the{" "}
        <a href="/score">Score mechanism</a> page.
      </p>

      <div className="science-block">
        <h3>Factor definitions</h3>
        <ul className="factor-def-list">
          {FACTORS.map((f) => (
            <li key={f.name}>
              <div className="factor-def-head">
                <span>{f.name}</span>
                <span className="factor-weight">{f.weight}</span>
              </div>
              <p>{f.detail}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="science-block">
        <h3>Trusted regimes &amp; non-claims</h3>
        <dl className="limits-table">
          {LIMITS.map((row) => (
            <div key={row.claim} className="limits-row">
              <dt>{row.claim}</dt>
              <dd>{row.text}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="science-block" id="provenance">
        <h3>Provenance &amp; packaging</h3>
        <ul className="provenance-list">
          <li>
            App version <code>{PROVENANCE.appVersion}</code> · model{" "}
            <code>{MODEL_VERSION}</code>
          </li>
          <li>
            Propensity table hash <code>{MODEL_TABLE_HASH}</code>
          </li>
          <li>
            License <code>{PROVENANCE.license}</code> · runtime{" "}
            {PROVENANCE.runtime}
          </li>
          <li>
            Source{" "}
            <a href={PROVENANCE.repoUrl} target="_blank" rel="noopener noreferrer">
              {PROVENANCE.repoUrl}
            </a>
          </li>
          <li>
            Reproduce: sanitize → residue tables → weighted factor scores →
            grade + regime flag. See <code>docs/HEURISTIC.md</code> in the
            repository, or the in-app{" "}
            <a href="/score">Score mechanism</a> walkthrough.
          </li>
        </ul>
      </div>
    </section>
  );
}
