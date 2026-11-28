"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { AA } from "@/lib/aminoAcids";
import {
  confidenceBandLabel,
  confidenceColor,
  meanConfidence,
} from "@/lib/structureConfidence";
import { ssLabel, ssSegments, type SS } from "@/lib/secondaryStructure";

type Props = {
  sequence: string;
  /** Temperature-softened (or base) secondary structure. */
  ss: SS[];
  /** Local confidence proxy 0–100 (AlphaFold-inspired colors, not pLDDT). */
  confidence: number[];
  /** Optional RMSF-like amplitudes for subtle vertical wiggle. */
  rmsf?: number[];
  /** Compact mode for side-by-side compare. */
  compact?: boolean;
  /** Highlight mutated residue indices. */
  highlightIndices?: number[];
  title?: string;
  /** Animate RMSF wiggle. Default true. */
  animate?: boolean;
};

type Tip = { x: number; y: number; text: string } | null;

export function Structure2D({
  sequence,
  ss,
  confidence,
  rmsf,
  compact = false,
  highlightIndices,
  title,
  animate = true,
}: Props) {
  const segs = ssSegments(ss);
  const n = Math.max(sequence.length, 1);
  const helix = ss.filter((s) => s === "H").length;
  const strand = ss.filter((s) => s === "E").length;
  const coil = ss.filter((s) => s === "C").length;
  const mean = meanConfidence(confidence);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip>(null);
  const [phase, setPhase] = useState(0);
  const uid = useId();
  const highlight = new Set(highlightIndices ?? []);

  useEffect(() => {
    if (!animate || !rmsf?.length) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setPhase(((now - start) / 1000) * Math.PI * 2 * 0.35);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animate, rmsf]);

  const showTip = (
    e: ReactPointerEvent<HTMLElement>,
    index: number,
    aa: string,
  ) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const conf = confidence[index] ?? 0;
    const r = rmsf?.[index];
    setTip({
      x: Math.min(e.clientX - rect.left + 10, rect.width - 160),
      y: Math.min(e.clientY - rect.top + 10, rect.height - 48),
      text: `${index + 1}: ${aa} · ${ssLabel(ss[index] ?? "C")} · proxy ${conf}${
        r != null ? ` · RMSF~${r.toFixed(2)}` : ""
      }${highlight.has(index) ? " · mutated" : ""}`,
    });
  };

  return (
    <div className={`structure-2d ${compact ? "is-compact" : ""}`}>
      <div className="structure-2d-head">
        {title ? <h4 className="structure-2d-title">{title}</h4> : null}
        <div className="ss-legend">
          <span>
            <i className="swatch helix" /> Helix {((helix / n) * 100).toFixed(0)}%
          </span>
          <span>
            <i className="swatch strand" /> Strand{" "}
            {((strand / n) * 100).toFixed(0)}%
          </span>
          <span>
            <i className="swatch coil" /> Coil {((coil / n) * 100).toFixed(0)}%
          </span>
          <span className="conf-mean">
            Mean proxy {mean.toFixed(0)}
          </span>
        </div>
      </div>

      <div className="af-conf-legend" aria-label="Local confidence proxy color scale">
        <span className="af-legend-label">Local confidence proxy</span>
        <span>
          <i className="af-swatch" style={{ background: confidenceColor(95) }} />{" "}
          {confidenceBandLabel("veryHigh")}
        </span>
        <span>
          <i className="af-swatch" style={{ background: confidenceColor(80) }} />{" "}
          {confidenceBandLabel("high")}
        </span>
        <span>
          <i className="af-swatch" style={{ background: confidenceColor(60) }} />{" "}
          {confidenceBandLabel("low")}
        </span>
        <span>
          <i className="af-swatch" style={{ background: confidenceColor(35) }} />{" "}
          {confidenceBandLabel("veryLow")}
        </span>
      </div>

      <div
        ref={viewportRef}
        className="structure-2d-viewport is-fixed"
        onPointerLeave={() => setTip(null)}
        role="img"
        aria-label={
          title
            ? `${title}: AlphaFold-inspired secondary structure schematic`
            : "AlphaFold-inspired secondary structure schematic"
        }
      >
        <div className="structure-2d-content">
          <div className="track-label-row">
            <span className="track-label">SS</span>
            <div className="ss-track" aria-hidden>
              {segs.map((seg, i) => {
                const width = ((seg.end - seg.start + 1) / n) * 100;
                return (
                  <div
                    key={`${seg.type}-${seg.start}-${i}`}
                    className={`ss-seg ${
                      seg.type === "H"
                        ? "helix"
                        : seg.type === "E"
                          ? "strand"
                          : "coil"
                    }`}
                    style={{ width: `${width}%` }}
                  />
                );
              })}
            </div>
          </div>

          <div className="track-label-row">
            <span className="track-label">Proxy</span>
            <div
              className="confidence-strip"
              aria-hidden
              style={{
                background: `linear-gradient(90deg, ${confidence
                  .map((c, i) => {
                    const pct = ((i + 0.5) / n) * 100;
                    return `${confidenceColor(c)} ${pct}%`;
                  })
                  .join(", ")})`,
              }}
            />
          </div>

          <div className="track-label-row residues-row">
            <span className="track-label">AA</span>
            <div className="residue-strip labels-on">
              {sequence.split("").map((aa, i) => {
                const conf = confidence[i] ?? 50;
                const amp = rmsf?.[i] ?? 0;
                const dy =
                  animate && amp
                    ? Math.sin(phase + i * 0.55) * Math.min(4.5, amp * 1.6)
                    : 0;
                return (
                  <span
                    key={`${uid}-${aa}-${i}`}
                    className={`res conf-colored ${
                      highlight.has(i) ? "is-mut" : ""
                    } ss-${ss[i] ?? "C"}`}
                    style={{
                      background: confidenceColor(conf),
                      color: conf >= 70 ? "#0a1628" : "#1a1208",
                      transform: dy ? `translateY(${dy.toFixed(2)}px)` : undefined,
                    }}
                    onPointerEnter={(e) => showTip(e, i, aa)}
                    onPointerMove={(e) => showTip(e, i, aa)}
                    onPointerLeave={() => setTip(null)}
                  >
                    {aa}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {tip && (
          <div
            className="structure-2d-tip"
            style={{ left: tip.x, top: tip.y }}
            role="tooltip"
          >
            {tip.text}
          </div>
        )}
      </div>

      {!compact && (
        <p className="fine-print">
          AlphaFold-<em>inspired</em> 2D presentation: SS track + residue strip
          colored by a <strong>local confidence proxy</strong> (propensity
          margin × neighbor agreement) on the familiar blue→orange scale. Not
          AlphaFold / real pLDDT. Fixed viewport — zoom disabled.
        </p>
      )}
    </div>
  );
}

/** Helper to build AA[] from sanitized sequence string when needed by callers. */
export function sequenceToAA(sequence: string): AA[] {
  return sequence.split("") as AA[];
}
