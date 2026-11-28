"use client";

import { useEffect, useRef, useState } from "react";
import type { AA } from "@/lib/aminoAcids";
import { generateRoughPdb } from "@/lib/pdbGenerator";
import type { SS } from "@/lib/secondaryStructure";

type Props = {
  sequence: AA[];
  ss: SS[];
};

type ViewerApi = {
  clear: () => void;
  addModel: (data: string, format: string) => unknown;
  setStyle: (sel: object, style: object) => void;
  zoomTo: () => void;
  render: () => void;
  rotate: (angle: number, axis: string) => void;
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

function drawFallback(
  canvas: HTMLCanvasElement,
  coords: [number, number, number][],
  ss: SS[],
  t: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx || coords.length === 0) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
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

  const ang = t * 0.4;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const projected = coords.map(([x, y, z]) => {
    const xr = x * cos + z * sin;
    const zr = -x * sin + z * cos;
    return { x: xr, y: y - zr * 0.35, z: zr };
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
  const scale = (Math.min(w, h) * 0.72) / span;
  const cx = w / 2;
  const cy = h / 2;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const colorFor = (s: SS) =>
    s === "H" ? "#ff6b35" : s === "E" ? "#3d9b8f" : "#8a9ba8";

  ctx.lineWidth = 3.2;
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
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function Structure3D({ sequence, ss }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<ViewerApi | null>(null);
  const [mode, setMode] = useState<"3dmol" | "fallback" | "loading">("loading");
  const confidence = "Low — local heuristic Cα trace";

  const pdb = generateRoughPdb(sequence, ss);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    const start = performance.now();

    function startFallback() {
      if (cancelled) return;
      setMode("fallback");
      const coords = parseCa(pdb);
      const tick = (now: number) => {
        if (cancelled || !canvasRef.current) return;
        drawFallback(canvasRef.current, coords, ss, (now - start) / 1000);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    async function boot() {
      setMode("loading");
      try {
        const $3Dmol = await loadLocal3Dmol();
        if (cancelled || !hostRef.current) return;

        hostRef.current.innerHTML = "";
        const viewer = $3Dmol.createViewer(hostRef.current, {
          backgroundColor: "0x14181f",
          antialias: true,
        });
        viewer.clear();
        viewer.addModel(pdb, "pdb");
        const colorFor = (s: SS) =>
          s === "H" ? "#ff6b35" : s === "E" ? "#3d9b8f" : "#8a9ba8";
        // Color each Cα by secondary-structure class (clearer than spectrum on CA-only)
        for (let i = 0; i < ss.length; i++) {
          const color = colorFor(ss[i] ?? "C");
          viewer.setStyle(
            { resi: i + 1 },
            {
              line: { color, linewidth: 4 },
              sphere: { scale: 0.38, color },
            },
          );
        }
        viewer.zoomTo();
        viewer.render();
        viewerRef.current = viewer;
        setMode("3dmol");

        const spin = () => {
          if (cancelled || !viewerRef.current) return;
          viewerRef.current.rotate(0.35, "y");
          viewerRef.current.render();
          raf = requestAnimationFrame(spin);
        };
        raf = requestAnimationFrame(spin);
      } catch {
        startFallback();
      }
    }

    boot();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      viewerRef.current = null;
      if (hostRef.current) hostRef.current.innerHTML = "";
    };
  }, [pdb, ss]);

  return (
    <div className="structure-3d">
      <div className="viewer-meta">
        <span className="badge">{confidence}</span>
        <span className="mode-tag">
          {mode === "3dmol"
            ? "3Dmol.js (local)"
            : mode === "fallback"
              ? "Offline canvas ribbon"
              : "Loading…"}
        </span>
      </div>
      <div className="viewer-stage">
        <div
          ref={hostRef}
          className="mol-host"
          style={{ display: mode === "3dmol" ? "block" : "none" }}
        />
        <canvas
          ref={canvasRef}
          className="mol-fallback"
          style={{ display: mode !== "3dmol" ? "block" : "none" }}
          aria-label="3D peptide backbone visualization"
        />
      </div>
      <p className="fine-print">
        Rough on-device fold from secondary-structure propensities. Not AlphaFold
        / crystal data. Works offline via local PDB generation and a canvas
        ribbon if 3Dmol cannot initialize.
      </p>
    </div>
  );
}
