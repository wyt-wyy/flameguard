"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { analyzeFireRetardancy } from "@/lib/fireScore";
import { translateDnaToProtein } from "@/lib/dna";
import { saveHistoryEntry, type HistoryEntry } from "@/lib/history";
import { predictSecondary } from "@/lib/secondaryStructure";
import { suggestRedesigns } from "@/lib/redesign";
import { MAX_LEN, sanitizeSequence } from "@/lib/sanitize";
import {
  TEMP_REF_C,
  snapshotAtTemperature,
} from "@/lib/temperatureModel";
import { ScorePanel } from "./ScorePanel";
import { Structure2D } from "./Structure2D";
import { Structure3D } from "./Structure3D";
import { StructureCompare } from "./StructureCompare";
import { TemperatureControl } from "./TemperatureControl";
import { RedesignPanel } from "./RedesignPanel";
import { ExportBar } from "./ExportBar";
import { CompositionPanel } from "./CompositionPanel";
import { HistorySidebar } from "./HistorySidebar";

const EXAMPLES = [
  {
    name: "FR-leaning scaffold",
    // Mixed helix + strand cues so the 3D demo is not a flat line
    seq: "AEAAAKFWYHAAAAIRSTCRQYHN",
  },
  {
    name: "Helical amphipathic",
    seq: "AEALAEALAEALAEALAEAL",
  },
  {
    name: "Glycine-rich soft",
    seq: "GGSGGSGGSGGSGGSGGSGG",
  },
];

type InputMode = "protein" | "dna";

