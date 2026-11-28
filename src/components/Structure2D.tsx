"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AA_COLORS } from "@/lib/aminoAcids";
import { ssLabel, ssSegments, type SS } from "@/lib/secondaryStructure";

type Props = {
  sequence: string;
  ss: SS[];
};

type Tip = {
  x: number;
  y: number;
  text: string;
} | null;

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 4.5;

export function Structure2D({ sequence, ss }: Props) {
  const segs = ssSegments(ss);
  const helix = ss.filter((s) => s === "H").length;
  const strand = ss.filter((s) => s === "E").length;
  const coil = ss.filter((s) => s === "C").length;
  const n = Math.max(sequence.length, 1);

  const viewportRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    pid: number;
    x: number;
    y: number;
    panX: number;
    panY: number;
  } | null>(null);
  const wheelLockRef = useRef(0);
  const rafZoomRef = useRef(0);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [tip, setTip] = useState<Tip>(null);
  const [panning, setPanning] = useState(false);

  // Keep zoom/pan across sequence edits that remount child content, but reset
  // gently when length changes a lot (new example) to avoid a blank viewport.
  const prevLenRef = useRef(sequence.length);
  useEffect(() => {
    const prev = prevLenRef.current;
    prevLenRef.current = sequence.length;
    if (Math.abs(prev - sequence.length) > 8) {
      zoomRef.current = 1;
      panRef.current = { x: 0, y: 0 };
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [sequence.length]);

  const commitTransform = useCallback((z: number, x: number, y: number) => {
    zoomRef.current = z;
    panRef.current = { x, y };
    setZoom(z);
    setPan({ x, y });
  }, []);

  const resetView = useCallback(() => {
    commitTransform(1, 0, 0);
    setTip(null);
  }, [commitTransform]);

  // Native non-passive wheel listener so preventDefault actually blocks page scroll.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const now = performance.now();
      if (now - wheelLockRef.current < 32) return;
      wheelLockRef.current = now;

      const rect = viewport.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      const oldZ = zoomRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const newZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, oldZ * factor));
      if (newZ === oldZ) return;

      const worldX = (mx - panRef.current.x) / oldZ;
      const worldY = (my - panRef.current.y) / oldZ;
      const nextX = mx - worldX * newZ;
      const nextY = my - worldY * newZ;

      cancelAnimationFrame(rafZoomRef.current);
      rafZoomRef.current = requestAnimationFrame(() => {
        commitTransform(newZ, nextX, nextY);
      });
    };

    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      viewport.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(rafZoomRef.current);
    };
  }, [commitTransform]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      pid: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
    };
    setPanning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag?.active) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    commitTransform(zoomRef.current, drag.panX + dx, drag.panY + dy);
  };

  const endPan = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current?.active) return;
    dragRef.current.active = false;
    setPanning(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const showTip = (
    e: ReactPointerEvent<HTMLElement>,
    index: number,
    aa: string,
  ) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    setTip({
      x: e.clientX - rect.left + 12,
      y: e.clientY - rect.top + 12,
      text: `${index + 1}: ${aa} · ${ssLabel(ss[index] ?? "C")}`,
    });
  };

  const labelVisible = zoom >= 1.15;

  return (
    <div className="structure-2d">
      <div className="ss-legend">
        <span>
          <i className="swatch helix" /> Helix {(helix / n * 100).toFixed(0)}%
        </span>
        <span>
          <i className="swatch strand" /> Strand {(strand / n * 100).toFixed(0)}%
        </span>
        <span>
          <i className="swatch coil" /> Coil {(coil / n * 100).toFixed(0)}%
        </span>
      </div>

      <div className="structure-2d-toolbar">
        <span className="viewer-hint">
          Scroll to zoom · drag to pan · labels at ≥115% zoom
        </span>
        <span className="zoom-readout">{Math.round(zoom * 100)}%</span>
        <button type="button" className="chip-btn" onClick={resetView}>
          Reset view
        </button>
      </div>

      <div
        ref={viewportRef}
        className={`structure-2d-viewport ${panning ? "is-panning" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        onPointerLeave={() => setTip(null)}
        role="img"
        aria-label="Zoomable secondary structure schematic"
      >
        <div
          className="structure-2d-canvas"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: "0 0",
          }}
        >
          {/* Shared content width so SS track and residues stay aligned. */}
          <div className="structure-2d-content">
            <div className="ss-track" aria-hidden>
              {segs.map((seg, i) => {
                const width = ((seg.end - seg.start + 1) / n) * 100;
                return (
                  <div
                    key={`${seg.type}-${seg.start}-${i}`}
                    className={`ss-seg ${seg.type === "H" ? "helix" : seg.type === "E" ? "strand" : "coil"}`}
                    style={{ width: `${width}%` }}
                  />
                );
              })}
            </div>

            <div
              className={`residue-strip ${labelVisible ? "labels-on" : "labels-off"}`}
            >
              {sequence.split("").map((aa, i) => (
                <span
                  key={`${aa}-${i}`}
                  className={`res ss-${ss[i] ?? "C"}`}
                  style={{ ["--aa" as string]: AA_COLORS[aa] ?? "#888" }}
                  onPointerEnter={(e) => showTip(e, i, aa)}
                  onPointerMove={(e) => showTip(e, i, aa)}
                  onPointerLeave={() => setTip(null)}
                >
                  {labelVisible ? aa : ""}
                </span>
              ))}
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

      <p className="fine-print">
        2D schematic from a Chou–Fasman-style propensity model — approximate
        secondary structure only. Zoom uses CSS transforms (fixed viewport) so
        the layout does not reflow on each wheel tick.
      </p>
    </div>
  );
}
