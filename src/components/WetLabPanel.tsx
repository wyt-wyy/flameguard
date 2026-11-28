"use client";

import {
  EXTERNAL_ALP_EXAMPLE,
  FLAMEGUARD_WETLAB_RESULTS,
  WETLAB_SCHEMA_SAMPLE,
} from "@/lib/wetlab";

export function WetLabPanel() {
  const rows = FLAMEGUARD_WETLAB_RESULTS;
  const empty = rows.length === 0;

  return (
    <section id="wetlab" className="wetlab">
      <header>
        <h2>Wet-lab results</h2>
        <p>
          Intended path for burnt-net, LOI, UL-94, TGA, or cone-calorimetry
          measurements on FlameGuard designs. Heuristic scores are not substitutes
          for these assays.
        </p>
      </header>

      {empty ? (
        <div className="wetlab-empty">
          <p className="wetlab-empty-title">No FlameGuard assay data yet</p>
          <p>
            When real measurements exist, they will appear in the table below.
            Until then, the schema sample shows the expected columns — values stay
            empty on purpose.
          </p>
        </div>
      ) : null}

      <div className="wetlab-table-wrap">
        <table className="wetlab-table">
          <thead>
            <tr>
              <th>Design</th>
              <th>Assay</th>
              <th>Metric</th>
              <th>Value</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {(empty ? WETLAB_SCHEMA_SAMPLE : rows).map((r) => (
              <tr key={r.id} className={empty ? "is-schema" : undefined}>
                <td>
                  <code>{r.designId}</code>
                </td>
                <td>{r.assay}</td>
                <td>{r.metric}</td>
                <td>
                  {r.value == null ? "—" : `${r.value} ${r.unit}`}
                </td>
                <td>{r.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <aside className="wetlab-external" aria-label="External literature example">
        <h3>External example (not FlameGuard data)</h3>
        <p>
          <strong>{EXTERNAL_ALP_EXAMPLE.title}.</strong>{" "}
          {EXTERNAL_ALP_EXAMPLE.summary}
        </p>
        <p className="fine-print">
          Source:{" "}
          <a
            href={EXTERNAL_ALP_EXAMPLE.citationUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {EXTERNAL_ALP_EXAMPLE.sourceLabel}
          </a>
          . Cited for application-space context only.
        </p>
      </aside>
    </section>
  );
}
