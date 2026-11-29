"use client";

import { MODEL_TABLE_HASH, MODEL_VERSION, PROVENANCE } from "@/lib/version";

const FACTORS = [
  {
    name: "Char-forming potential",
    weight: "28%",
    detail:
      "Intumescent CFP from aromatic fraction, char index, Cys crosslinking, and aromatic mass % — TGA char correlate.",
  },
  {
    name: "Gas-phase dilution (N)",
    weight: "22%",
    detail:
      "Exact elemental N mass % (peptide-bond water accounting) as flame-zone dilution proxy; molar N/C reported.",
  },
  {
    name: "Condensed-phase acid / catalyst",
    weight: "18%",
    detail:
      "Native D/E acids, poly-S/T dehydration, CK2 S/T-X-X-D/E motifs; PTM phosphorylation only if marked.",
  },
  {
    name: "Aligned supporting chemistry",
    weight: "32%",
    detail:
      "Monotonic aromatic + N-rich motifs + crosslink (no opposing windows). Charge / hydrophobicity / length are context only — not in overall.",
  },
];

const LIMITS = [
  {
    claim: "What FlameGuard is",
    text: "A transparent, zero-GPU, client-side pyrolysis / polymer-chemistry model for exploratory FR peptide design — with Tier-1 biophysics, Monte Carlo UQ, Pareto redesign, multi-source 3D folds, and wet-lab export (design cards, codon DNA, assay log).",
  },
  {
    claim: "What it is not",
    text: "Not LOI, UL-94, TGA, cone calorimetry, burnt-net assay data, or a local-GPU ML fold. Optional online RCSB / AFDB / ESM Atlas folds never required; core works offline.",
  },
  {
    claim: "Trusted length regime",
    text: "20–80 residues: High regime cue when composition is not extreme. 12–19 or 81–200: Exploratory (200 aa is the analyzer capacity — allowed, not rejected). <12 or >200: Out of regime (score still shown with flag when computable).",
  },
  {
    claim: "Structure confidence",
    text: "Online folds expose genuine pLDDT when available. Offline contact-relaxed folds use a local confidence proxy — never labeled as real pLDDT. Provenance badges: Experimental / AFDB / Remote Fold API vs Zero-GPU Contact-Relaxed Approximation.",
  },
  {
    claim: "Combustion assays",
    text: "Heuristic chemistry ≠ flammability performance. Validate candidates with wet-lab FR assays before any materials claim. Benchmarks are correlative TGA rank-order only.",
  },
];

export function ScienceNotes() {
  return (
    <section id="science" className="science science-structured">
      <h2>Science &amp; limits</h2>
      <p className="science-lede">
        FlameGuard scores fire-retardant chemistry analogs from sequence — openly,
        offline-first, and without local GPU. Biophysics and length stay out of
        the chemistry overall so sub-scores cannot contradict each other.
      </p>

      <div className="science-grid">
        <div>
          <h3>FR chemistry weights</h3>
          <ul className="science-factors">
            {FACTORS.map((f) => (
              <li key={f.name}>
                <span className="sf-name">
                  {f.name} <em>{f.weight}</em>
                </span>
                <span className="sf-detail">{f.detail}</span>
              </li>
            ))}
          </ul>
          <p className="fine-print">
            Model <code>{MODEL_VERSION}</code> · tables{" "}
            <code>{MODEL_TABLE_HASH}</code> · app {PROVENANCE.appVersion}.{" "}
            <a href="/score">Full score mechanism</a>.
          </p>
        </div>
        <div>
          <h3>Honest limits</h3>
          <ul className="science-limits">
            {LIMITS.map((row) => (
              <li key={row.claim}>
                <strong>{row.claim}.</strong> {row.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
