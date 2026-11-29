/** Shared copy for the Score mechanism page — mirrors fireScore weights (v2.1). */

export type FactorExplainer = {
  key: string;
  name: string;
  weight: number;
  weightLabel: string;
  residues: string;
  why: string;
  how: string;
  whyWeight: string;
  literatureThemes: string[];
  diagramCaption: string;
  /** chemistry enters overall; context is displayed only */
  group: "chemistry" | "context";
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
    title: "Exact elemental composition",
    detail:
      "Mid-chain residue formulas + terminal H₂O → mass % C/H/N/O/S and molar N/C, S/C (CIAAW atomic weights).",
  },
  {
    step: "3",
    title: "Intumescent + FR chemistry",
    detail:
      "Char-Forming Potential, Gas-Phase Dilution (N wt%), Acid/Catalyst, plus monotonic aromatic & N-motif & crosslink factors — no opposing sweet-spot windows.",
  },
  {
    step: "4",
    title: "Chemistry overall + biophysics + UQ",
    detail:
      "Overall = Σ (chemistry factor × weight). Charge / hydrophobicity / length are context only. Tier-1 biophysics gates always on. Monte Carlo → High/Medium/Low. Zero local GPU.",
  },
  {
    step: "5",
    title: "Regime flag",
    detail:
      "Length + composition extremes tag High / Exploratory / Out of regime / Unavailable.",
  },
] as const;

