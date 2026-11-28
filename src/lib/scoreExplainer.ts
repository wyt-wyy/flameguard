/** Shared copy for the Score mechanism page — mirrors fireScore weights. */

export type FactorExplainer = {
  key: string;
  name: string;
  weight: number;
  weightLabel: string;
  residues: string;
  /** Scientific rationale for FR peptide / polymer chemistry. */
  why: string;
  /** How the factor is computed in code. */
  how: string;
  /** Why this weight relative to other factors. */
  whyWeight: string;
  /** Honest literature / domain themes (not fake citations). */
  literatureThemes: string[];
  /** Short caption under the diagram. */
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
    why: "Aromatic rings are classic condensed-phase fire-retardant motifs in polymer chemistry: polycyclic and aromatic structures favor residual carbonaceous char that slows heat and mass transfer to the virgin material. In peptide terms, Phe / Tyr / Trp / His contribute ring density that this heuristic treats as char-precursor potential — an analog to aromatic FR additives and charring polymers, not a measured cone-calorimeter residue.",
    how: "Score peaks when aromatic-weighted fraction is near ~22%; drifts away from that window lose points.",
    whyWeight:
      "Highest weight (22%) because condensed-phase char barriers are repeatedly cited as a primary FR lever in polymer literature; aromatic content is the strongest single sequence-readable proxy we map to that lever. It outranks gas-phase cues slightly because char continuity often dominates late-stage heat blocking in solid films.",
    literatureThemes: [
      "Condensed-phase FR via char / carbonaceous barrier layers (polymer FR reviews)",
      "Aromatic and polycyclic structures as char precursors in thermosets and FR additives",
      "Heat / mass transfer reduction under a coherent char crust (general FR mechanism texts)",
    ],
    diagramCaption:
      "Heat drives aromatic-rich segments toward a residual char barrier that slows further pyrolysis.",
  },
  {
    key: "nitrogen",
    name: "Nitrogen-rich dilution",
    weight: 0.2,
    weightLabel: "20%",
    residues: "R, K, H, N, Q, W",
    why: "Nitrogen-containing FR systems (e.g. melamine-class additives, nitrogenous intumescent partners) are often discussed for releasing inert or diluting gases that cool and dilute the flame zone. FlameGuard maps Arg / Lys / His / Asn / Gln / Trp as an N-rich fraction analog — chemistry inspiration only, not measured NOx, ammonia yield, or LOI.",
    how: "Score peaks near ~28% N-rich residue fraction.",
    whyWeight:
      "Near-top weight (20%) because gas-phase dilution is the other major classical FR axis alongside condensed-phase char. It sits just below aromatics: both are core levers, but our sequence model already captures some N via His/Trp in the aromatic term, so nitrogen gets a large but non-dominant share.",
    literatureThemes: [
      "Nitrogen-based FR additives and intumescent systems (polymer FR surveys)",
      "Inert-gas dilution / cooling of the flame zone as a gas-phase mechanism theme",
      "Melamine and related N-rich chemistries as textbook FR examples (themes, not peptide data)",
    ],
    diagramCaption:
      "N-rich residues are treated as a proxy for diluting / cooling gas release in the flame zone.",
  },
  {
    key: "char",
    name: "Char-forming potential",
    weight: 0.2,
    weightLabel: "20%",
    residues: "Per-residue char index (fixed tables)",
    why: "Char yield is a central condensed-phase FR lever: a coherent char layer can shield the underlying polymer or film. FlameGuard assigns each amino acid a fixed char-forming index (aromatics and some heteroatom-bearing residues score higher; Gly scores low) and averages them — a transparent table lookup, not TGA residue %.",
    how: "Mean char index is mapped so higher propensity raises the 0–100 factor score.",
    whyWeight:
      "Tied with nitrogen at 20%: aromatics catch ring-specific precursor chemistry, while the char index aggregates a broader residue table (including non-aromatic char cues). Splitting condensed-phase signal across aromatic (22%) + char (20%) avoids double-counting rings while still rewarding overall char propensity.",
    literatureThemes: [
      "Char yield and protective char morphology in condensed-phase FR",
      "Intumescent and charring systems that form insulating barriers",
      "Residue / fixed-carbon themes from thermal analysis of FR materials (conceptual parallel only)",
    ],
    diagramCaption:
      "Residue char indices aggregate into a mean propensity toward a protective carbonaceous layer.",
  },
  {
    key: "charge",
    name: "Charge balance",
    weight: 0.12,
    weightLabel: "12%",
    residues: "D/E (−), K/R/H (+)",
    why: "Mild net charge supports aqueous handling, deposition, and polar interactions in peptide films; extreme net charge or charge density can fight compact packing and cohesive coatings. For an imagined FR barrier film, processability and cohesion matter as much as pure char chemistry — so charge is scored as a soft formulation prior.",
    how: "Combines net-charge balance and absolute charge density; extremes are penalized.",
    whyWeight:
      "Mid-tier (12%): important for realistic peptide handling and film cohesion, but secondary to the three condensed/gas-phase chemistry levers (aromatic, N, char) that map most directly to classical FR mechanisms.",
    literatureThemes: [
      "Polyelectrolyte and charged-peptide solubility / deposition themes",
      "Film cohesion vs extreme charge density in coating-like applications",
      "Formulation priors: processable FR candidates before assay (design heuristic, not LOI)",
    ],
    diagramCaption:
      "Mild charge favors soluble, depositable films; extremes push the score down.",
  },
  {
    key: "hydrophobic",
    name: "Hydrophobic packing",
    weight: 0.1,
    weightLabel: "10%",
    residues: "Kyte–Doolittle mean across the chain",
    why: "Moderate hydrophobicity supports cohesive, amphipathic assemblies without pure oily collapse — useful when peptides are imagined as surface coatings or binders that must wet a substrate yet still pack. Kyte–Doolittle is a standard hydropathy scale; the target window is a design prior, not a measured contact angle or burn rate.",
    how: "Score peaks near mean Kyte–Doolittle ≈ 0.2.",
    whyWeight:
      "Modest (10%): packing cohesion helps a barrier film, but hydrophobicity alone is a weak FR predictor compared with aromatic/char/N chemistry. Kept as a supporting factor so redesign does not drift into extreme greasy or hyper-polar sequences.",
    literatureThemes: [
      "Kyte–Doolittle hydropathy as a standard sequence hydrophobicity scale",
      "Amphipathic peptide / film packing themes in biomaterials design",
      "Cohesive coatings vs phase-separated oily collapse (qualitative materials intuition)",
    ],
    diagramCaption:
      "A moderate hydropathy window aims for cohesive amphipathic packing, not oily collapse.",
  },
  {
    key: "crosslink",
    name: "Crosslink / dehydrate",
    weight: 0.1,
    weightLabel: "10%",
    residues: "C (disulfide), S/T (dehydration), P (rigidity)",
    why: "Disulfide-capable Cys, dehydratable Ser/Thr, and rigid Pro are cues for cured or networked solids — paralleling thermoset and crosslinked-char strategies in FR polymer chemistry. Dehydration of hydroxyl-bearing residues is a familiar condensed-phase theme in some intumescent / charring narratives; Pro stiffens the backbone. This remains a sequence cue, not a cure schedule.",
    how: "Weighted blend of Cys, Ser/Thr, and Pro fractions against soft targets.",
    whyWeight:
      "Equal to hydrophobic packing (10%): crosslinking / dehydration can reinforce char networks, but over-weighting Cys/Ser/Thr/Pro would dominate redesigns with structural outliers. Kept as a supporting condensed-phase cue beside the stronger aromatic + char pair.",
    literatureThemes: [
      "Crosslinked and thermoset networks as FR / char-stabilizing strategies",
      "Ser/Thr dehydration and hydroxyl chemistry themes in condensed-phase FR discussions",
      "Disulfide and Pro rigidity as protein-network / backbone-stiffening cues",
    ],
    diagramCaption:
      "Cys bridges, Ser/Thr dehydration cues, and Pro rigidity sketch a path toward networked solids.",
  },
  {
    key: "length",
    name: "Chain length fitness",
    weight: 0.06,
    weightLabel: "6%",
    residues: "Whole-chain length",
    why: "Very short oligomers behave more like soluble additives than film-formers; very long chains leave the peptide sweet spot this model was tuned around (roughly 20–80 aa preferred). Length is a soft prior with analyzer capacity to 200 aa — sequences are not rejected at 200, but regime flags communicate declining trust.",
    how: "Preferred window ≈ 20–80 aa (peak near ~40); exploratory out to 200 aa still scores.",
    whyWeight:
      "Lowest weight (6%): length is a reliability / applicability prior, not a combustion mechanism. Chemistry factors should dominate the grade; length only gently nudges scores away from ultra-short or ultra-long extremes.",
    literatureThemes: [
      "Oligomer vs polymer film-forming behavior (materials design intuition)",
      "Model applicability domains: heuristics degrade outside the tuning window",
      "FlameGuard regime flags document trust, independent of the small length weight",
    ],
    diagramCaption:
      "Preferred length sits in a peptide film-former window; outside it, trust drops faster than the score.",
  },
];

export const SCORE_FORMULA =
  "overall = round(0.22·aromatic + 0.20·nitrogen + 0.20·char + 0.12·charge + 0.10·hydrophobic + 0.10·crosslink + 0.06·length)";

export const SCORE_DISCLAIMER =
  "FlameGuard is a transparent residue-chemistry heuristic for exploratory design. It is not LOI, UL-94, TGA, cone calorimetry, burnt-net data, or a trained combustion model. Literature themes below are general FR / peptide chemistry motifs — not claims that FlameGuard reproduces any specific paper or assay. Validate candidates in the wet lab before any materials claim.";
