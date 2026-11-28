"use client";

import { useMemo } from "react";
import type { AA } from "@/lib/aminoAcids";
import { sanitizeSequence } from "@/lib/sanitize";
import { snapshotAtTemperature } from "@/lib/temperatureModel";
import { Structure2D } from "./Structure2D";
import { Structure3D } from "./Structure3D";

type Props = {
  original: string;
  modified: string;
  temperatureC: number;
  onClear?: () => void;
};

function mutationIndices(a: string, b: string): number[] {
  const n = Math.max(a.length, b.length);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    if ((a[i] ?? "") !== (b[i] ?? "")) out.push(i);
  }
  return out;
}

function toAA(seq: string): AA[] {
  return sanitizeSequence(seq).cleaned;
}

export function StructureCompare({
  original,
  modified,
  temperatureC,
  onClear,
}: Props) {
  const muts = useMemo(
    () => mutationIndices(original, modified),
    [original, modified],
  );
  const origAA = useMemo(() => toAA(original), [original]);
  const modAA = useMemo(() => toAA(modified), [modified]);

  const origSnap = useMemo(
    () => snapshotAtTemperature(origAA, temperatureC),
    [origAA, temperatureC],
  );
  const modSnap = useMemo(
    () => snapshotAtTemperature(modAA, temperatureC),
    [modAA, temperatureC],
  );

  const mutLabels = muts
    .slice(0, 12)
    .map((i) => `${original[i] ?? "·"}${i + 1}${modified[i] ?? "·"}`)
    .join(", ");

  return (
    <div className="structure-compare">
      <div className="structure-compare-head">
        <div>
          <h4>Original vs modified</h4>
          <p>
            Side-by-side AlphaFold-inspired 2D and rough 3D. Mutations
            highlighted on the modified chain
            {muts.length ? ` (${muts.length}: ${mutLabels}${muts.length > 12 ? "…" : ""})` : ""}.
          </p>
        </div>
        {onClear ? (
          <button type="button" className="chip-btn" onClick={onClear}>
            Clear compare
          </button>
        ) : null}
      </div>

      <div className="compare-grid compare-2d">
        <Structure2D
          compact
          title="Original"
          sequence={original}
          ss={origSnap.ss}
          confidence={origSnap.confidence}
          rmsf={origSnap.rmsf}
        />
        <Structure2D
          compact
          title="Modified"
          sequence={modified}
          ss={modSnap.ss}
          confidence={modSnap.confidence}
          rmsf={modSnap.rmsf}
          highlightIndices={muts}
        />
      </div>

      <div className="compare-ss-diff" aria-label="Secondary structure differences">
        <span className="track-label">ΔSS</span>
        <div className="ss-diff-strip">
          {Array.from({ length: Math.max(original.length, modified.length) }).map(
            (_, i) => {
              const same = origSnap.ss[i] === modSnap.ss[i];
              const mutated = muts.includes(i);
              return (
                <span
                  key={i}
                  className={`ss-diff-cell ${same ? "same" : "diff"} ${
                    mutated ? "mut" : ""
                  }`}
                  title={
                    same
                      ? `Pos ${i + 1}: same ${origSnap.ss[i] ?? "C"}`
                      : `Pos ${i + 1}: ${origSnap.ss[i] ?? "·"} → ${modSnap.ss[i] ?? "·"}`
                  }
                />
              );
            },
          )}
        </div>
      </div>

      <div className="compare-grid compare-3d">
        <div className="compare-3d-pane">
          <p className="compare-3d-label">Original · rough Cα</p>
          <Structure3D
            sequence={origAA}
            ss={origSnap.ss}
            compact
          />
        </div>
        <div className="compare-3d-pane">
          <p className="compare-3d-label">Modified · rough Cα</p>
          <Structure3D
            sequence={modAA}
            ss={modSnap.ss}
            compact
          />
        </div>
      </div>

      <p className="fine-print">
        Comparison uses the same local heuristic fold and confidence proxy at the
        temperature slider above. Structural differences are schematic, not
        experimental overlays.
      </p>
    </div>
  );
}
