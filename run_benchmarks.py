#!/usr/bin/env python3
"""
FlameGuard empirical benchmarks (CPU / offline).

Computes Spearman ρ, Pearson r, and RMSE between the pyrolysis FR proxy
and curated TGA residual char (validation/protein_tga_loi_set.json).

Equations mirror src/lib/pyrolysis.ts + composition.ts (see MODEL_CARD.md).
No GPU. No network required.
"""

from __future__ import annotations

import json
import math
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VALIDATION = ROOT / "validation" / "protein_tga_loi_set.json"
OUT_DIR = ROOT / "benchmarks"
REPORT_MD = OUT_DIR / "benchmark_report.md"
REPORT_JSON = OUT_DIR / "benchmark_report.json"
CAL_SVG = OUT_DIR / "calibration_plot.svg"

ATOM = {"C": 12.011, "H": 1.00794, "N": 14.0067, "O": 15.999, "S": 32.065}

# Mid-chain residue formulas (dehydrated)
RESIDUE = {
    "A": (3, 5, 1, 1, 0),
    "C": (3, 5, 1, 1, 1),
    "D": (4, 5, 1, 3, 0),
    "E": (5, 7, 1, 3, 0),
    "F": (9, 9, 1, 1, 0),
    "G": (2, 3, 1, 1, 0),
    "H": (6, 7, 3, 1, 0),
    "I": (6, 11, 1, 1, 0),
    "K": (6, 12, 2, 1, 0),
    "L": (6, 11, 1, 1, 0),
    "M": (5, 9, 1, 1, 1),
    "N": (4, 6, 2, 2, 0),
    "P": (5, 7, 1, 1, 0),
    "Q": (5, 8, 2, 2, 0),
    "R": (6, 12, 4, 1, 0),
    "S": (3, 5, 1, 2, 0),
    "T": (4, 7, 1, 2, 0),
    "V": (5, 9, 1, 1, 0),
    "W": (11, 10, 2, 1, 0),
    "Y": (9, 9, 1, 2, 0),
}

AA_PROPS = {
    "A": {"aromatic": 0, "char": 0.15, "mass": 89.1},
    "C": {"aromatic": 0, "char": 0.55, "mass": 121.2},
    "D": {"aromatic": 0, "char": 0.2, "mass": 133.1},
    "E": {"aromatic": 0, "char": 0.25, "mass": 147.1},
    "F": {"aromatic": 1, "char": 0.85, "mass": 165.2},
    "G": {"aromatic": 0, "char": 0.05, "mass": 75.1},
    "H": {"aromatic": 0.6, "char": 0.7, "mass": 155.2},
    "I": {"aromatic": 0, "char": 0.2, "mass": 131.2},
    "K": {"aromatic": 0, "char": 0.55, "mass": 146.2},
    "L": {"aromatic": 0, "char": 0.2, "mass": 131.2},
    "M": {"aromatic": 0, "char": 0.35, "mass": 149.2},
    "N": {"aromatic": 0, "char": 0.45, "mass": 132.1},
    "P": {"aromatic": 0, "char": 0.4, "mass": 115.1},
    "Q": {"aromatic": 0, "char": 0.5, "mass": 146.2},
    "R": {"aromatic": 0, "char": 0.75, "mass": 174.2},
    "S": {"aromatic": 0, "char": 0.45, "mass": 105.1},
    "T": {"aromatic": 0, "char": 0.4, "mass": 119.1},
    "V": {"aromatic": 0, "char": 0.2, "mass": 117.1},
    "W": {"aromatic": 1, "char": 1.0, "mass": 204.2},
    "Y": {"aromatic": 1, "char": 0.9, "mass": 181.2},
}


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def elemental(seq: str):
    counts = {"C": 0, "H": 0, "N": 0, "O": 0, "S": 0}
    aromatic_mass = 0.0
    res_mass = 0.0
    for aa in seq:
        c, h, n, o, s = RESIDUE[aa]
        counts["C"] += c
        counts["H"] += h
        counts["N"] += n
        counts["O"] += o
        counts["S"] += s
        p = AA_PROPS[aa]
        res_mass += p["mass"]
        aromatic_mass += p["mass"] * p["aromatic"]
    if seq:
        counts["H"] += 2
        counts["O"] += 1
    total = sum(counts[k] * ATOM[k] for k in counts)
    mass_pct = {k: (counts[k] * ATOM[k] / total) * 100 for k in counts}
    h2o = 2 * ATOM["H"] + ATOM["O"]
    mass_for = res_mass + (h2o if seq else 0) or 1
    aromatic_mass_pct = (aromatic_mass / mass_for) * 100
    return mass_pct, aromatic_mass_pct


