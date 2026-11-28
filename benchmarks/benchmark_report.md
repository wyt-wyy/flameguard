# FlameGuard benchmark report

- Entries: **10**
- Spearman ρ (FR proxy vs TGA char): **0.463**
- Pearson r: **0.592**
- RMSE (linear-calibrated proxy→TGA wt%): **5.38**
- Fit: TGA ≈ 3.30 + 0.369 × proxy
- Plot: `benchmarks/calibration_plot.svg`

| id | TGA char% | FR proxy | N wt% |
|----|-----------|----------|-------|
| casein-alpha-s1-frag | 28.0 | 57 | 16.156 |
| wool-keratin-frag | 32.0 | 54 | 16.613 |
| silk-fibroin-frag | 22.0 | 41 | 19.704 |
| soy-protein-frag | 24.0 | 51 | 17.764 |
| wheat-gluten-frag | 23.0 | 48 | 18.145 |
| bsa-frag | 18.0 | 59 | 16.422 |
| lysozyme-hewl | 17.0 | 54 | 18.887 |
| collagen-gelatin-frag | 20.0 | 37 | 19.325 |
| glycine-soft-control | 8.0 | 37 | 20.903 |
| aromatic-fr-leaning | 30.0 | 74 | 18.855 |

Citations live in `validation/protein_tga_loi_set.json`. This is ordinal / correlative validation — not a claim of LOI prediction.
