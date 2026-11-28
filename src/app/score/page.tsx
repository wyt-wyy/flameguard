import type { Metadata } from "next";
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
    "How FlameGuard calculates the fire-retardant heuristic score: pipeline, factor weights, and why each factor matters.",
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
            A transparent, weighted residue-chemistry heuristic — not a combustion
            assay. Here is exactly how the FR score is built, what each factor
            weighs, and why those chemistry cues matter for fire-retardant
            peptide design.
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
          score.
        </p>
        <ul className="weight-bars" aria-label="Factor weight breakdown">
          {FACTOR_EXPLAINERS.map((f) => (
            <li key={f.key}>
              <div className="weight-head">
                <span>{f.name}</span>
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
      </section>

      <section className="score-section">
        <h2>Why each factor matters</h2>
        <p className="section-lede">
          Mapped to fire-retardant peptide / polymer chemistry analogs — honest
          heuristics, not measured flammability.
        </p>
        <div className="factor-explain-grid">
          {FACTOR_EXPLAINERS.map((f) => (
            <article key={f.key} className="factor-explain" id={`factor-${f.key}`}>
              <header>
                <h3>{f.name}</h3>
                <span className="factor-weight">{f.weightLabel}</span>
              </header>
              <p className="factor-residues">
                <span className="stat-label">Signals</span> {f.residues}
              </p>
              <p>
                <strong>Why it matters.</strong> {f.why}
              </p>
              <p>
                <strong>How it is scored.</strong> {f.how}
              </p>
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