def char_forming_raw(seq: str, aromatic_mass_pct: float) -> float:
    n = len(seq) or 1
    aromatic = sum(AA_PROPS[a]["aromatic"] for a in seq) / n
    char = sum(AA_PROPS[a]["char"] for a in seq) / n
    cys = sum(1 for a in seq if a == "C") / n
    return clamp01(
        0.35 * aromatic / 0.28
        + 0.35 * char / 0.7
        + 0.15 * clamp01(cys / 0.1)
        + 0.15 * (aromatic_mass_pct / 100) / 0.35
    )


def gas_raw(mass_pct_n: float) -> float:
    return clamp01(mass_pct_n / 20.0)


def acid_raw(seq: str) -> float:
    n = len(seq) or 1
    acidic = sum(1 for a in seq if a in "DE") / n
    ck2 = 0
    for i in range(len(seq) - 3):
        if seq[i] in "ST" and seq[i + 3] in "DE":
            ck2 += 1
    runs = 0
    maxlen = 0
    cur = 0
    for a in seq + "X":
        if a in "ST":
            cur += 1
        else:
            if cur >= 3:
                runs += 1
                maxlen = max(maxlen, cur)
            cur = 0
    ck2_cue = clamp01((ck2 / n) * 8)
    poly_cue = clamp01(runs / 3 + maxlen / 12)
    acid_cue = clamp01(acidic / 0.2)
    return clamp01(0.4 * acid_cue + 0.25 * poly_cue + 0.15 * ck2_cue)


def fr_proxy(seq: str) -> float:
    mass_pct, arom_m = elemental(seq)
    c = char_forming_raw(seq, arom_m)
    g = gas_raw(mass_pct["N"])
    a = acid_raw(seq)
    return round((0.4 * c + 0.33 * g + 0.27 * a) * 100)


def pearson(xs, ys):
    n = len(xs)
    if n < 2:
        return float("nan")
    mx, my = statistics.mean(xs), statistics.mean(ys)
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    denx = math.sqrt(sum((x - mx) ** 2 for x in xs))
    deny = math.sqrt(sum((y - my) ** 2 for y in ys))
    if denx == 0 or deny == 0:
        return float("nan")
    return num / (denx * deny)


def spearman(xs, ys):
    def rank(vals):
        ordered = sorted((v, i) for i, v in enumerate(vals))
        ranks = [0.0] * len(vals)
        i = 0
        while i < len(ordered):
            j = i
            while j + 1 < len(ordered) and ordered[j + 1][0] == ordered[i][0]:
                j += 1
            avg = (i + j) / 2 + 1
            for k in range(i, j + 1):
                ranks[ordered[k][1]] = avg
            i = j + 1
        return ranks

    return pearson(rank(xs), rank(ys))


def rmse(xs, ys):
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(xs, ys)) / len(xs))


