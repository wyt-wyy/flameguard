"use client";

import { AA_COLORS } from "@/lib/aminoAcids";
import { ssLabel, ssSegments, type SS } from "@/lib/secondaryStructure";

type Props = {
  sequence: string;
  ss: SS[];
};

export function Structure2D({ sequence, ss }: Props) {
  const segs = ssSegments(ss);
  const helix = ss.filter((s) => s === "H").length;
  const strand = ss.filter((s) => s === "E").length;
  const coil = ss.filter((s) => s === "C").length;
  const n = Math.max(sequence.length, 1);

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

      <div className="ss-track" role="img" aria-label="Secondary structure schematic">
        {segs.map((seg, i) => {
          const width = ((seg.end - seg.start + 1) / n) * 100;
          return (
            <div
              key={`${seg.type}-${seg.start}-${i}`}
              className={`ss-seg ${seg.type === "H" ? "helix" : seg.type === "E" ? "strand" : "coil"}`}
              style={{ width: `${width}%` }}
              title={`${ssLabel(seg.type)} ${seg.start + 1}–${seg.end + 1}`}
            />
          );
        })}
      </div>

      <div className="residue-strip">
        {sequence.split("").map((aa, i) => (
          <span
            key={`${aa}-${i}`}
            className={`res ss-${ss[i] ?? "C"}`}
            style={{ ["--aa" as string]: AA_COLORS[aa] ?? "#888" }}
            title={`${i + 1}: ${aa} · ${ssLabel(ss[i] ?? "C")}`}
          >
            {aa}
          </span>
        ))}
      </div>

      <p className="fine-print">
        2D schematic from a Chou–Fasman-style propensity model — approximate secondary structure only.
      </p>
    </div>
  );
}
