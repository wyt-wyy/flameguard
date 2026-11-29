# FlameGuard

Zero-GPU fire-retardant peptide / protein design workspace — pyrolysis chemistry, biophysics gates, multi-source 3D folds, Pareto redesign, empirical benchmarks, wet-lab export.

**Live:** https://flameguard.apps.grok.bot · **License:** Apache-2.0 · **Version:** 0.4.0 · **Model:** `fr-pyrolysis-v2.1`

## Features

- **Pyrolysis FR model (v2.1)** — exact elemental mass %; intumescent sub-scores; **chemistry-only overall** (aromatic/nitrogen monotonic with char/gas — no opposing windows). Charge / hydrophobicity / length are context.
- **Multi-source 3D (zero local GPU)** — optional RCSB / AFDB / ESM Atlas; offline contact-relaxed folds with provenance badges; never labels local heuristics as real pLDDT.
- **Tier-1 biophysics (always on, offline)** — GRAVY, KD windows, pI, instability, Cys/patch gates; SS-breaker / buried-core blocks.
- **Pareto redesign** — distinct conservative / balanced / aggressive tiers; sub-score deltas; Cys & K/R warnings; Design Cards + codon DNA.
- **UQ + benchmarks** — MC confidence tiers; Spearman / Pearson / RMSE vs curated TGA literature (non-claims).
- **Wet-lab log** — user TGA/LOI/UL-94/burnt-net/cone rows in localStorage; CSV/JSON export.
- **Workspace UX** — tabbed panels (score · structure · Pareto · lab); collapsible dense text; responsive.

## Run locally

```bash
npm install
npm run dev -- --hostname 127.0.0.1 --port 3000
```

## Tests & benchmarks

```bash
npm test
npm run benchmarks:smoke
npm run benchmarks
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

Not LOI / UL-94 / cone / burnt-net replacements. Core works 100% offline without local GPU; online fold APIs are optional. Validate wet-lab before materials claims.
