#!/usr/bin/env npx tsx
/**
 * FlameGuard CLI — batch FASTA screening (CPU / offline).
 *
 * Usage:
 *   npx tsx scripts/cli.ts screen path/to/seqs.fasta [--json]
 *   npx tsx scripts/cli.ts design SEQUENCE [--host ecoli|pichia]
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isAA, type AA } from "../src/lib/aminoAcids";
import { analyzeFireRetardancy } from "../src/lib/fireScore";
import { sanitizeSequence } from "../src/lib/sanitize";
import {
  buildDesignCard,
  designCardToJson,
  designCardToMarkdown,
} from "../src/lib/designCard";
import { suggestRedesignsPareto } from "../src/lib/redesign";

function parseFasta(text: string): { id: string; seq: string }[] {
  const out: { id: string; seq: string }[] = [];
  let id = "seq";
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) {
      out.push({ id, seq: buf.join("").toUpperCase().replace(/[^A-Z]/g, "") });
      buf = [];
    }
  };
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith(">")) {
      flush();
      id = line.slice(1).trim() || `seq${out.length + 1}`;
    } else {
      buf.push(line.trim());
    }
  }
  flush();
  return out;
}

function screen(fastaPath: string, asJson: boolean) {
  const text = readFileSync(resolve(fastaPath), "utf8");
  const entries = parseFasta(text);
  const rows = entries.map((e) => {
    const s = sanitizeSequence(e.seq);
    if (!s.valid) {
      return {
        id: e.id,
        ok: false,
        reason: s.warnings.join("; ") || "invalid",
      };
    }
    const a = analyzeFireRetardancy(s.cleaned, { seed: 42 });
    return {
      id: e.id,
      ok: true,
      length: s.cleaned.length,
      overall: a.overall,
      grade: a.grade,
      confidence: a.uncertainty.tier,
      mcInterval: [a.uncertainty.mcLow, a.uncertainty.mcHigh],
      mode: a.computeMode.label,
      char: a.intumescent.charForming.score,
      gas: a.intumescent.gasDilution.score,
      acid: a.intumescent.acidCatalyst.score,
      developability: a.biophysics.developability,
      n_wt: a.elemental.massPercent.N,
      gravy: a.biophysics.gravy,
    };
  });

  if (asJson) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    console.log(
      "id\tok\tlength\toverall\tgrade\tconfidence\tmode\tchar\tgas\tacid\tdev\tNwt\tGRAVY",
    );
    for (const r of rows) {
      if (!r.ok) {
        console.log(`${r.id}\tfalse\t\t\t\t\t${(r as { reason?: string }).reason}`);
        continue;
      }
      const x = r as Record<string, unknown>;
      console.log(
        [
          x.id,
          true,
          x.length,
          x.overall,
          x.grade,
          x.confidence,
          x.mode,
          x.char,
          x.gas,
          x.acid,
          x.developability,
          typeof x.n_wt === "number" ? (x.n_wt as number).toFixed(2) : "",
          typeof x.gravy === "number" ? (x.gravy as number).toFixed(2) : "",
        ].join("\t"),
      );
    }
  }
}

function design(seqRaw: string, host: "ecoli" | "pichia") {
  const s = sanitizeSequence(seqRaw);
  if (!s.valid) {
    console.error(s.warnings.join("\n"));
    process.exit(1);
  }
  const analysis = analyzeFireRetardancy(s.cleaned);
  const card = buildDesignCard({
    sequence: s.sequence,
    residues: s.cleaned,
    analysis,
    host,
  });
  const pareto = suggestRedesignsPareto(s.cleaned, { limit: 3 });
  const outDir = resolve("benchmarks");
  writeFileSync(resolve(outDir, "last_design_card.json"), designCardToJson(card));
  writeFileSync(
    resolve(outDir, "last_design_card.md"),
    designCardToMarkdown(card),
  );
  console.log(designCardToMarkdown(card));
  console.log("\n## Pareto picks");
  for (const [k, v] of Object.entries(pareto.picks)) {
    if (!v) continue;
    console.log(
      `- ${k}: score ${v.score} (Δ${v.deltaScore}), edits ${v.mutations.length}, ${v.tradeoff}`,
    );
  }
}

function main() {
  const [, , cmd, ...rest] = process.argv;
  if (cmd === "screen") {
    const json = rest.includes("--json");
    const path = rest.find((a) => !a.startsWith("--"));
    if (!path) {
      console.error("Usage: cli.ts screen <file.fasta> [--json]");
      process.exit(1);
    }
    screen(path, json);
    return;
  }
  if (cmd === "design") {
    const hostArg = rest.find((a) => a.startsWith("--host="));
    const host = (hostArg?.split("=")[1] as "ecoli" | "pichia") || "ecoli";
    const seq = rest.find((a) => !a.startsWith("--"));
    if (!seq) {
      console.error("Usage: cli.ts design SEQUENCE [--host=ecoli|pichia]");
      process.exit(1);
    }
    design(seq, host);
    return;
  }
  console.error("Commands: screen | design");
  process.exit(1);
}

main();
