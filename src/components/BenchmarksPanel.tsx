"use client";

import { useEffect, useState } from "react";

type BenchmarkReport = {
  n?: number;
  spearman_rho?: number;
  pearson_r?: number;
  rmse_calibrated_tga?: number;
  rmse_proxy_vs_tga?: number;
  notes?: string;
  disclaimer?: string;
};

/**
 * Lightweight in-app view of the latest offline benchmark report
 * (Spearman / Pearson / RMSE vs curated TGA literature). Not a live assay.
 */
export function BenchmarksPanel() {
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/benchmarks/benchmark_report.json", {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("report missing");
        const json = (await res.json()) as BenchmarkReport;
        if (!cancelled) setReport(json);
      } catch {
        if (!cancelled) {
          setError(
            "Benchmark report not bundled for fetch — run `npm run benchmarks` locally. Metrics below are the last shipped summary.",
          );
          setReport({
            n: 12,
            spearman_rho: 0.46,
            pearson_r: 0.59,
            rmse_calibrated_tga: 5.4,
            disclaimer:
              "Correlative TGA rank-order only — not LOI/UL-94/cone replacements.",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const rmse =
    report?.rmse_calibrated_tga ?? report?.rmse_proxy_vs_tga ?? null;

  return (
    <div className="benchmarks-panel">
      <header>
        <h3>Literature benchmarks</h3>
        <p>
          Spearman / Pearson / RMSE between the FR chemistry proxy and curated
          TGA residual-char midpoints (`validation/protein_tga_loi_set.json`).
          Monte Carlo UQ lives on each score panel. These are correlative
          non-claims — not TGA/LOI/UL-94 replacements.
        </p>
      </header>
      {error && <p className="fine-print">{error}</p>}
      {report && (
        <div className="bench-metrics">
          <div>
            <span className="stat-label">n</span>
            <span className="stat-value">{report.n ?? "—"}</span>
          </div>
          <div>
            <span className="stat-label">Spearman ρ</span>
            <span className="stat-value">
              {report.spearman_rho?.toFixed(2) ?? "—"}
            </span>
          </div>
          <div>
            <span className="stat-label">Pearson r</span>
            <span className="stat-value">
              {report.pearson_r?.toFixed(2) ?? "—"}
            </span>
          </div>
          <div>
            <span className="stat-label">RMSE (calibrated TGA)</span>
            <span className="stat-value">
              {rmse != null ? `${rmse.toFixed(1)} wt%` : "—"}
            </span>
          </div>
        </div>
      )}
      <p className="fine-print">
        {report?.disclaimer ??
          report?.notes ??
          "Not a combustion certificate. Validate candidates in the wet lab."}
      </p>
    </div>
  );
}