def write_calibration_svg(rows, path: Path):
    # Simple scatter: predicted FR proxy vs TGA char
    w, h = 640, 420
    pad = 50
    preds = [r["fr_proxy"] for r in rows]
    tgas = [r["tga_char_pct"] for r in rows]
    minx, maxx = min(preds) - 5, max(preds) + 5
    miny, maxy = min(tgas) - 5, max(tgas) + 5

    def sx(x):
        return pad + (x - minx) / (maxx - minx) * (w - 2 * pad)

    def sy(y):
        return h - pad - (y - miny) / (maxy - miny) * (h - 2 * pad)

    circles = "\n".join(
        f'<circle cx="{sx(r["fr_proxy"]):.1f}" cy="{sy(r["tga_char_pct"]):.1f}" '
        f'r="5" fill="#c45c26" opacity="0.85"><title>{r["id"]}</title></circle>'
        for r in rows
    )
    svg = f"""<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
  <rect width="100%" height="100%" fill="#f7f4ef"/>
  <text x="{w/2}" y="28" text-anchor="middle" font-family="Georgia, serif" font-size="16">
    FlameGuard calibration — FR proxy vs TGA char
  </text>
  <line x1="{pad}" y1="{h-pad}" x2="{w-pad}" y2="{h-pad}" stroke="#333"/>
  <line x1="{pad}" y1="{pad}" x2="{pad}" y2="{h-pad}" stroke="#333"/>
  <text x="{w/2}" y="{h-12}" text-anchor="middle" font-size="12" font-family="sans-serif">FR proxy (0–100)</text>
  <text x="16" y="{h/2}" text-anchor="middle" font-size="12" font-family="sans-serif" transform="rotate(-90 16,{h/2})">TGA char wt%</text>
  {circles}
</svg>
"""
    path.write_text(svg, encoding="utf-8")


def main() -> int:
    data = json.loads(VALIDATION.read_text(encoding="utf-8"))
    rows = []
    for e in data["entries"]:
        seq = "".join(ch for ch in e["sequence"].upper() if ch in RESIDUE)
        if len(seq) < 5:
            print(f"skip {e['id']}: too short", file=sys.stderr)
            continue
        proxy = fr_proxy(seq)
        mass_pct, _ = elemental(seq)
        rows.append(
            {
                "id": e["id"],
                "name": e["name"],
                "length": len(seq),
                "tga_char_pct": e["tga_char_pct"],
                "loi_pct": e.get("loi_pct"),
                "fr_proxy": proxy,
                "n_wt_pct": round(mass_pct["N"], 3),
            }
        )

    xs = [r["fr_proxy"] for r in rows]
    ys = [r["tga_char_pct"] for r in rows]
    sp = spearman(xs, ys)
    pe = pearson(xs, ys)
    # Scale proxy to TGA units via linear fit for RMSE interpretability
    # y ≈ a + b x
    mx, my = statistics.mean(xs), statistics.mean(ys)
    b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / (
        sum((x - mx) ** 2 for x in xs) or 1
    )
    a = my - b * mx
    fitted = [a + b * x for x in xs]
    err = rmse(fitted, ys)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_calibration_svg(rows, CAL_SVG)

    report = {
        "n": len(rows),
        "spearman_rho": sp,
        "pearson_r": pe,
        "rmse_calibrated_tga": err,
        "linear_fit": {"intercept": a, "slope": b},
        "rows": rows,
        "calibration_plot": str(CAL_SVG.relative_to(ROOT)),
        "notes": (
            "FR proxy is the intumescent-weighted quick score (not full UI overall). "
            "RMSE is after linear calibration of proxy→TGA units."
        ),
    }
    REPORT_JSON.write_text(json.dumps(report, indent=2), encoding="utf-8")

    lines = [
        "# FlameGuard benchmark report",
        "",
        f"- Entries: **{len(rows)}**",
        f"- Spearman ρ (FR proxy vs TGA char): **{sp:.3f}**",
        f"- Pearson r: **{pe:.3f}**",
        f"- RMSE (linear-calibrated proxy→TGA wt%): **{err:.2f}**",
        f"- Fit: TGA ≈ {a:.2f} + {b:.3f} × proxy",
        f"- Plot: `{CAL_SVG.relative_to(ROOT)}`",
        "",
        "| id | TGA char% | FR proxy | N wt% |",
        "|----|-----------|----------|-------|",
    ]
    for r in rows:
        lines.append(
            f"| {r['id']} | {r['tga_char_pct']} | {r['fr_proxy']} | {r['n_wt_pct']} |"
        )
    lines.append("")
    lines.append(
        "Citations live in `validation/protein_tga_loi_set.json`. "
        "This is ordinal / correlative validation — not a claim of LOI prediction."
    )
    REPORT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(json.dumps({"spearman": sp, "pearson": pe, "rmse": err, "n": len(rows)}, indent=2))
    print(f"Wrote {REPORT_MD}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
