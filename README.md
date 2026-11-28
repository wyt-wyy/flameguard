# FlameGuard

Heuristic fire-retardant peptide / protein design workspace.

## Features

- **Fire-retardant analysis** — paste a 1-letter sequence; get overall score, factor breakdown, and interpretation (research heuristic, not wet-lab data).
- **2D + 3D structure** — Chou–Fasman-style secondary structure plus an on-device rough Cα PDB rendered with 3Dmol.js (canvas ribbon fallback if the library fails).
- **Constrained redesign** — suggestions that raise the FR score while keeping SS identity / rough RMSD / composition distance within limits; apply back into the analyzer.

## Run locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## Build

```bash
npm run build && npm start
```

## Model limitations

Scores are chemistry analogs (aromatics, N-rich residues, char propensity, charge, hydrophobicity, Ser/Thr/Cys/Pro cues, length). Structures are propensity-based placeholders, not AlphaFold or crystallography. Do not treat outputs as LOI / UL-94 / cone-calorimetry results.
