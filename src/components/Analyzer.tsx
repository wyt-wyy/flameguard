"use client";

import { useMemo, useState, useTransition } from "react";
import { analyzeFireRetardancy } from "@/lib/fireScore";
import { predictSecondary } from "@/lib/secondaryStructure";
import { suggestRedesigns } from "@/lib/redesign";
import { sanitizeSequence } from "@/lib/sanitize";
import { ScorePanel } from "./ScorePanel";
import { Structure2D } from "./Structure2D";
import { Structure3D } from "./Structure3D";
import { RedesignPanel } from "./RedesignPanel";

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

export function Analyzer() {
  const [raw, setRaw] = useState(EXAMPLES[0].seq);
  const [pending, startTransition] = useTransition();

  const sanitized = useMemo(() => sanitizeSequence(raw), [raw]);
  const ss = useMemo(
    () => predictSecondary(sanitized.cleaned),
    [sanitized.cleaned],
  );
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

  function applySequence(seq: string, from: "example" | "redesign" = "example") {
    startTransition(() => setRaw(seq));
    // Examples: jump to results. Redesign apply: keep score in view (not jump to page top).
    requestAnimationFrame(() => {
      const target =
        from === "redesign"
          ? document.getElementById("fr-score")
          : document.getElementById("results");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <section id="workspace" className="workspace">
      <div className="workspace-head">
        <h2>Sequence workspace</h2>
        <p>
          Paste a one-letter amino-acid sequence. Analysis, structure, and
          redesign all run from the same input.
        </p>
      </div>

      <div className="input-block">
        <label htmlFor="seq-input">Amino-acid sequence</label>
        <textarea
          id="seq-input"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          rows={4}
          placeholder="e.g. AEAAAKFWYHAAAAIRSTCRQYHN"
        />
        <div className="input-meta">
          <span>
            {sanitized.cleaned.length} residues
            {sanitized.truncated ? " (truncated)" : ""}
          </span>
          {sanitized.warnings.map((w) => (
            <span key={w} className="warn">
              {w}
            </span>
          ))}
        </div>
        <div className="example-row">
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

      {!sanitized.valid && (
        <p className="gate-msg">
          Enter at least 5 standard amino acids (A C D E F G H I K L M N P Q R S
          T V W Y) to unlock scoring and redesign.
        </p>
      )}

      {sanitized.valid && analysis && (
        <div
          id="results"
          className={`results ${pending ? "is-pending" : ""}`}
        >
          <article id="fr-score" className="panel panel-score">
            <header>
              <h3>Fire-retardant analysis</h3>
              <p>Chemistry-based heuristic score with factor breakdown.</p>
            </header>
            <ScorePanel analysis={analysis} />
          </article>

          <article className="panel panel-structure">
            <header>
              <h3>Structure · 2D &amp; 3D</h3>
              <p>
                Secondary-structure schematic plus interactive rough fold
                (offline-capable).
              </p>
            </header>
            <Structure2D sequence={sanitized.sequence} ss={ss} />
            <Structure3D sequence={sanitized.cleaned} ss={ss} />
          </article>

          <article className="panel panel-redesign">
            <header>
              <h3>Constrained redesign</h3>
              <p>
                Improve the FR score while preserving structural similarity
                metrics.
              </p>
            </header>
            <RedesignPanel
              original={sanitized.sequence}
              baseScore={analysis.overall}
              suggestions={suggestions}
              onApply={(seq) => applySequence(seq, "redesign")}
            />
          </article>
        </div>
      )}
    </section>
  );
}
