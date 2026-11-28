# FlameGuard model card

| Field | Value |
|-------|-------|
| Model id | `fr-pyrolysis-v2.0` |
| App version | `0.3.0` |
| Table hash | `elemental-ciaaw-intumescent-v2` |
| Compute | **Zero GPU** — Tier-1 always offline CPU; Tier-2 optional CPU/API |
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

### Overall score

```
overall = round(
  0.22·char + 0.18·gasDilution + 0.15·acidCatalyst
  + 0.12·aromatic + 0.10·nitrogen + 0.08·charge
  + 0.06·hydrophobic + 0.05·crosslink + 0.04·length
)
```

Weights sum to 1.0. Physical basis: intumescent triad (char / N-gas / acid) dominates; supporting factors keep v1 UX continuity. See `docs/HEURISTIC.md` and `/score`.

## Biophysics (Tier-1 gates)

GRAVY, KD windows, pI / net charge pH 7, instability index, unpaired Cys, hydrophobic-patch penalties; block buried-core / SS-breaker mutations unless override. Hard constraints on solubility/aggregation and max Cys additions in Pareto search.

## Uncertainty

Monte Carlo residue perturbations → 90% interval + High/Medium/Low tier from regime, length, and dispersion. Epistemic sensitivity — not experimental SEM.

## Benchmarks

Curated TGA/LOI literature midpoints in `validation/protein_tga_loi_set.json`. Run:

```bash
python3 run_benchmarks.py
```

Reports Spearman ρ, Pearson r, RMSE (calibrated), and `benchmarks/calibration_plot.svg`.

## Limits

- Not LOI / UL-94 / cone / burnt-net prediction.
- Structure is Chou–Fasman + local Cα — not AlphaFold.
- Optional ESM-2 CPU / ESMFold API never required for core.
- Validation sequences are composition-representative fragments with literature-typical TGA midpoints.

## Reproducibility

Design cards embed model version, table hash, seed, mode badge, UQ interval, and codon DNA (E. coli / Pichia). CLI: `npx tsx scripts/cli.ts`. API: `POST /api/screen`.