export function Analyzer() {
  const [raw, setRaw] = useState(EXAMPLES[0].seq);
  const [mode, setMode] = useState<InputMode>("protein");
  const [dnaNote, setDnaNote] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);
  const [saveFlash, setSaveFlash] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [temperatureC, setTemperatureC] = useState(TEMP_REF_C);
  const [comparePair, setComparePair] = useState<{
    original: string;
    modified: string;
  } | null>(null);

  const sanitized = useMemo(() => sanitizeSequence(raw), [raw]);
  const baseSs = useMemo(
    () => predictSecondary(sanitized.cleaned),
    [sanitized.cleaned],
  );
  const tempSnap = useMemo(
    () =>
      sanitized.cleaned.length
        ? snapshotAtTemperature(sanitized.cleaned, temperatureC, baseSs)
        : null,
    [sanitized.cleaned, temperatureC, baseSs],
  );
  const ss = tempSnap?.ss ?? baseSs;
  const analysis = useMemo(
    () =>
      sanitized.cleaned.length
        ? analyzeFireRetardancy(sanitized.cleaned)
        : null,
    [sanitized.cleaned],
  );
  const suggestions = useMemo(
    () =>
      sanitized.valid ? suggestRedesigns(sanitized.cleaned, 4) : [],
    [sanitized.cleaned, sanitized.valid],
  );

  useEffect(() => {
    if (!saveFlash) return;
    const t = window.setTimeout(() => setSaveFlash(null), 2200);
    return () => window.clearTimeout(t);
  }, [saveFlash]);

  useEffect(() => {
    if (!historyOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [historyOpen]);

  function applySequence(seq: string, from: "example" | "redesign" | "history" = "example") {
    const previous = sanitized.sequence;
    startTransition(() => {
      setMode("protein");
      setDnaNote(null);
      setRaw(seq);
      if (from === "redesign" && previous && previous !== seq) {
        setComparePair({ original: previous, modified: seq });
      } else if (from !== "redesign") {
        setComparePair(null);
      }
    });
    requestAnimationFrame(() => {
      const target =
        from === "redesign"
          ? document.getElementById("structure-compare") ??
            document.getElementById("fr-score")
          : document.getElementById("results") ?? document.getElementById("workspace");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function compareSuggestion(seq: string) {
    if (!sanitized.sequence) return;
    setComparePair({ original: sanitized.sequence, modified: seq });
    requestAnimationFrame(() => {
      document.getElementById("structure-compare")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function handleTranslateDna() {
    const result = translateDnaToProtein(raw);
    if (!result.ok) {
      setDnaNote(result.warnings.join(" ") || "Could not translate DNA.");
      return;
    }
    setDnaNote(
      `${result.frameNote} · ${result.dnaLength} bp → ${result.protein.length} aa` +
        (result.warnings.length ? ` · ${result.warnings.join(" ")}` : ""),
    );
    startTransition(() => {
      setMode("protein");
      setRaw(result.protein);
    });
    requestAnimationFrame(() => {
      document.getElementById("results")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function handleSaveRun() {
    if (!sanitized.cleaned.length) return;
    const label =
      sanitized.sequence.length > 18
        ? `${sanitized.sequence.slice(0, 16)}…`
        : sanitized.sequence;
    saveHistoryEntry({
      label: analysis
        ? `${label} · ${analysis.overall}`
        : label,
      sequence: sanitized.sequence,
      score: analysis?.overall ?? null,
      grade: analysis?.grade ?? null,
      regime: analysis?.regime.level ?? null,
    });
    setHistoryKey((k) => k + 1);
    setSaveFlash("Saved to local history");
  }

  function handleOpenHistory(entry: HistoryEntry) {
    applySequence(entry.sequence, "history");
    setHistoryOpen(false);
  }

  return (
    <section id="workspace" className="workspace">
      <div className="workspace-head">
        <div className="workspace-head-row">
          <div>
            <h2>Sequence workspace</h2>
            <p>
              Paste a protein or DNA sequence. Analysis, structure, composition,
              and redesign all run from the same input.
            </p>
          </div>
          <div className="workspace-tools">
            <button
              type="button"
              className="chip-btn"
              onClick={() => setHistoryOpen(true)}
            >
              History
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={handleSaveRun}
              disabled={!sanitized.cleaned.length}
            >
              Save run
            </button>
          </div>
        </div>
        {saveFlash && <p className="save-flash" role="status">{saveFlash}</p>}
      </div>

      <HistorySidebar
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onOpen={handleOpenHistory}
        refreshKey={historyKey}
      />
      {historyOpen && (
        <button
          type="button"
          className="history-backdrop"
          aria-label="Close history"
          onClick={() => setHistoryOpen(false)}
        />
      )}

      <div className="input-block">
        <div className="mode-toggle" role="group" aria-label="Input type">
          <button
            type="button"
            className={mode === "protein" ? "chip-btn is-active" : "chip-btn"}
            onClick={() => setMode("protein")}
          >
            Protein
          </button>
          <button
            type="button"
            className={mode === "dna" ? "chip-btn is-active" : "chip-btn"}
            onClick={() => setMode("dna")}
          >
            DNA → protein
          </button>
        </div>

        <label htmlFor="seq-input">
          {mode === "protein" ? "Amino-acid sequence" : "DNA sequence (A/C/G/T or U)"}
        </label>
        <textarea
          id="seq-input"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          rows={4}
          placeholder={
            mode === "protein"
              ? "e.g. AEAAAKFWYHAAAAIRSTCRQYHN"
              : "Paste coding DNA; longest ORF across 6 frames is translated"
          }
        />
        <div className="input-meta">
          {mode === "protein" ? (
            <span>
              {sanitized.cleaned.length} / {MAX_LEN} residues
              {sanitized.truncated ? " (truncated)" : ""}
            </span>
          ) : (
            <span>
              {(raw.toUpperCase().replace(/[^ACGTU]/g, "").length)} DNA bases
              (pre-translate)
            </span>
          )}
          {sanitized.warnings.map((w) => (
            <span key={w} className="warn">
              {w}
            </span>
          ))}
          {dnaNote && <span className="dna-note">{dnaNote}</span>}
        </div>

        <div className="example-row">
          {mode === "dna" ? (
            <button
              type="button"
              className="btn-apply"
              onClick={handleTranslateDna}
            >
              Translate longest ORF
            </button>
          ) : null}
          {EXAMPLES.map((ex) => (
            <button
              key={ex.name}
              type="button"
              className="chip-btn"
              onClick={() => applySequence(ex.seq, "example")}
            >
              {ex.name}
            </button>
          ))}
        </div>
      </div>

      {!sanitized.valid && mode === "protein" && (
        <p className="gate-msg">
          Enter at least 5 standard amino acids (A C D E F G H I K L M N P Q R S
          T V W Y) to unlock scoring and redesign — or switch to DNA → protein.
        </p>
      )}

      {sanitized.valid && analysis && (
        <div
          id="results"
          className={`results ${pending ? "is-pending" : ""}`}
        >
          <article id="fr-score" className="panel panel-score">
            <header className="panel-header-row">
              <div>
                <h3>Fire-retardant analysis</h3>
                <p>
                  Pyrolysis / intumescent chemistry with biophysics gates, UQ, and
                  mode badges (zero-GPU Tier-1 offline by default).
                </p>
              </div>
              <ExportBar
                sequence={sanitized.sequence}
                residues={sanitized.cleaned}
                ss={ss}
                analysis={analysis}
              />
            </header>
            <ScorePanel analysis={analysis} />
          </article>

          <article className="panel panel-composition">
            <header>
              <h3>Composition</h3>
              <p>
                Elemental C/H/N/O/S estimate and aromatic / N-rich mass share.
              </p>
            </header>
            <CompositionPanel residues={sanitized.cleaned} />
          </article>

          <article className="panel panel-structure">
            <header>
              <h3>Structure · 2D &amp; 3D</h3>
              <p>
                AlphaFold-inspired 2D schematic (local confidence proxy),
                temperature exploration, and interactive rough fold
                (offline-capable).
              </p>
            </header>
            {tempSnap && (
              <TemperatureControl
                temperatureC={temperatureC}
                onChange={setTemperatureC}
                residues={sanitized.cleaned}
                baseSs={baseSs}
                snapshot={tempSnap}
              />
            )}
            <Structure2D
              sequence={sanitized.sequence}
              ss={ss}
              confidence={tempSnap?.confidence ?? []}
              rmsf={tempSnap?.rmsf}
            />
            <Structure3D sequence={sanitized.cleaned} ss={ss} />
            {comparePair && (
              <div id="structure-compare">
                <StructureCompare
                  original={comparePair.original}
                  modified={comparePair.modified}
                  temperatureC={temperatureC}
                  onClear={() => setComparePair(null)}
                />
              </div>
            )}
          </article>

          <article className="panel panel-redesign">
            <header>
              <h3>Pareto redesign</h3>
              <p>
                NSGA-II style frontier: FR chemistry · developability · minimal
                edits. Compare opens a side-by-side structure view.
              </p>
            </header>
            <RedesignPanel
              original={sanitized.sequence}
              baseScore={analysis.overall}
              suggestions={suggestions}
              onApply={(seq) => applySequence(seq, "redesign")}
              onCompare={compareSuggestion}
            />
          </article>
        </div>
      )}
    </section>
  );
}
