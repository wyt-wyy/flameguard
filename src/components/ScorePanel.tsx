"use client";

import type { FireAnalysis } from "@/lib/fireScore";

type Props = {
  analysis: FireAnalysis;
};

export function ScorePanel({ analysis }: Props) {
  const regime = analysis.regime;

  return (
    <div className="score-panel">
      <div className="score-hero-metrics">
        <div className="score-orb" aria-label={`Overall score ${analysis.overall}`}>
          <span className="score-number">{analysis.overall}</span>
          <span className="score-denom">/100</span>
          <span className="score-grade">Grade {analysis.grade}</span>
        </div>
        <div className="quick-stats">
          <div>
            <span className="stat-label">Net charge</span>
            <span className="stat-value">
              {analysis.netCharge >= 0 ? "+" : ""}
              {analysis.netCharge.toFixed(1)}
            </span>
          </div>
          <div>
            <span className="stat-label">Aromatic wt.</span>
            <span className="stat-value">
              {(analysis.aromaticFraction * 100).toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="stat-label">N-rich wt.</span>
            <span className="stat-value">
              {(analysis.nitrogenFraction * 100).toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="stat-label">Hydrophobicity</span>
            <span className="stat-value">
              {analysis.meanHydrophobicity.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      <div
        className={`regime-flag regime-${regime.level}`}
        role="status"
        title={regime.reasons.join(" ")}
      >
        <span className="regime-pill">{regime.label}</span>
        <span className="regime-text">
          Reliability · {regime.short}. {regime.reasons[0]}
        </span>
      </div>

      <p className="model-disclaimer" role="note">
        {analysis.modelNote} Model <code>{analysis.modelVersion}</code>.{" "}
        <a href="/score">How the score is calculated</a>.
      </p>

      <div className="factor-list">
        {analysis.factors.map((f) => (
          <div key={f.key} className="factor-row">
            <div className="factor-head">
              <span>{f.label}</span>
              <span className="factor-score">{f.score}</span>
            </div>
            <div className="factor-bar" aria-hidden>
              <div
                className="factor-fill"
                style={{ width: `${Math.max(4, f.score)}%` }}
              />
            </div>
            <p className="factor-detail">{f.detail}</p>
          </div>
        ))}
      </div>

      <div className="interpretation">
        <h3>Interpretation</h3>
        <ul>
          {analysis.interpretation.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
