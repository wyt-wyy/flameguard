"use client";

import type { Suggestion } from "@/lib/redesign";

type Props = {
  original: string;
  baseScore: number;
  suggestions: Suggestion[];
  onApply: (sequence: string) => void;
  /** Open side-by-side structure compare without replacing the analyzer input. */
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
          No constrained improvements found under current similarity limits
          (SS identity ≥ 65%, rough RMSD ≤ 7.5 Å, composition distance ≤ 0.65).
          Try a longer or more diverse sequence.
        </p>
      </div>
    );
  }

  return (
    <div className="redesign-panel">
      <p className="redesign-intro">
        Suggestions raise the heuristic FR score while keeping secondary-structure
        identity and a rough Cα RMSD close to the original. Mutations use
        position-indexed WT→mut labels (e.g. A12W).
      </p>
      <ul className="suggestion-list">
        {suggestions.map((s, idx) => (
          <li key={s.id} className="suggestion">
            <div className="suggestion-top">
              <span className="sg-index">Rank #{idx + 1}</span>
              <span className="sg-scores">
                {baseScore} → <strong>{s.score}</strong>
                <em className="delta">+{s.deltaScore}</em>
              </span>
            </div>
            <DiffSeq original={original} next={s.sequence} />
            <div className="sg-metrics">
              <span>SS identity {(s.ssIdentity * 100).toFixed(0)}%</span>
              <span>Rough RMSD {s.approxRmsd.toFixed(2)} Å</span>
              <span>Comp. distance {s.compositionDistance.toFixed(3)}</span>
              <span>{s.mutations.length} mutation(s)</span>
            </div>
            <p className="sg-rationale">{s.rationale}</p>
            <div className="mutation-chips">
              {s.mutations.map((m) => (
                <span
                  key={`${m.index}-${m.to}`}
                  className="chip"
                  title={`Residue ${m.index + 1}: ${m.from} → ${m.to}`}
                >
                  {m.from}
                  {m.index + 1}
                  {m.to}
                </span>
              ))}
            </div>
            <div className="sg-actions">
              <button
                type="button"
                className="btn-apply"
                onClick={() => onApply(s.sequence)}
              >
                Apply to analyzer
              </button>
              {onCompare ? (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => onCompare(s.sequence)}
                >
                  Compare structures
                </button>
              ) : null}
              <button
                type="button"
                className="chip-btn"
                onClick={() => copyMutations(s)}
              >
                Copy mutations
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
