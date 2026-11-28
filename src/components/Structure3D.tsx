"use client";

import { useEffect, useRef, useState } from "react";
import type { AA } from "@/lib/aminoAcids";
import { generateRoughPdb } from "@/lib/pdbGenerator";
import type { SS } from "@/lib/secondaryStructure";

type Props = {
  sequence: AA[];
  ss: SS[];
  /** Smaller stage for side-by-side compare panes. */
  compact?: boolean;
};

type ViewerApi = {
  clear: () => void;
  addModel: (data: string, format: string) => unknown;
  setStyle: (sel: object, style: object) => void;
  zoomTo: (sel?: object) => void;
  render: () => void;
  rotate: (angle: number, axis: string) => void;
  resize?: () => void;
  setBackgroundColor?: (c: string) => void;
  setView?: (view: number[]) => void;
  getView?: () => number[];
};

type MolNS = {
  createViewer: (el: HTMLElement, opts: object) => ViewerApi;
};

declare global {
  interface Window {
    $3Dmol?: MolNS;
  }
}

function parseCa(pdb: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const line of pdb.split("\n")) {
    if (!line.startsWith("ATOM")) continue;
    out.push([
      parseFloat(line.slice(30, 38)),
      parseFloat(line.slice(38, 46)),
      parseFloat(line.slice(46, 54)),
    ]);
  }
  return out;
}

function loadLocal3Dmol(): Promise<MolNS> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("no window"));
  }
  if (window.$3Dmol?.createViewer) {
    return Promise.resolve(window.$3Dmol);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-flameguard-3dmol="1"]',
    );
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.$3Dmol) resolve(window.$3Dmol);
        else reject(new Error("3Dmol missing after load"));
      });
      existing.addEventListener("error", () => reject(new Error("script error")));
      return;
    }
    const script = document.createElement("script");
    script.src = "/3Dmol-min.js";
    script.async = true;
    script.dataset.flameguard3dmol = "1";
    script.onload = () => {
      if (window.$3Dmol?.createViewer) resolve(window.$3Dmol);
      else reject(new Error("3Dmol global missing"));
    };
    script.onerror = () => reject(new Error("failed to load local 3Dmol"));
    document.head.appendChild(script);
  });
}

