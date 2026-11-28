/** Shared copy for the Score mechanism page — mirrors fireScore weights. */

export type FactorExplainer = {
  key: string;
  name: string;
  weight: number;
  weightLabel: string;
  residues: string;
  why: string;
  how: string;
};

export const SCORE_PIPELINE = [
  {
    step: "1",
    title: "Sanitize",
    detail:
      "Uppercase, strip non-standard codes / markup, clamp to 200 aa, require ≥5 residues before scoring.",
  },
  {
    step: "2",
    title: "Residue tables",
    detail:
      "Look up hydrophobicity (Kyte–Doolittle), charge, aromatic weight, nitrogen-rich flag, and char-forming index per amino acid.",
  },
  {
    step: "3",
    title: "Factor scores (0–100)",
    detail:
      "Each chemistry factor is scored against a target window or propensity mean, then clamped to 0–100.",
  },
  {
    step: "4",
    title: "Weighted sum",
    detail:
      "Overall = Σ (factor_score × weight). Weights sum to 1.0. Grade (A…F) is derived from the overall integer.",
  },
  {
    step: "5",
    title: "Regime flag",
    detail:
      "Length + composition extremes tag High / Exploratory / Out of regime / Unavailable — honesty about when the heuristic is least trustworthy.",
  },
] as const;

export const FACTOR_EXPLAINERS: FactorExplainer[] = [
  {
    key: "aromatic",
    name: "Aromatic / char precursors",
    weight: 0.22,
    weightLabel: "22%",
    residues: "F, Y, W, H (aromatic-weighted)",
    why: "Aromatic rings are classic condensed-phase fire-retardant motifs: they favor char and residual carbonaceous barriers that slow heat and mass transfer — analogous to aromatic FR additives in polymers.",
    how: "Score peaks when aromatic-weighted fraction is near ~22%; drifts away from that window lose points.",
  },
  {
    key: "nitrogen",
    name: "Nitrogen-rich dilution",
    weight: 0.2,
    weightLabel: "20%",
    residues: "R, K, H, N, Q, W",
    why: "Nitrogen-containing FR systems can release inert or diluting gases that cool the flame zone. This is a chemistry analog, not measured NOx or LOI.",
    how: "Score peaks near ~28% N-rich residue fraction.",
  },
  {
    key: "char",
    name: "Char-forming potential",
    weight: 0.2,
    weightLabel: "20%",
    residues: "Per-residue char index (fixed tables)",
    why: "Char yield is a central condensed-phase FR lever: a coherent char layer can shield the underlying material. The index aggregates residue propensities toward char-forming chemistry.",
    how: "Mean char index is mapped so higher propensity raises the 0–100 factor score.",
  },
  {
    key: "charge",
    name: "Charge balance",
    weight: 0.12,
    weightLabel: "12%",
    residues: "D/E (−), K/R/H (+)",
    why: "Mild charge aids aqueous handling and film deposition; extreme net charge or density can fight packing and cohesive coatings — important for peptide films meant as FR barriers.",
    how: "Combines net-charge balance and absolute charge density; extremes are penalized.",
  },
  {
    key: "hydrophobic",
    name: "Hydrophobic packing",
    weight: 0.1,
    weightLabel: "10%",
    residues: "Kyte–Doolittle mean across the chain",
    why: "Moderate hydrophobicity supports cohesive, amphipathic films without pure oily collapse — useful when peptides are imagined as surface coatings or binders.",
    how: "Score peaks near mean Kyte–Doolittle ≈ 0.2.",
  },
  {
    key: "crosslink",
    name: "Crosslink / dehydrate",
    weight: 0.1,
    weightLabel: "10%",
    residues: "C (disulfide), S/T (dehydration), P (rigidity)",
    why: "Disulfides and Ser/Thr dehydration chemistry are cues for cured, networked solids; Pro adds backbone rigidity. Networked chars and thermosets are recurring FR strategies.",
    how: "Weighted blend of Cys, Ser/Thr, and Pro fractions against soft targets.",
  },
  {
    key: "length",
    name: "Chain length fitness",
    weight: 0.06,
    weightLabel: "6%",
    residues: "Whole-chain length",
    why: "Very short oligomers behave more like additives than film-formers; very long chains leave the peptide sweet spot the model was tuned around. Length is a soft prior, not a hard reject (capacity is 200 aa).",
    how: "Preferred window ≈ 20–80 aa (peak near ~40); exploratory out to 200 aa still scores.",
  },
];

export const SCORE_FORMULA =
  "overall = round(0.22·aromatic + 0.20·nitrogen + 0.20·char + 0.12·charge + 0.10·hydrophobic + 0.10·crosslink + 0.06·length)";

export const SCORE_DISCLAIMER =
  "FlameGuard is a transparent residue-chemistry heuristic for exploratory design. It is not LOI, UL-94, TGA, cone calorimetry, burnt-net data, or a trained combustion model. Validate candidates in the wet lab before any materials claim.";