export const FACTOR_EXPLAINERS: FactorExplainer[] = [
  {
    key: "char",
    name: "Char-forming potential",
    weight: 0.28,
    weightLabel: "28%",
    group: "chemistry",
    residues: "Aromatic fraction + char index + Cys + aromatic mass %",
    why: "Condensed-phase FR in bio-macromolecules tracks residual carbonaceous char under pyrolysis (TGA). Aromatic rings, heteroatom char propensity, and Cys crosslinking are the sequence-readable levers mapped into a single CFP index.",
    how: "CFP raw = 0.35·(aromatic/0.28) + 0.35·(charMean/0.7) + 0.15·clamp(cysFrac/0.1) + 0.15·(aromaticMass%/35); score = normalize(raw).",
    whyWeight:
      "Highest weight: protective char is the primary condensed-phase FR mechanism in protein / intumescent literature.",
    literatureThemes: [
      "Protein / bio-macromolecule TGA residual char (casein, keratin, silk)",
      "Alongi et al. casein / whey as green intumescent partners",
      "Condensed-phase char barrier morphology in polymer FR reviews",
    ],
    diagramCaption:
      "Heat drives aromatic- and Cys-rich segments toward a residual char barrier.",
  },
  {
    key: "gasDilution",
    name: "Gas-phase dilution (N)",
    weight: 0.22,
    weightLabel: "22%",
    group: "chemistry",
    residues: "Elemental N mass % (all N atoms in the peptide)",
    why: "Intumescent N-partners release inert / diluting nitrogenous volatiles that cool and dilute the flame zone. Exact N wt% from elemental composition is the physical observable.",
    how: "raw = clamp(N_wt% / 20); score = 100·raw. Molar N/C reported alongside.",
    whyWeight:
      "Second intumescent pillar (gas-phase). Slightly below char because condensed-phase barriers often dominate late-stage heat blocking.",
    literatureThemes: [
      "Nitrogen synergists in intumescent systems (melamine-class themes)",
      "Elemental N in protein EA / pyrolysis gas analysis",
    ],
    diagramCaption: "Nitrogen-rich volatiles dilute the flame zone.",
  },
  {
    key: "acidCatalyst",
    name: "Condensed-phase acid / catalyst",
    weight: 0.18,
    weightLabel: "18%",
    group: "chemistry",
    residues: "D/E acids, poly-S/T runs, CK2 S/T-X-X-D/E (PTM-P only if marked)",
    why: "Acid sources promote dehydration / charring in intumescent systems. Native Brønsted acids and poly-Ser/Thr dehydration cues are sequence-native; phosphorylation is never assumed.",
    how: "CAC = 0.4·acidCue + 0.25·polyST + 0.15·CK2 + 0.2·PTM (0 unless marked).",
    whyWeight: "Third intumescent pillar — condensed-phase catalysis.",
    literatureThemes: [
      "Intumescent acid sources / dehydrating agents",
      "CK2 consensus motifs as potential phospho sites (not assumed)",
    ],
    diagramCaption: "Acid / dehydration cues steer condensed-phase chemistry.",
  },
  {
    key: "aromatic",
    name: "Aromatic / char precursors",
    weight: 0.14,
    weightLabel: "14%",
    group: "chemistry",
    residues: "F, Y, W, H (aromatic-weighted fraction)",
    why: "Monotonic with aromatic density — aligned with CFP so high-aromatic sequences cannot score low on aromatic while high on char (v2.0 window bug fixed in v2.1).",
    how: "score = 100 · clamp(aromaticFraction / 0.32).",
    whyWeight: "Supporting chemistry that must stay consistent with char-forming.",
    literatureThemes: [
      "Aromatic char precursors in polymer / protein pyrolysis",
    ],
    diagramCaption: "Aromatic rings feed char; score rises with density.",
  },
  {
    key: "nitrogen",
    name: "Nitrogen-rich motifs",
    weight: 0.12,
    weightLabel: "12%",
    group: "chemistry",
    residues: "R, K, H, N, Q, W",
    why: "Monotonic N-rich motif density — consistent with gas-phase N dilution (no opposing window).",
    how: "score = 100 · clamp(nitrogenFraction / 0.4).",
    whyWeight: "Motif-level complement to elemental N wt%.",
    literatureThemes: ["N-rich side chains in gas-phase FR themes"],
    diagramCaption: "N-rich motifs support gas-phase dilution chemistry.",
  },
  {
    key: "crosslink",
    name: "Crosslink / dehydrate",
    weight: 0.06,
    weightLabel: "6%",
    group: "chemistry",
    residues: "C, S/T, P",
    why: "Cys crosslinking and Ser/Thr dehydration / Pro kinks modulate condensed-phase network formation.",
    how: "Weighted Cys / Ser-Thr / Pro fractions.",
    whyWeight: "Supporting condensed-phase cue at lower weight.",
    literatureThemes: ["Cys networks; Ser/Thr dehydration in char literature"],
    diagramCaption: "Crosslink and dehydrate residues reinforce char networks.",
  },
  {
    key: "charge",
    name: "Charge balance (context)",
    weight: 0,
    weightLabel: "context",
    group: "context",
    residues: "D, E, K, R, H + termini",
    why: "Developability / solubility cue — reported separately so it cannot dilute or contradict FR chemistry overall.",
    how: "Balance of net charge vs charge density; weight = 0 in overall.",
    whyWeight: "Not part of FR chemistry overall (v2.1).",
    literatureThemes: ["Protein developability / charge heuristics"],
    diagramCaption: "Charge is a developability context metric.",
  },
  {
    key: "hydrophobic",
    name: "Hydrophobic packing (context)",
    weight: 0,
    weightLabel: "context",
    group: "context",
    residues: "Kyte–Doolittle mean",
    why: "Packing / aggregation context for wet-lab expression — not FR chemistry.",
    how: "Distance from mild hydrophilicity target; weight = 0 in overall.",
    whyWeight: "Not part of FR chemistry overall (v2.1).",
    literatureThemes: ["Kyte–Doolittle; aggregation risk themes"],
    diagramCaption: "Hydrophobicity is a biophysics context metric.",
  },
  {
    key: "length",
    name: "Chain length fitness (context)",
    weight: 0,
    weightLabel: "context",
    group: "context",
    residues: "Sequence length",
    why: "Regime / capacity cue (preferred 20–80 aa). Handled by regime flags and biophysics — not mixed into FR chemistry.",
    how: "Soft peak near ~40 aa; weight = 0 in overall.",
    whyWeight: "Not part of FR chemistry overall (v2.1).",
    literatureThemes: ["Peptide length windows for exploratory design"],
    diagramCaption: "Length fitness is a regime context metric.",
  },
];

export const SCORE_FORMULA =
  "overall = round(0.28·char + 0.22·gasDilution + 0.18·acidCatalyst + 0.14·aromatic + 0.12·nitrogen + 0.06·crosslink)  // chemistry only; charge/hydrophobic/length are context";

export const OVERALL_FORMULA = SCORE_FORMULA;

export const SCORE_DISCLAIMER =
  "FlameGuard v2.1 is a transparent pyrolysis / polymer-chemistry model with Tier-1 biophysics and Monte Carlo UQ. Overall is FR chemistry only — charge, hydrophobicity, and length are context. It is not LOI, UL-94, TGA, cone calorimetry, or burnt-net data. Benchmarks report correlative rank vs literature TGA char midpoints — validate candidates in the wet lab. Zero local GPU; core works 100% offline; remote fold APIs are optional.";
