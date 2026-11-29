"use client";

import { useEffect, useState } from "react";
import { downloadText, stamp } from "@/lib/export";
import {
  addWetLabRow,
  clearWetLabRows,
  deleteWetLabRow,
  EXTERNAL_ALP_EXAMPLE,
  loadWetLabRows,
  WETLAB_ASSAYS,
  WETLAB_SCHEMA_SAMPLE,
  wetLabToCsv,
  wetLabToJson,
  type WetLabAssayKind,
  type WetLabResultRow,
} from "@/lib/wetlab";

type Props = {
  defaultSequence?: string;
};

export function WetLabPanel({ defaultSequence = "" }: Props) {
  const [rows, setRows] = useState<WetLabResultRow[]>([]);
  const [designId, setDesignId] = useState("FG-USER");
  const [sequence, setSequence] = useState(defaultSequence);
  const [assay, setAssay] = useState<WetLabAssayKind>("TGA");
  const [metric, setMetric] = useState("residual char");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("wt%");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setRows(loadWetLabRows());
  }, []);

  useEffect(() => {
    if (defaultSequence) setSequence(defaultSequence);
  }, [defaultSequence]);

  const empty = rows.length === 0;
  const display = empty ? WETLAB_SCHEMA_SAMPLE : rows;

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const parsed = value.trim() === "" ? null : Number(value);
    if (value.trim() !== "" && !Number.isFinite(parsed)) return;
    const next = addWetLabRow({
      designId: designId.trim() || "FG-USER",
      sequence: sequence.trim(),
      assay,
      metric: metric.trim() || assay,
      value: parsed,
      unit: unit.trim(),
      notes: notes.trim(),
    });
    setRows(next);
    setValue("");
    setNotes("");
  }

  function handleExportCsv() {
    downloadText(stamp("flameguard-wetlab", "csv"), wetLabToCsv(rows), "text/csv");
  }

  function handleExportJson() {
    downloadText(
      stamp("flameguard-wetlab", "json"),
      wetLabToJson(rows),
      "application/json",
    );
  }

  return (
    <section id="wetlab" className="wetlab">
      <header>
        <h2>Wet-lab results</h2>
        <p>
          Log TGA, LOI, UL-94, burnt-net, or cone-calorimetry measurements on
          FlameGuard designs. Stored in localStorage on this device. Heuristic
          scores are not substitutes for these assays.
        </p>
      </header>

      <form className="wetlab-form" onSubmit={handleAdd}>
        <label>
          Design ID
          <input
            value={designId}
            onChange={(e) => setDesignId(e.target.value)}
            placeholder="FG-…"
          />
        </label>
        <label>
          Sequence
          <input
            value={sequence}
            onChange={(e) => setSequence(e.target.value)}
            placeholder="Optional AA sequence"
          />
        </label>
        <label>
          Assay
          <select
            value={assay}
            onChange={(e) => setAssay(e.target.value as WetLabAssayKind)}
          >
            {WETLAB_ASSAYS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label>
          Metric
          <input value={metric} onChange={(e) => setMetric(e.target.value)} />
        </label>
        <label>
          Value
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            inputMode="decimal"
            placeholder="numeric"
          />
        </label>
        <label>
          Unit
          <input value={unit} onChange={(e) => setUnit(e.target.value)} />
        </label>
        <label className="wetlab-notes">
          Notes
          <input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <div className="wetlab-form-actions">
          <button type="submit" className="btn-apply">
            Add row
          </button>
          <button
            type="button"
            className="chip-btn"
            onClick={handleExportCsv}
            disabled={empty}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="chip-btn"
            onClick={handleExportJson}
            disabled={empty}
          >
            Export JSON
          </button>
          <button
            type="button"
            className="chip-btn"
            onClick={() => setRows(clearWetLabRows())}
            disabled={empty}
          >
            Clear
          </button>
        </div>
      </form>

      {empty ? (
        <div className="wetlab-empty">
          <p className="wetlab-empty-title">No user assay rows yet</p>
          <p>
            Add measured TGA / LOI / UL-94 / burnt-net / cone values above.
            Schema sample shows expected columns until you log the first row.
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
              <th />
            </tr>
          </thead>
          <tbody>
            {display.map((r) => (
              <tr key={r.id} className={empty ? "is-schema" : undefined}>
                <td>
                  <code>{r.designId}</code>
                </td>
                <td>{r.assay}</td>
                <td>{r.metric}</td>
                <td>{r.value == null ? "—" : `${r.value} ${r.unit}`}</td>
                <td>{r.notes}</td>
                <td>
                  {!empty && r.source === "user" ? (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => setRows(deleteWetLabRow(r.id))}
                    >
                      Delete
                    </button>
                  ) : null}
                </td>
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
