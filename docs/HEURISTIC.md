# Reproducing the FlameGuard FR heuristic

Model id: `fr-heuristic-v1.2` · table hash: `aa-props-v1-kyte-doolittle-char` · license: Apache-2.0

## Pipeline

1. **Sanitize** input (`src/lib/sanitize.ts`): uppercase, strip non-standard codes / markup, clamp to **200 aa** (analyzer capacity), require ≥5 residues.
2. **Residue tables** (`src/lib/aminoAcids.ts`): hydrophobicity (Kyte–Doolittle), charge, aromatic weight, nitrogen-rich flag, char-forming index, residue mass.
3. **Factor scores** (`src/lib/fireScore.ts`), each 0–100, then weighted sum:
   - Aromatic / char precursors — 0.22
   - Nitrogen-rich dilution — 0.20
   - Char-forming potential — 0.20
   - Charge balance — 0.12
   - Hydrophobic packing — 0.10
   - Crosslink / dehydrate (C, S/T, P) — 0.10
   - Chain length fitness — 0.06
4. **Grade** from overall score (A … F).
5. **Regime flag** (`src/lib/regime.ts`): High (20–80 aa preferred sweet spot, non-extreme composition), Exploratory (12–19 or 81–200, or extreme composition), Out of regime (<12 or >200), Unavailable (<5 aa). Sequences of 200 aa are within capacity and are not rejected.

## What is not claimed

Outputs are **not** LOI, UL-94, TGA, cone calorimetry, burnt-net, AlphaFold, or ML thermostability (Tm/ΔG/ΔΔG). Structure is Chou–Fasman-style SS + local Cα geometry.

## Structure & redesign

- Secondary structure: simplified Chou–Fasman (`src/lib/secondaryStructure.ts`).
- Local confidence proxy (0–100): propensity margin × neighbor agreement, colored like AlphaFold pLDDT for familiarity only — **not** AlphaFold / real pLDDT (`src/lib/structureConfidence.ts`).
- Temperature schematic: softens ordered SS toward coil and raises an RMSF-like amplitude as T rises; relative-order curve is a teaching heuristic — **not** MD / Tm / ΔG (`src/lib/temperatureModel.ts`).
- 3D: on-device rough Cα PDB (`src/lib/pdbGenerator.ts`).
- Redesign: mutate toward FR-favorable residues under SS identity ≥ 65%, rough RMSD ≤ 7.5 Å, composition distance ≤ 0.65 (`src/lib/redesign.ts`). Side-by-side original vs modified compare highlights mutations.

## Versioning

Bump `MODEL_VERSION` / `MODEL_TABLE_HASH` in `src/lib/version.ts` whenever propensity tables or scoring weights change. JSON exports embed these fields for archival.
