"use client";

import { useState } from "react";
import type { FireAnalysis } from "@/lib/fireScore";

type Props = {
  analysis: FireAnalysis;
};

export function ScorePanel({ analysis }: Props) {
  const regime = analysis.regime;
  const uq = analysis.uncertainty;
  const mode = analysis.computeMode;
  const bp = analysis.biophysics;
  const itu = analysis.intumescent;
  const [showContext, setShowContext] = useState(false);
  const [showInterp, setShowInterp] = useState(true);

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
            <span className="stat-label">N mass %</span>
            <span className="stat-value">
              {analysis.elemental.massPercent.N.toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="stat-label">Molar N/C</span>
            <span className="stat-value">
              {analysis.elemental.molarNC.toFixed(3)}
            </span>
          </div>
          <div>
            <span className="stat-label">GRAVY</span>
            <span className="stat-value">{bp.gravy.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div className="badge-row" aria-label="Mode and confidence">
        <span className={`mode-badge mode-${mode.id}`} title={mode.detail}>
          {mode.label}
        </span>
        <span
          className={`uq-badge uq-${uq.tier.toLowerCase()}`}
          title={uq.reasons.join(" ")}
        >
          Confidence {uq.tier}
          <em>
            MC {uq.mcLow}–{uq.mcHigh}
          </em>
        </span>
        <span
          className={`bp-badge bp-${bp.pass ? "pass" : "fail"}`}
          title={bp.blockers.concat(bp.warnings).join(" ") || "Biophysics OK"}
        >
          Biophysics {bp.pass ? "pass" : "blocked"} · dev {bp.developability}
        </span>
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

      <div className="intumescent-grid" aria-label="Intumescent sub-scores">
        <div className="itu-card">
          <span className="stat-label">Char-forming</span>
          <span className="stat-value">{itu.charForming.score}</span>
          <p>{itu.charForming.detail}</p>
        </div>
        <div className="itu-card">
          <span className="stat-label">Gas-phase dilution</span>
          <span className="stat-value">{itu.gasDilution.score}</span>
          <p>{itu.gasDilution.detail}</p>
        </div>
        <div className="itu-card">
          <span className="stat-label">Acid / catalyst</span>
          <span className="stat-value">{itu.acidCatalyst.score}</span>
          <p>{itu.acidCatalyst.detail}</p>
        </div>
      </div>

      <h4 className="factor-group-title">FR chemistry factors</h4>
      <div className="factor-list">
        {analysis.chemistryFactors.map((f) => (
          <div key={f.key} className="factor-row">
            <div className="factor-head">
              <span>{f.label}</span>
              <span className="factor-score">
                {f.score}
                <em className="factor-w">{Math.round(f.weight * 100)}%</em>
              </span>
            </div>
            <div className="factor-bar" aria-hidden>
              <div
                className="factor-fill"
                style={{ width: `${Math.max(4, f.score)}%` }}
              />
            </div>
            <p className="factor-detail">
              {f.detail}
              {f.raw !== undefined ? (
                <>
                  {" "}
                  <span className="raw-metric">
                    raw {typeof f.raw === "number" ? f.raw.toFixed(3) : f.raw}
                    {f.rawUnit ? ` ${f.rawUnit}` : ""}
                  </span>
                </>
              ) : null}
            </p>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="collapse-toggle"
        aria-expanded={showContext}
        onClick={() => setShowContext((v) => !v)}
      >
        {showContext ? "Hide" : "Show"} biophysics / length context
      </button>
      {showContext && (
        <div className="factor-list context-factors">
          <p className="fine-print">
            These do not enter the FR chemistry overall — developability is
            gated separately (biophysics badge).
          </p>
          {analysis.contextFactors.map((f) => (
            <div key={f.key} className="factor-row">
              <div className="factor-head">
                <span>{f.label}</span>
                <span className="factor-score">{f.score}</span>
              </div>
              <div className="factor-bar" aria-hidden>
                <div
                  className="factor-fill is-context"
                  style={{ width: `${Math.max(4, f.score)}%` }}
                />
              </div>
              <p className="factor-detail">{f.detail}</p>
            </div>
          ))}
        </div>
      )}

      <div className="interpretation">
        <button
          type="button"
          className="collapse-toggle"
          aria-expanded={showInterp}
          onClick={() => setShowInterp((v) => !v)}
        >
          <h3>Interpretation</h3>
          <span>{showInterp ? "Collapse" : "Expand"}</span>
        </button>
        {showInterp && (
          <ul>
            {analysis.interpretation.map((line) => (
              <li key={line}>{line}</li>
            ))}
            {uq.reasons.slice(0, 2).map((line) => (
              <li key={line}>UQ: {line}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
