# FlameGuard

Heuristic fire-retardant peptide / protein design workspace.

**Live:** https://flameguard.apps.grok.bot · **License:** Apache-2.0 · **Version:** 0.2.3

## Features

- **Fire-retardant analysis** — paste protein (or DNA → longest ORF, up to **200 aa** capacity); get overall score, grade, **regime / reliability flag**, factor breakdown, and interpretation (research heuristic, not wet-lab data). Preferred length window ≈ 20–80 aa; longer sequences through 200 remain Exploratory rather than rejected.
- **Score mechanism** — dedicated `/score` page with pipeline, formula, factor weights, scientific rationale, why-that-weight, honest literature themes, and inline SVG diagrams per factor.
- **Composition** — elemental C/H/N/O/S estimate plus aromatic / N-rich mass share.
- **2D + 3D structure** — AlphaFold-inspired fixed 2D schematic (local confidence proxy; zoom disabled), temperature stability slider (heuristic, not MD), original vs modified compare, plus interactive Cα viewer (3Dmol.js with canvas ribbon fallback; offline-capable).
- **Constrained redesign** — suggestions that raise the FR score under SS identity / rough RMSD / composition limits; apply or compare side-by-side; copy WT→mut labels.
- **Exports** — one-click FASTA, rough Cα PDB, and JSON score bundle (with provenance).
- **Local history** — save / reopen / pin / delete runs in browser `localStorage` (no accounts).
- **Science & limits** — in-app trusted regimes, factor definitions, packaging / provenance.
- **Wet-lab block** — empty results table + schema sample ready for real assays (external literature cited separately).

## Run locally

```bash
npm install
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## Build

```bash
npm run build && npm start
```

## Reproducing the heuristic

See [docs/HEURISTIC.md](docs/HEURISTIC.md) or the in-app [/score](http://127.0.0.1:3000/score) page. Propensity tables live in `src/lib/aminoAcids.ts`; scoring in `src/lib/fireScore.ts`.

## Model limitations

Scores are chemistry analogs (aromatics, N-rich residues, char propensity, charge, hydrophobicity, Ser/Thr/Cys/Pro cues, length). Structures are propensity-based placeholders, not AlphaFold or crystallography. Do not treat outputs as LOI / UL-94 / cone-calorimetry / burnt-net results.
