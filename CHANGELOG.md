# Changelog

## 0.2.2 — Structure UX + score mechanism

- **3D viewer**: taller stage, init only after host has size (no `display:none` collapse), ResizeObserver, SS-colored stick/sphere backbone, orbit/zoom with spin pause, loading/empty/reset.
- **2D schematic**: fixed viewport, CSS-transform zoom/pan (cursor-anchored, throttled wheel), tooltips + scale-aware labels, zoom state retained across light edits.
- **Score mechanism** page at `/score` with pipeline, formula, factor weights, and chemistry rationale; nav + links from Science & analyzer.

## 0.2.1 — Sequence capacity 200 aa

- Analyzer capacity raised to **200 residues** end-to-end (sanitize clamp, DNA ORF warning, UI meta).
- Regime / reliability: preferred sweet spot remains **20–80 aa**; **12–19** and **81–200** are Exploratory; out-of-regime only below 12 or above 200 (200 is allowed, not rejected).
- Docs: Science & limits, `docs/HEURISTIC.md`, README capacity notes.

## 0.2.0 — iGEM maturity upgrades

- Structured in-app **Science & limits** (factor definitions, trusted regimes, non-claims).
- **Reliability flags** on scores: High / Exploratory / Out of regime / Unavailable.
- **Exports**: FASTA, rough Cα PDB, JSON score bundle with provenance.
- **Local session history** (localStorage): save / reopen / pin / delete.
- **Composition panel**: elemental C/H/N/O/S + aromatic / N-rich mass share.
- **DNA → protein** input (longest ORF, 6 frames).
- **Wet-lab results** block with empty state + schema sample; external Alp assay cited only as literature.
- Open packaging: Apache-2.0 `LICENSE`, heuristic provenance (`docs/HEURISTIC.md`), version stamps in UI/footer.
- Redesign mutation cards: rank labels + copy-friendly WT→mut chips.

## 0.1.0 — Initial FlameGuard workspace

- Heuristic FR score, 2D/3D structure, constrained redesign, brand-first hero.
