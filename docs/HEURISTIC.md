# Reproducing the FlameGuard FR model (v2.1)

Model id: `fr-pyrolysis-v2.1` · table hash: `elemental-ciaaw-intumescent-v2.1` · license: Apache-2.0

## Pipeline

1. **Sanitize** (`src/lib/sanitize.ts`): uppercase, strip non-standard codes, clamp to **200 aa**, ≥5 residues.
2. **Exact elemental composition** (`src/lib/composition.ts`): mid-chain residue formulas + terminal H₂O → mass % C/H/N/O/S, molar N/C & S/C.
3. **Intumescent raw metrics** (`src/lib/pyrolysis.ts`): Char-Forming Potential, Gas-Phase Dilution (N wt%), Condensed-Phase Acid/Catalyst (D/E, poly-S/T, CK2; PTM-P only if marked).
4. **Factor scores** (`src/lib/fireScore.ts`): chemistry factors weighted into overall; context factors (charge, hydrophobicity, length) weight 0. Aromatic & nitrogen are **monotonic** with density.
5. **Tier-1 biophysics** (`src/lib/biophysics.ts`): GRAVY, KD windows, pI, instability, Cys/patch gates.
6. **UQ** (`src/lib/uncertainty.ts`): Monte Carlo sensitivity → High/Medium/Low.
7. **Mode badge** (`src/lib/computeMode.ts`): default `Tier 1 · Offline CPU` (zero GPU).
8. **Regime flag** (`src/lib/regime.ts`): High / Exploratory / Out of regime / Unavailable.
9. **Fold pipeline** (`src/lib/foldPipeline.ts`): optional remote RCSB/AFDB/ESMFold; else contact-relaxed Cα (`src/lib/contactRelax.ts`).

## Redesign

NSGA-II-style Pareto (`src/lib/redesign.ts`): maximize FR + developability, minimize edits; hard solubility / max-Cys constraints; return **distinct** conservative / balanced / aggressive picks with sub-score deltas and warnings.

## Wet-lab export

Codon optimize E. coli / Pichia (`src/lib/codonOptimize.ts`); Design Card JSON/Markdown (`src/lib/designCard.ts`); user assay log (`src/lib/wetlab.ts`); CLI `scripts/cli.ts`; API `POST /api/screen`.

## Benchmarks

`validation/protein_tga_loi_set.json` + `npm run benchmarks` → Spearman / Pearson / RMSE + calibration SVG under `benchmarks/` and `public/benchmarks/`.

## What is not claimed

Outputs are **not** LOI, UL-94, TGA, cone calorimetry, burnt-net, or certified flammability. Offline folds are approximations; local confidence ≠ pLDDT.

## Versioning

Bump `MODEL_VERSION` / `MODEL_TABLE_HASH` in `src/lib/version.ts` whenever equations or tables change. JSON exports and design cards embed these fields.
