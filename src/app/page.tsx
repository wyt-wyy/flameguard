import { Analyzer } from "@/components/Analyzer";

export default function Home() {
  return (
    <main className="page">
      <div className="atmosphere" aria-hidden>
        <div className="ember-glow" />
        <div className="teal-glow" />
        <div className="ash-grid" />
      </div>

      <header className="hero">
        <nav className="topnav">
          <span className="nav-brand">FlameGuard</span>
          <a href="#workspace" className="nav-cta">
            Open workspace
          </a>
        </nav>

        <div className="hero-copy">
          <p className="brand-mark">FlameGuard</p>
          <h1>Design peptides that resist the flame.</h1>
          <p className="lede">
            Score fire-retardant chemistry, inspect 2D/3D structure, and redesign
            under structural constraints — all from one sequence.
          </p>
          <div className="cta-row">
            <a href="#workspace" className="btn-primary">
              Analyze a sequence
            </a>
            <a href="#science" className="btn-ghost">
              How the model works
            </a>
          </div>
        </div>

        <div className="hero-visual" aria-hidden>
          <div className="ribbon-orbit">
            <svg viewBox="0 0 420 320" className="ribbon-svg">
              <defs>
                <linearGradient id="rib" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ff6b35" />
                  <stop offset="55%" stopColor="#f0a05a" />
                  <stop offset="100%" stopColor="#3d9b8f" />
                </linearGradient>
              </defs>
              <path
                className="ribbon-path"
                d="M40 220 C 90 80, 150 60, 200 140 S 300 280, 380 120"
                fill="none"
                stroke="url(#rib)"
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                className="ribbon-path delay"
                d="M50 250 C 120 160, 180 200, 230 170 S 320 60, 390 160"
                fill="none"
                stroke="rgba(242,235,227,0.28)"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle className="ember-dot" cx="200" cy="140" r="7" fill="#ff6b35" />
              <circle className="ember-dot d2" cx="280" cy="210" r="5" fill="#3d9b8f" />
              <circle className="ember-dot d3" cx="120" cy="120" r="4" fill="#f0a05a" />
            </svg>
          </div>
        </div>
      </header>

      <Analyzer />

      <section id="science" className="science">
        <h2>Honest science notes</h2>
        <p>
          FlameGuard uses a transparent residue-chemistry heuristic — aromatic /
          char propensity, nitrogen-rich dilution analogs, charge balance,
          hydrophobicity, Ser/Thr/Cys/Pro crosslinking cues, and length fitness.
          Secondary structure is Chou–Fasman-style; the 3D model is a local Cα
          trace generated on-device. None of this replaces LOI, cone calorimetry,
          UL-94, or wet-lab validation.
        </p>
      </section>

      <footer className="site-footer">
        <span>FlameGuard</span>
        <span>Research prototype · heuristic model</span>
      </footer>
    </main>
  );
}
