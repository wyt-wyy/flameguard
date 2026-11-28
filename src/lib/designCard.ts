import type { FireAnalysis } from "./fireScore";
import type { Suggestion } from "./redesign";
import { codonOptimize, type CodonHost } from "./codonOptimize";
import { PROVENANCE } from "./version";
import type { AA } from "./aminoAcids";

export type DesignCard = {
  format: "flameguard-design-card";
  designId: string;
  sequence: string;
  length: number;
  mutations: { index: number; from: string; to: string }[];
  profile?: string;
  composition: FireAnalysis["elemental"];
  intumescent: FireAnalysis["intumescent"];
  score: {
    overall: number;
    grade: string;
    factors: FireAnalysis["factors"];
  };
  biophysics: FireAnalysis["biophysics"];
  uncertainty: FireAnalysis["uncertainty"];
  computeMode: FireAnalysis["computeMode"];
  codon?: ReturnType<typeof codonOptimize>;
  tradeoff?: string;
  provenance: typeof PROVENANCE & { seed: number; exportedAt: string };
};

export function buildDesignCard(opts: {
  sequence: string;
  residues: AA[];
  analysis: FireAnalysis;
  suggestion?: Suggestion;
  host?: CodonHost;
  seed?: number;
  designId?: string;
}): DesignCard {
  const seed = opts.seed ?? opts.analysis.uncertainty.seed ?? 42;
  const designId =
    opts.designId ??
    `FG-${opts.analysis.overall}-${opts.sequence.slice(0, 6)}-${seed}`;

  const codon = codonOptimize(opts.residues, opts.host ?? "ecoli", { seed });

  return {
    format: "flameguard-design-card",
    designId,
    sequence: opts.sequence,
    length: opts.residues.length,
    mutations: opts.suggestion?.mutations ?? [],
    profile: opts.suggestion?.profile,
    composition: opts.analysis.elemental,
    intumescent: opts.analysis.intumescent,
    score: {
      overall: opts.analysis.overall,
      grade: opts.analysis.grade,
      factors: opts.analysis.factors,
    },
    biophysics: opts.analysis.biophysics,
    uncertainty: opts.analysis.uncertainty,
    computeMode: opts.analysis.computeMode,
    codon,
    tradeoff: opts.suggestion?.tradeoff,
    provenance: {
      ...PROVENANCE,
      seed,
      exportedAt: new Date().toISOString(),
    },
  };
}

export function designCardToMarkdown(card: DesignCard): string {
  const mut =
    card.mutations.length === 0
      ? "_none (parent)_"
      : card.mutations.map((m) => `${m.from}${m.index + 1}${m.to}`).join(", ");
  return `# FlameGuard Design Card — ${card.designId}

| Field | Value |
|-------|-------|
| Sequence | \`${card.sequence}\` |
| Length | ${card.length} |
| Profile | ${card.profile ?? "parent"} |
| FR score | **${card.score.overall}** (grade ${card.score.grade}) |
| Confidence | ${card.uncertainty.tier} (MC ${card.uncertainty.mcLow}–${card.uncertainty.mcHigh}, seed ${card.uncertainty.seed}) |
| Mode | ${card.computeMode.label} |
| Developability | ${card.biophysics.developability}/100 |
| GRAVY / pI | ${card.biophysics.gravy.toFixed(2)} / ${card.biophysics.pI.toFixed(2)} |
| Mutations | ${mut} |

## Intumescent sub-scores
- Char-forming: ${card.intumescent.charForming.score} (raw ${card.intumescent.charForming.raw.toFixed(3)})
- Gas-phase dilution: ${card.intumescent.gasDilution.score} (N ${card.composition.massPercent.N.toFixed(2)} wt%)
- Acid/catalyst: ${card.intumescent.acidCatalyst.score} (CK2 ${card.intumescent.acidCatalyst.ck2Sites}, poly-S/T ${card.intumescent.acidCatalyst.polySTRuns}; PTM-P ${card.intumescent.acidCatalyst.ptmPhosphorylationAssumed ? "yes" : "not assumed"})

## Elemental mass %
C ${card.composition.massPercent.C.toFixed(2)} · H ${card.composition.massPercent.H.toFixed(2)} · N ${card.composition.massPercent.N.toFixed(2)} · O ${card.composition.massPercent.O.toFixed(2)} · S ${card.composition.massPercent.S.toFixed(2)}
Molar N/C ${card.composition.molarNC.toFixed(3)} · S/C ${card.composition.molarSC.toFixed(4)}

## Codon DNA (${card.codon?.host})
\`\`\`
${card.codon?.dna ?? ""}
\`\`\`
GC ${(card.codon?.gcOverall ?? 0) * 100}% · warnings: ${card.codon?.warnings.join("; ") || "none"}

## Trade-off
${card.tradeoff ?? "Parent sequence analysis."}

## Provenance
Model \`${card.provenance.modelVersion}\` · app ${card.provenance.appVersion} · seed ${card.provenance.seed} · ${card.provenance.exportedAt} · ${card.provenance.license}
`;
}

export function designCardToJson(card: DesignCard): string {
  return JSON.stringify(card, null, 2);
}
