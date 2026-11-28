/** Shared copy for the Score mechanism page — mirrors fireScore weights (v2). */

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
    title: "Intumescent sub-scores",
    detail:
      "Char-Forming Potential, Gas-Phase Dilution (N wt%), Condensed-Phase Acid/Catalyst (D/E, poly-S/T, CK2 motifs; PTM-P only if marked).",
  },
  {
    step: "4",
    title: "Weighted sum + biophysics + UQ",
    detail:
      "Overall = Σ (factor × weight). Tier-1 biophysics gates always on. Monte Carlo sensitivity → High/Medium/Low confidence. Mode badge shows Tier-1 offline (default).",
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
    weight: 0.22,
    weightLabel: "22%",
    residues: "Aromatic fraction + char index + Cys + aromatic mass %",
    why: "Condensed-phase FR in bio-macromolecules tracks residual carbonaceous char under pyrolysis (TGA). Aromatic rings, heteroatom char propensity, and Cys crosslinking are the sequence-readable levers mapped into a single CFP index with explicit raw→score mapping — not a magic table lookup alone.",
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
    weight: 0.18,
    weightLabel: "18%",
    residues: "Elemental N mass % (all N atoms in the peptide)",
    why: "Intumescent N-partners release inert / diluting nitrogenous volatiles that cool and dilute the flame zone. Exact N wt% from elemental composition is the physical observable — not a residue-count heuristic alone.",
    how: "raw = clamp(N_wt% / 20); score = 100·raw. Molar N/C reported alongside.",
    whyWeight:
      "Second intumescent pillar (gas-phase). Slightly below char because condensed-phase barriers often dominate late-stage heat blocking in solid films.",
    literatureThemes: [
      "Nitrogen synergists in intumescent systems (melamine-class themes)",
      "Elemental N in protein EA / pyrolysis gas analysis",
      "Wool / casein high-N FR textile and coating narratives",
    ],
    diagramCaption:
      "Elemental nitrogen maps to flame-zone dilution / cooling analogs.",
  },
  {
    key: "acidCatalyst",
    name: "Condensed-phase acid / catalyst",
    weight: 0.15,
    weightLabel: "15%",
    residues: "D/E acids · poly-S/T · CK2 S/T-X-X-D/E · optional PTM-P",
    why: "Brønsted acids and dehydration chemistry catalyze condensed-phase charring. Native D/E and poly-S/T always count. CK2 motifs flag potential phospho sites but phosphate acid catalysis is credited only when PTM sites are explicitly marked — native sequence never assumes phosphorylation.",
    how: "CAC raw = 0.4·acidCue + 0.25·polyST + 0.15·ck2Cue + 0.2·ptmCue (ptmCue=0 unless marked).",
    whyWeight:
      "Third intumescent pillar. Large enough to matter for casein-like acid/Ser chemistry; capped so unmarked CK2 motifs cannot fabricate phosphate FR.",
    literatureThemes: [
      "Acid-catalyzed charring in intumescent FR (APP / acid-source themes)",
      "Ser/Thr dehydration to unsaturation under pyrolysis",
      "CK2 consensus S/T-X-X-D/E (Pinna & Meggio) as phospho-site grammar — not automatic PTM",
    ],
    diagramCaption:
      "Native acids and poly-S/T dehydration; phosphate only if PTM-marked.",
  },
  {
    key: "aromatic",
    name: "Aromatic / char precursors",
    weight: 0.12,
    weightLabel: "12%",
    residues: "F, Y, W, H (aromatic-weighted)",
    why: "Supporting window on aromatic-weighted fraction (continuity with v1 UX) alongside the primary CFP index.",
    how: "Peaks near ~22% aromatic-weighted fraction.",
    whyWeight: "Supporting condensed-phase cue; primary aromatic signal now lives in CFP (22%).",
    literatureThemes: [
      "Aromatic char precursors in polymer FR",
      "Ring density vs TGA residue (ordinal)",
    ],
    diagramCaption: "Aromatic-weighted fraction as a supporting char-precursor window.",
  },
  {
    key: "nitrogen",
    name: "Nitrogen-rich motifs",
    weight: 0.1,
    weightLabel: "10%",
    residues: "R, K, H, N, Q, W",
    why: "Residue-class N-rich motifs complement exact N wt% (gasDilution) with sequence-pattern readability.",
    how: "Peaks near ~28% N-rich residue fraction.",
    whyWeight: "Supporting gas-phase cue under the elemental N sub-score.",
    literatureThemes: [
      "N-rich side chains as FR motif language",
      "Complement to elemental N mass %",
    ],
    diagramCaption: "N-rich residue motifs as a readable gas-phase companion signal.",
  },
  {
    key: "charge",
    name: "Charge balance",
    weight: 0.08,
    weightLabel: "8%",
    residues: "D/E (−), K/R/H (+)",
    why: "Mild charge aids solubility and film deposition; extremes hurt packing.",
    how: "Balance of net charge and charge density.",
    whyWeight: "Formulation prior — secondary to intumescent chemistry.",
    literatureThemes: ["Polyelectrolyte solubility / deposition themes"],
    diagramCaption: "Mild charge favors processable films.",
  },
  {
    key: "hydrophobic",
    name: "Hydrophobic packing",
    weight: 0.06,
    weightLabel: "6%",
    residues: "Kyte–Doolittle mean",
    why: "Moderate hydrophobicity supports cohesive amphipathic films.",
    how: "Peaks near mean KD ≈ 0.2.",
    whyWeight: "Supporting packing prior; aggregation hard-gated in biophysics.",
    literatureThemes: ["Kyte–Doolittle 1982 hydropathy"],
    diagramCaption: "Moderate hydropathy for cohesive packing.",
  },
  {
    key: "crosslink",
    name: "Crosslink / dehydrate",
    weight: 0.05,
    weightLabel: "5%",
    residues: "C, S/T, P",
    why: "Cys / Ser-Thr / Pro cues for networked solids (supporting).",
    how: "Weighted Cys, Ser/Thr, Pro fractions.",
    whyWeight: "Supporting; primary dehydration/acid chemistry is in CAC.",
    literatureThemes: ["Crosslinked char networks; Ser/Thr dehydration"],
    diagramCaption: "Cys bridges and Ser/Thr dehydration as network cues.",
  },
  {
    key: "length",
    name: "Chain length fitness",
    weight: 0.04,
    weightLabel: "4%",
    residues: "Whole-chain length",
    why: "Soft prior for peptide film-former window (~20–80 aa); capacity 200.",
    how: "Peak near ~40 aa; exploratory to 200.",
    whyWeight: "Reliability prior — chemistry should dominate.",
    literatureThemes: ["Model applicability domains"],
    diagramCaption: "Preferred peptide length window with honest regime flags.",
  },
];

export const SCORE_FORMULA =
  "overall = round(0.22·char + 0.18·gasDilution + 0.15·acidCatalyst + 0.12·aromatic + 0.10·nitrogen + 0.08·charge + 0.06·hydrophobic + 0.05·crosslink + 0.04·length)";

export const SCORE_DISCLAIMER =
  "FlameGuard v2 is a transparent pyrolysis / polymer-chemistry model with Tier-1 biophysics and Monte Carlo UQ. It is not LOI, UL-94, TGA, cone calorimetry, or burnt-net data. Benchmarks report correlative rank vs literature TGA char midpoints — validate candidates in the wet lab before any materials claim. Zero GPU; core works 100% offline.";
