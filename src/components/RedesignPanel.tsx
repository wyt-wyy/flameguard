"use client";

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

function copyMutations(s: Suggestion) {
  const text = s.mutations
    .map((m) => `${m.from}${m.index + 1}${m.to}`)
    .join(", ");
  void navigator.clipboard?.writeText(text);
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
        chemistry and developability while minimizing edits. Hard constraints
        block poor solubility / excess Cys. Labels: conservative · balanced ·
        aggressive FR.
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
            <p className="sg-rationale">{s.tradeoff || s.rationale}</p>
            <div className="sg-mutations">
              {s.mutations.map((m) => (
                <span key={`${m.index}-${m.to}`} className="mut-chip">
                  {m.from}
                  {m.index + 1}
                  {m.to}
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
