import type { Metadata } from "next";
import { FactorDiagram } from "@/components/FactorDiagrams";
import { TopNav } from "@/components/TopNav";
import {
  FACTOR_EXPLAINERS,
  SCORE_DISCLAIMER,
  SCORE_FORMULA,
  SCORE_PIPELINE,
} from "@/lib/scoreExplainer";
import {
  APP_VERSION,
  LICENSE,
  MODEL_TABLE_HASH,
  MODEL_VERSION,
  REPO_URL,
} from "@/lib/version";

export const metadata: Metadata = {
  title: "Score mechanism — FlameGuard",
  description:
    "How FlameGuard calculates the fire-retardant heuristic score: pipeline, factor weights, scientific rationale, and diagrams.",
};

export default function ScoreMechanismPage() {
  return (
    <main className="page score-page">
      <div className="atmosphere" aria-hidden>
        <div className="ember-glow" />
        <div className="teal-glow" />
        <div className="ash-grid" />
      </div>

      <header className="score-hero">
        <TopNav active="score" />
        <div className="score-hero-copy">
          <p className="brand-mark">FlameGuard</p>
          <h1>Score mechanism</h1>
          <p className="lede">
            A transparent pyrolysis / polymer-chemistry FR model with exact
            elemental mass %, intumescent sub-scores, Tier-1 biophysics, and
            Monte Carlo UQ — not a combustion assay. Zero GPU; core is offline.
          </p>
          <div className="cta-row">
            <a href="/#workspace" className="btn-primary">
              Open analyzer
            </a>
            <a href="/#science" className="btn-ghost">
              Science &amp; limits
            </a>
          </div>
        </div>
      </header>

      <section className="score-section">
        <h2>Pipeline</h2>
        <p className="section-lede">
          Every paste follows the same client-side path. Nothing leaves your
          browser for scoring.
        </p>
        <ol className="pipeline-list">
          {SCORE_PIPELINE.map((row) => (
            <li key={row.step}>
              <span className="pipeline-step">{row.step}</span>
              <div>
                <h3>{row.title}</h3>
                <p>{row.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="score-section">
        <h2>Formula</h2>
        <p className="section-lede">
          Factor scores are each 0–100. The overall score is a rounded weighted
          sum (weights sum to 100%).
        </p>
        <pre className="formula-block" aria-label="FR score formula">
          {SCORE_FORMULA}
        </pre>
        <p className="fine-print formula-note">
          Model <code>{MODEL_VERSION}</code> · table hash{" "}
          <code>{MODEL_TABLE_HASH}</code> · see{" "}
          <code>docs/HEURISTIC.md</code> in the repository for reproduction.
        </p>
      </section>

      <section className="score-section">
        <h2>Factor weights</h2>
        <p className="section-lede">
          Percentage contribution of each chemistry factor to the overall FR
          score. Click a bar label to jump to its full rationale and diagram.
        </p>
        <ul className="weight-bars" aria-label="Factor weight breakdown">
          {FACTOR_EXPLAINERS.filter((f) => f.group === "chemistry").map((f) => (
            <li key={f.key}>
              <div className="weight-head">
                <a href={`#factor-${f.key}`}>{f.name}</a>
                <span className="factor-weight">{f.weightLabel}</span>
              </div>
              <div className="weight-track" aria-hidden>
                <div
                  className="weight-fill"
                  style={{ width: `${f.weight * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        <p className="section-lede" style={{ marginTop: "1rem" }}>
          Context metrics (charge, hydrophobicity, length) are shown below with
          weight &quot;context&quot; — they do not enter the overall FR chemistry score.
        </p>
      </section>

      <section className="score-section">
        <h2>Why each factor matters</h2>
        <p className="section-lede">
          Weight, scientific rationale, why that weight relative to peers, and
          an inline schematic. Literature themes are general FR / peptide
          chemistry motifs — not fabricated paper citations.
        </p>
        <div className="factor-explain-stack">
          {FACTOR_EXPLAINERS.map((f) => (
            <article
              key={f.key}
              className="factor-explain factor-explain-rich"
              id={`factor-${f.key}`}
            >
              <header>
                <h3>{f.name}</h3>
                <span className="factor-weight" title="Contribution to overall FR score">
                  {f.weightLabel}
                </span>
              </header>

              <p className="factor-residues">
                <span className="stat-label">Signals</span> {f.residues}
              </p>

              <div className="factor-explain-body">
                <div className="factor-explain-copy">
                  <p>
                    <strong>Scientific rationale.</strong> {f.why}
                  </p>
                  <p>
                    <strong>Why this weight ({f.weightLabel}).</strong>{" "}
                    {f.whyWeight}
                  </p>
                  <p>
                    <strong>How it is scored.</strong> {f.how}
                  </p>
                  <div className="lit-themes">
                    <p className="stat-label">Literature themes (honest)</p>
                    <ul>
                      {f.literatureThemes.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <figure className="factor-diagram-figure">
                  <FactorDiagram
                    factorKey={f.key}
                    className="factor-diagram-svg"
                  />
                  <figcaption>{f.diagramCaption}</figcaption>
                </figure>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="score-section score-disclaimer-block">
        <h2>Honest limits</h2>
        <p className="disclaimer-lead">{SCORE_DISCLAIMER}</p>
        <p>
          For regime flags, non-claims, and provenance, read{" "}
          <a href="/#science">Science &amp; limits</a>. To try the scorer, open
          the <a href="/#workspace">sequence workspace</a>.
        </p>
      </section>

      <footer className="site-footer">
        <span>FlameGuard v{APP_VERSION}</span>
        <span>
          {LICENSE} · heuristic research prototype ·{" "}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            source
          </a>
        </span>
      </footer>
    </main>
  );
}
