# Changelog

## 0.3.0 — Scientific rigor (pyrolysis FR, biophysics, Pareto, benchmarks)

- **Pyrolysis / polymer-chemistry FR model** replaces heuristic-only tables: exact elemental mass % + molar N/C & S/C; intumescent sub-scores (char-forming, gas-phase N dilution, condensed-phase acid/catalyst with CK2 vs PTM phosphorylation distinction); raw metrics exposed.
- **Tier-1 biophysics** always on (GRAVY, KD windows, pI, instability, Cys/patch gates; SS-breaker / buried-core blocks). **Tier-2** optional CPU/API stubs; mode badge on every result. Zero GPU.
- **NSGA-II-style Pareto redesign** with conservative / balanced / aggressive FR picks, mutation breakdown, trade-off text; hard solubility / max-Cys constraints.
- **UQ**: High/Medium/Low + Monte Carlo sensitivity intervals.
- **Benchmarks**: `validation/protein_tga_loi_set.json` + `run_benchmarks.py` (Spearman, Pearson, RMSE, calibration SVG).
- **Wet-lab**: codon optimize (E. coli / Pichia), Design Cards, CLI (`scripts/cli.ts`), `POST /api/screen`.
- **Docs**: `MODEL_CARD.md`, updated `/score` + analyzer UI (sub-scores, UQ, badges). Tests for chemistry, gates, Pareto, benchmark smoke.

## 0.2.4 — Responsive layout (phone / tablet / desktop)

- Mobile nav toggle (hamburger) under ~900px; larger touch targets on chips, CTAs, and history rows.
- Results panels no longer clip on narrow viewports (`minmax(0,1fr)` + contained 2D horizontal scroll).
- 3D viewer height uses fluid clamps per breakpoint; history drawer uses `100dvh` + safe-area padding.
- Safer overflow for wet-lab table / exports / score mechanism on small screens.

## 0.2.3 — Structure visuals + expanded score factors

- **2D zoom disabled**: fixed readable viewport — no wheel / pinch / zoom buttons; no layout shift from zoom transforms.
- **AlphaFold-inspired 2D**: SS track + local confidence-proxy strip + residue coloring on the familiar blue→orange scale (honestly labeled — not AlphaFold / pLDDT).
- **Temperature control**: slider (5–95 °C) softens SS propensity, raises RMSF-like wiggle, and plots a relative-order curve — heuristic research schematic, not MD.
- **Original vs modified compare**: side-by-side 2D + 3D with mutation highlights; available from redesign “Compare structures” and after Apply.
- **`/score` factor deep-dive**: each factor shows weight %, scientific rationale, why-that-weight, honest literature themes (no fake papers), and an inline SVG diagram.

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
