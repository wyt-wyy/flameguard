"use client";

import { buildDesignCard, designCardToJson, designCardToMarkdown } from "@/lib/designCard";
import { analyzeFireRetardancy } from "@/lib/fireScore";
import { downloadText, stamp } from "@/lib/export";
import { sanitizeSequence } from "@/lib/sanitize";
import type { Suggestion } from "@/lib/redesign";

type Props = {
  original: string;
  baseScore: number;
  suggestions: Suggestion[];
  onApply: (sequence: string) => void;
  onCompare?: (sequence: string) => void;
};

function DiffSeq({ original, next }: { original: string; next: string }) {
  const len = Math.max(original.length, next.length);
  const nodes = [];
  for (let i = 0; i < len; i++) {
    const a = original[i] ?? "";
    const b = next[i] ?? "";
    const changed = a !== b;
    nodes.push(
      <span
        key={i}
        className={changed ? "mut" : undefined}
        title={changed ? `Position ${i + 1}: ${a}→${b}` : `Position ${i + 1}`}
      >
        {b || "·"}
      </span>,
    );
  }
  return <code className="diff-seq">{nodes}</code>;
}

function fmtDelta(n: number) {
  return `${n >= 0 ? "+" : ""}${n}`;
}

function copyMutations(s: Suggestion) {
  const text = s.mutations
    .map((m) => `${m.from}${m.index + 1}${m.to}`)
    .join(", ");
  void navigator.clipboard?.writeText(text);
}

function exportDesignCardFor(s: Suggestion) {
  const residues = sanitizeSequence(s.sequence).cleaned;
  const analysis = analyzeFireRetardancy(residues, { skipUncertainty: false });
  const card = buildDesignCard({
    sequence: s.sequence,
    residues,
    analysis,
    suggestion: s,
    host: "ecoli",
  });
  downloadText(stamp("flameguard-design", "json"), designCardToJson(card), "application/json");
  downloadText(
    stamp("flameguard-design", "md"),
    designCardToMarkdown(card),
    "text/markdown",
  );
}

export function RedesignPanel({
  original,
  baseScore,
  suggestions,
  onApply,
  onCompare,
}: Props) {
  if (suggestions.length === 0) {
    return (
      <div className="redesign-empty">
        <p>
          No non-dominated improvements found under biophysics hard gates
          (solubility / aggregation, max Cys additions) and SS-breaker /
          buried-core blocks. Try override in CLI or a longer sequence.
        </p>
      </div>
    );
  }

  return (
    <div className="redesign-panel">
      <p className="redesign-intro">
        Multi-objective Pareto redesign (NSGA-II style, CPU): maximize FR
        chemistry and developability while minimizing edits. Tiers are forced
        distinct when the frontier allows. Per-sub-score deltas and
        buried/exposed/SS context shown per mutation.
      </p>
      <ul className="suggestion-list">
        {suggestions.map((s, idx) => (
          <li key={s.id} className="suggestion">
            <div className="suggestion-top">
              <span className="sg-index">
                {s.profile
                  ? s.profile.charAt(0).toUpperCase() + s.profile.slice(1)
                  : `Rank #${idx + 1}`}
              </span>
              <span className="sg-scores">
                {baseScore} → <strong>{s.score}</strong>
                <em className="delta">
                  {s.deltaScore >= 0 ? "+" : ""}
                  {s.deltaScore}
                </em>
              </span>
            </div>
            <DiffSeq original={original} next={s.sequence} />
            <div className="sg-metrics">
              <span>Edits {s.mutations.length}</span>
              <span>Developability {s.developability}</span>
              <span>SS identity {(s.ssIdentity * 100).toFixed(0)}%</span>
              <span>Rough RMSD {s.approxRmsd.toFixed(2)} Å</span>
            </div>
            <div className="sg-deltas" aria-label="Intumescent sub-score deltas">
              <span title="Char-forming Δ">
                Char {fmtDelta(s.subScoreDelta.charForming)}
              </span>
              <span title="Gas-phase dilution Δ">
                Gas-N {fmtDelta(s.subScoreDelta.gasDilution)}
              </span>
              <span title="Acid/catalyst Δ">
                Acid {fmtDelta(s.subScoreDelta.acidCatalyst)}
              </span>
            </div>
            <p className="sg-rationale">{s.tradeoff || s.rationale}</p>
            {s.warnings.length > 0 && (
              <ul className="sg-warnings">
                {s.warnings.map((w) => (
                  <li key={w.message}>{w.message}</li>
                ))}
              </ul>
            )}
            <div className="sg-mutations">
              {s.mutationContexts.map((m) => (
                <span
                  key={`${m.index}-${m.to}`}
                  className="mut-chip"
                  title={`SS ${m.ss} · ${m.burialHint}`}
                >
                  {m.from}
                  {m.index + 1}
                  {m.to}
                  <em>
                    {m.ss}/{m.burialHint === "likely-buried" ? "bur" : m.burialHint === "likely-exposed" ? "exp" : "?"}
                  </em>
                </span>
              ))}
              <button
                type="button"
                className="chip-btn"
                onClick={() => copyMutations(s)}
              >
                Copy mutations
              </button>
            </div>
            <div className="sg-actions">
              {onCompare && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onCompare(s.sequence)}
                >
                  Compare structures
                </button>
              )}
              <button
                type="button"
                className="chip-btn"
                onClick={() => exportDesignCardFor(s)}
              >
                Design card + codon
              </button>
              <button
                type="button"
                className="btn-apply"
                onClick={() => onApply(s.sequence)}
              >
                Apply
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