function waitForSize(el: HTMLElement, signal: { cancelled: boolean }) {
  return new Promise<void>((resolve, reject) => {
    const tryReady = () => {
      if (signal.cancelled) {
        reject(new Error("cancelled"));
        return true;
      }
      if (el.clientWidth >= 40 && el.clientHeight >= 40) {
        resolve();
        return true;
      }
      return false;
    };
    if (tryReady()) return;

    const ro = new ResizeObserver(() => {
      if (tryReady()) ro.disconnect();
    });
    ro.observe(el);

    let frames = 0;
    const tick = () => {
      if (tryReady()) {
        ro.disconnect();
        return;
      }
      frames += 1;
      if (frames > 90) {
        ro.disconnect();
        reject(new Error("viewer host never sized"));
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function colorFor(s: SS) {
  return s === "H" ? "#ff6b35" : s === "E" ? "#3d9b8f" : "#8a9ba8";
}

function drawFallback(
  canvas: HTMLCanvasElement,
  coords: [number, number, number][],
  ss: SS[],
  t: number,
  userYaw: number,
  userPitch: number,
  userZoom: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx || coords.length === 0) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w < 2 || h < 2) return;
  canvas.width = Math.max(1, Math.floor(w * dpr));
  canvas.height = Math.max(1, Math.floor(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const g = ctx.createRadialGradient(
    w * 0.5,
    h * 0.4,
    10,
    w * 0.5,
    h * 0.5,
    w * 0.55,
  );
  g.addColorStop(0, "rgba(61,155,143,0.12)");
  g.addColorStop(0.5, "rgba(255,107,53,0.06)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const ang = t * 0.25 + userYaw;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const pitch = Math.max(-1.1, Math.min(1.1, userPitch));
  const projected = coords.map(([x, y, z]) => {
    const xr = x * cos + z * sin;
    const zr = -x * sin + z * cos;
    const yp = y * Math.cos(pitch) - zr * Math.sin(pitch);
    const zp = y * Math.sin(pitch) + zr * Math.cos(pitch);
    return { x: xr, y: yp - zp * 0.15, z: zp };
  });

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of projected) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const scale = ((Math.min(w, h) * 0.72) / span) * userZoom;
  const cx = w / 2;
  const cy = h / 2;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  ctx.lineWidth = 3.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 1; i < projected.length; i++) {
    const a = projected[i - 1];
    const b = projected[i];
    ctx.strokeStyle = colorFor(ss[i] ?? "C");
    ctx.beginPath();
    ctx.moveTo(cx + (a.x - midX) * scale, cy + (a.y - midY) * scale);
    ctx.lineTo(cx + (b.x - midX) * scale, cy + (b.y - midY) * scale);
    ctx.stroke();
  }

  for (let i = 0; i < projected.length; i++) {
    const p = projected[i];
    const x = cx + (p.x - midX) * scale;
    const y = cy + (p.y - midY) * scale;
    ctx.fillStyle = colorFor(ss[i] ?? "C");
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function Structure3D({ sequence, ss, compact = false }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<ViewerApi | null>(null);
  const interactingRef = useRef(false);
  const pdbRef = useRef("");
  const ssRef = useRef(ss);
  const fallbackDragRef = useRef<{
    active: boolean;
    x: number;
    y: number;
  }>({ active: false, x: 0, y: 0 });
  const fallbackPoseRef = useRef({ yaw: 0, pitch: 0.15, zoom: 1 });
  const [mode, setMode] = useState<"3dmol" | "fallback" | "loading" | "empty">(
    sequence.length ? "loading" : "empty",
  );
  const [hint, setHint] = useState("Drag to orbit · scroll to zoom");
  const confidence = "Low — local heuristic Cα trace";

  const pdb = sequence.length ? generateRoughPdb(sequence, ss) : "";
  pdbRef.current = pdb;
  ssRef.current = ss;

  useEffect(() => {
    if (!sequence.length) {
      setMode("empty");
      return;
    }

    let cancelled = false;
    let raf = 0;
    const start = performance.now();
    const signal = { cancelled: false };
    let resizeObserver: ResizeObserver | null = null;
    let interactionTimer = 0;
    let removePointerListeners: (() => void) | null = null;

    const markInteract = () => {
      interactingRef.current = true;
      window.clearTimeout(interactionTimer);
      interactionTimer = window.setTimeout(() => {
        interactingRef.current = false;
      }, 2400);
    };

    function startFallback() {
      if (cancelled) return;
      setMode("fallback");
      setHint("Drag to orbit · scroll to zoom · double-click reset");
      const coords = parseCa(pdb);
      const tick = (now: number) => {
        if (cancelled || !canvasRef.current) return;
        const pose = fallbackPoseRef.current;
        const spin = interactingRef.current
          ? 0
          : ((now - start) / 1000) * 0.35;
        drawFallback(
          canvasRef.current,
          coords,
          ss,
          spin,
          pose.yaw,
          pose.pitch,
          pose.zoom,
        );
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    async function boot() {
      setMode("loading");
      try {
        const host = hostRef.current;
        const stage = stageRef.current;
        if (!host || !stage) throw new Error("missing host");

        await waitForSize(stage, signal);
        if (cancelled) return;

        const $3Dmol = await loadLocal3Dmol();
        if (cancelled || !hostRef.current) return;

        hostRef.current.innerHTML = "";
        const viewer = $3Dmol.createViewer(hostRef.current, {
          backgroundColor: "0x14181f",
          antialias: true,
          disableFog: true,
        });
        viewer.clear();
        viewer.addModel(pdb, "pdb");

        // Backbone stick + Cα spheres, colored by secondary structure
        for (let i = 0; i < ss.length; i++) {
          const color = colorFor(ss[i] ?? "C");
          viewer.setStyle(
            { resi: i + 1 },
            {
              stick: { color, radius: 0.22 },
              sphere: { scale: 0.42, color },
            },
          );
        }
        viewer.zoomTo();
        viewer.resize?.();
        viewer.render();
        viewerRef.current = viewer;
        setMode("3dmol");
        setHint("Drag to orbit · scroll to zoom");

        // Ensure canvas fills after layout / font settle
        requestAnimationFrame(() => {
          viewer.resize?.();
          viewer.zoomTo();
          viewer.render();
        });

        resizeObserver = new ResizeObserver(() => {
          if (!viewerRef.current) return;
          viewerRef.current.resize?.();
          viewerRef.current.render();
        });
        resizeObserver.observe(stage);

        const onPointer = () => markInteract();
        stage.addEventListener("pointerdown", onPointer);
        stage.addEventListener("wheel", onPointer, { passive: true });

        const spin = () => {
          if (cancelled || !viewerRef.current) return;
          if (!interactingRef.current) {
            viewerRef.current.rotate(0.28, "y");
            viewerRef.current.render();
          }
          raf = requestAnimationFrame(spin);
        };
        raf = requestAnimationFrame(spin);

        removePointerListeners = () => {
          stage.removeEventListener("pointerdown", onPointer);
          stage.removeEventListener("wheel", onPointer);
        };
      } catch {
        if (!cancelled) startFallback();
      }
    }

    void boot();

    return () => {
      cancelled = true;
      signal.cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(interactionTimer);
      resizeObserver?.disconnect();
      removePointerListeners?.();
      viewerRef.current = null;
      if (hostRef.current) hostRef.current.innerHTML = "";
    };
  }, [pdb, ss, sequence.length]);

  useEffect(() => {
    if (mode !== "fallback") return;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const onPointerDown = (e: PointerEvent) => {
      fallbackDragRef.current = { active: true, x: e.clientX, y: e.clientY };
      interactingRef.current = true;
      stage.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!fallbackDragRef.current.active) return;
      const dx = e.clientX - fallbackDragRef.current.x;
      const dy = e.clientY - fallbackDragRef.current.y;
      fallbackDragRef.current.x = e.clientX;
      fallbackDragRef.current.y = e.clientY;
      fallbackPoseRef.current.yaw += dx * 0.01;
      fallbackPoseRef.current.pitch += dy * 0.008;
    };
    const onPointerUp = (e: PointerEvent) => {
      fallbackDragRef.current.active = false;
      try {
        stage.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      window.setTimeout(() => {
        interactingRef.current = false;
      }, 1800);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      interactingRef.current = true;
      const next = fallbackPoseRef.current.zoom * (e.deltaY < 0 ? 1.08 : 0.92);
      fallbackPoseRef.current.zoom = Math.max(0.45, Math.min(3.2, next));
    };
    const onDblClick = () => {
      fallbackPoseRef.current = { yaw: 0, pitch: 0.15, zoom: 1 };
    };

    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointercancel", onPointerUp);
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("dblclick", onDblClick);

    return () => {
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("pointercancel", onPointerUp);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("dblclick", onDblClick);
    };
  }, [mode]);

  function applySsStyles(viewer: ViewerApi, styles: SS[]) {
    for (let i = 0; i < styles.length; i++) {
      const color = colorFor(styles[i] ?? "C");
      viewer.setStyle(
        { resi: i + 1 },
        {
          stick: { color, radius: 0.22 },
          sphere: { scale: 0.42, color },
        },
      );
    }
  }

  function resetView() {
    if (mode === "3dmol" && viewerRef.current) {
      const viewer = viewerRef.current;
      const data = pdbRef.current;
      // Reload model so orientation resets (zoomTo alone keeps prior rotation).
      viewer.clear();
      viewer.addModel(data, "pdb");
      applySsStyles(viewer, ssRef.current);
      viewer.zoomTo();
      viewer.resize?.();
      viewer.render();
      interactingRef.current = false;
    }
    if (mode === "fallback") {
      fallbackPoseRef.current = { yaw: 0, pitch: 0.15, zoom: 1 };
      interactingRef.current = false;
    }
  }

  return (
    <div className={`structure-3d ${compact ? "is-compact" : ""}`}>
      <div className="viewer-meta">
        <span className="badge">{confidence}</span>
        <span className="mode-tag">
          {mode === "3dmol"
            ? "3Dmol.js (local)"
            : mode === "fallback"
              ? "Offline canvas ribbon"
              : mode === "empty"
                ? "No structure"
                : "Loading viewer…"}
        </span>
        {!compact && <span className="viewer-hint">{hint}</span>}
        {(mode === "3dmol" || mode === "fallback") && (
          <button type="button" className="chip-btn viewer-reset" onClick={resetView}>
            Reset view
          </button>
        )}
      </div>

      {!compact && (
        <div className="ss-legend viewer-ss-legend" aria-hidden>
          <span>
            <i className="swatch helix" /> Helix
          </span>
          <span>
            <i className="swatch strand" /> Strand
          </span>
          <span>
            <i className="swatch coil" /> Coil
          </span>
        </div>
      )}

      <div
        ref={stageRef}
        className={`viewer-stage ${compact ? "is-compact" : ""} ${mode === "loading" ? "is-loading" : ""} ${mode === "empty" ? "is-empty" : ""}`}
      >
        {mode === "empty" && (
          <p className="viewer-empty">Enter a sequence to render a rough Cα fold.</p>
        )}
        {mode === "loading" && (
          <p className="viewer-loading" role="status">
            Initializing 3D viewer…
          </p>
        )}
        {/* Keep host mounted & sized — never display:none during init (that collapses WebGL). */}
        <div
          ref={hostRef}
          className="mol-host"
          style={{
            opacity: mode === "3dmol" ? 1 : 0,
            pointerEvents: mode === "3dmol" ? "auto" : "none",
          }}
          aria-hidden={mode !== "3dmol"}
        />
        <canvas
          ref={canvasRef}
          className="mol-fallback"
          style={{
            opacity: mode === "fallback" ? 1 : 0,
            pointerEvents: mode === "fallback" ? "auto" : "none",
          }}
          aria-label="3D peptide backbone visualization"
        />
      </div>
      {!compact && (
        <p className="fine-print">
          Rough on-device fold from secondary-structure propensities. Not AlphaFold
          / crystal data. Works offline via local PDB generation and a canvas
          ribbon if 3Dmol cannot initialize.
        </p>
      )}
    </div>
  );
}
