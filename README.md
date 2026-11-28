# FlameGuard

Zero-GPU fire-retardant peptide / protein design workspace — pyrolysis chemistry, biophysics gates, Pareto redesign, empirical benchmarks, wet-lab export.

**Live:** https://flameguard.apps.grok.bot · **License:** Apache-2.0 · **Version:** 0.3.0 · **Model:** `fr-pyrolysis-v2.0`

## Features

- **Pyrolysis FR model** — exact elemental mass % (C/H/N/O/S) with peptide-bond water accounting; intumescent sub-scores (char-forming, gas-phase N dilution, condensed-phase acid/catalyst with CK2 vs PTM-P distinction); raw metrics + normalized scores.
- **Tier-1 biophysics (always on, offline)** — GRAVY, KD windows, pI/charge pH 7, instability index, unpaired Cys / hydrophobic-patch penalties; buried-core / SS-breaker mutation blocks.
- **Tier-2 optional** — small ESM-2 CPU or ESMFold/Atlas API adapters (never required; mode badge on every result).
- **Pareto redesign (CPU NSGA-II)** — FR chemistry · developability · minimal edits; conservative / balanced / aggressive picks with trade-off text.
- **UQ** — High/Medium/Low confidence + Monte Carlo sensitivity intervals.
- **Benchmarks** — curated TGA/LOI literature set; Spearman / Pearson / RMSE + calibration plot.
- **Wet-lab export** — codon-optimized DNA (E. coli / Pichia), Design Card JSON/Markdown, FASTA/CSV; CLI + `POST /api/screen`.
- **Structure / UX** — 2D+3D local views, temperature schematic, composition panel, transparent `/score` page.

## Run locally

```bash
npm install
npm run dev -- --hostname 127.0.0.1 --port 3000
```

## Tests & benchmarks

```bash
npm test
npm run benchmarks:smoke
python3 run_benchmarks.py
```

## CLI / API

```bash
npx tsx scripts/cli.ts screen path/to/seqs.fasta --json
npx tsx scripts/cli.ts design AEAAAKFWYHAAAAIRSTCRQYHN --host=ecoli
# POST /api/screen  { "fasta": ">a\\nAEAAA..." }
```

## Docs

- [MODEL_CARD.md](MODEL_CARD.md) — equations, assumptions, limits
- [docs/HEURISTIC.md](docs/HEURISTIC.md) — reproduction pipeline
- In-app [/score](/score) — factor weights + diagrams

## Model limitations

Not LOI / UL-94 / cone / burnt-net / AlphaFold. Core works 100% offline without GPU. Validate wet-lab before materials claims.
