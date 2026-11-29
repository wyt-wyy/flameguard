# FlameGuard model card

| Field | Value |
|-------|-------|
| Model id | `fr-pyrolysis-v2.1` |
| App version | `0.4.0` |
| Table hash | `elemental-ciaaw-intumescent-v2.1` |
| Compute | **Zero local GPU** — Tier-1 always offline CPU; optional online fold APIs; Tier-2 optional CPU/API |
| License | Apache-2.0 |

## Intended use

Exploratory fire-retardant (FR) peptide / protein **chemistry triage** and wet-lab export packaging. Not a certified flammability predictor.

## Equations (Tier-1)

### Elemental composition

Mid-chain residue formulas (dehydrated) + terminal H₂O (+2 H, +1 O):

\[
\%E = 100 \cdot \frac{n_E \, m_E}{\sum_{E'} n_{E'} m_{E'}}
\]

with CIAAW atomic weights. Also report molar \(N/C\) and \(S/C\).

### Intumescent sub-scores

**Char-Forming Potential (raw ∈ [0,1])**

\[
\mathrm{CFP} = \mathrm{clamp}\!\Big(
0.35\frac{f_\mathrm{arom}}{0.28}+
0.35\frac{\bar c}{0.7}+
0.15\,\mathrm{clamp}(f_\mathrm{Cys}/0.1)+
0.15\frac{w_\mathrm{arom}}{0.35}
\Big)
\]

**Gas-Phase Dilution**

\[
\mathrm{GPD}=\mathrm{clamp}(N_\mathrm{wt\%}/20)
\]

**Condensed-Phase Acid/Catalyst**

\[
\mathrm{CAC}=0.4\,a + 0.25\,p + 0.15\,k + 0.2\,t
\]

where \(a\) = acidic (D/E) cue, \(p\) = poly-S/T runs, \(k\) = CK2 motif density cue, \(t\) = **PTM phospho credit (0 unless marked)**.

### Overall score (chemistry only)

```
overall = round(
  0.28·char + 0.22·gasDilution + 0.18·acidCatalyst
  + 0.14·aromatic + 0.12·nitrogen + 0.06·crosslink
)
```

Weights sum to 1.0. **Aromatic** and **nitrogen** factors are monotonic with density (aligned with CFP / gas-N) — no opposing sweet-spot windows. Charge, hydrophobicity, and length are **context** (weight 0) and shown separately from FR chemistry. Biophysics / developability are gated outside the overall.

## Structure (zero local GPU)

1. Optional online: RCSB (experimental), AFDB (UniProt), or ESM Atlas ESMFold → real PDB + genuine pLDDT when applicable.
2. Offline fallback: contact-map-guided spring + excluded-volume Cα relaxation (SS blocks, hydrophobic contacts, peptide geometry, steric repulsion).
3. Provenance badges: Experimental / AFDB / Remote Fold API vs Zero-GPU Contact-Relaxed Approximation.
4. Local confidence proxies are **never** labeled as real pLDDT.

## Biophysics (Tier-1 gates)

GRAVY, KD windows, pI / net charge pH 7, instability index, unpaired Cys, hydrophobic-patch penalties; block buried-core / SS-breaker mutations unless override. Hard constraints on solubility/aggregation and max Cys additions in Pareto search.

## Uncertainty

Monte Carlo residue perturbations → 90% interval + High/Medium/Low tier from regime, length, and dispersion. Epistemic sensitivity — not experimental SEM.

## Benchmarks

Curated TGA/LOI literature midpoints in `validation/protein_tga_loi_set.json`. Run:

```bash
npm run benchmarks
```

Reports Spearman ρ, Pearson r, calibrated RMSE, and a calibration SVG. **Non-claims:** correlative TGA rank-order only — not LOI / UL-94 / cone replacements.

## Redesign & wet-lab

NSGA-II-style Pareto with distinct conservative / balanced / aggressive tiers, per-sub-score deltas, free-Cys and K/R-loss warnings, Design Cards + codon DNA, user wet-lab log (localStorage, CSV/JSON).
