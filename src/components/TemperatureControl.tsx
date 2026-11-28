"use client";

import { useId, useMemo } from "react";
import type { AA } from "@/lib/aminoAcids";
import {
  TEMP_MAX_C,
  TEMP_MIN_C,
  TEMP_REF_C,
  stabilityCurve,
  type TempSnapshot,
} from "@/lib/temperatureModel";
import type { SS } from "@/lib/secondaryStructure";

type Props = {
  temperatureC: number;
  onChange: (t: number) => void;
  residues: AA[];
  baseSs: SS[];
  snapshot: TempSnapshot;
};

export function TemperatureControl({
  temperatureC,
  onChange,
  residues,
  baseSs,
  snapshot,
}: Props) {
  const id = useId();
  const curve = useMemo(
    () => stabilityCurve(residues, baseSs, 25),
    [residues, baseSs],
  );

  const w = 280;
  const h = 72;
  const pad = 6;
  const xs = curve.map(
    (p) =>
      pad +
      ((p.temperatureC - TEMP_MIN_C) / (TEMP_MAX_C - TEMP_MIN_C)) * (w - pad * 2),
  );
  const ys = curve.map(
    (p) => h - pad - p.stability * (h - pad * 2),
  );
  const path = xs
    .map((x, i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${ys[i].toFixed(1)}`)
    .join(" ");
  const cursorX =
    pad +
    ((temperatureC - TEMP_MIN_C) / (TEMP_MAX_C - TEMP_MIN_C)) * (w - pad * 2);
  const cursorY =
    h - pad - snapshot.relativeStability * (h - pad * 2);

  return (
    <div className="temp-control">
      <div className="temp-control-head">
        <label htmlFor={id}>
          Temperature · heuristic stability model
        </label>
        <span className="temp-readout" aria-live="polite">
          {temperatureC.toFixed(0)} °C
        </span>
      </div>

      <input
        id={id}
        type="range"
        min={TEMP_MIN_C}
        max={TEMP_MAX_C}
        step={1}
        value={temperatureC}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuemin={TEMP_MIN_C}
        aria-valuemax={TEMP_MAX_C}
        aria-valuenow={temperatureC}
        aria-label="Temperature in Celsius"
      />

      <div className="temp-meta">
        <span>Ref {TEMP_REF_C} °C</span>
        <span>
          Relative order {(snapshot.relativeStability * 100).toFixed(0)}%
        </span>
        <span>
          Coil {(snapshot.fractions.coil * 100).toFixed(0)}% · Helix{" "}
          {(snapshot.fractions.helix * 100).toFixed(0)}% · Strand{" "}
          {(snapshot.fractions.strand * 100).toFixed(0)}%
        </span>
      </div>

      <svg
        className="temp-curve"
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label="Relative order versus temperature curve"
      >
        <title>Heuristic relative order vs temperature</title>
        <path d={path} fill="none" stroke="var(--teal)" strokeWidth="2.2" />
        <line
          x1={cursorX}
          y1={pad}
          x2={cursorX}
          y2={h - pad}
          stroke="rgba(255,107,53,0.45)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <circle
          cx={cursorX}
          cy={cursorY}
          r="4.5"
          fill="var(--ember)"
          stroke="var(--ink)"
          strokeWidth="1"
        />
      </svg>

      <p className="fine-print temp-disclaimer">
        Slider softens secondary-structure propensity and raises an RMSF-like
        wiggle — a research schematic, not MD / Tm / ΔG.
      </p>
    </div>
  );
}
