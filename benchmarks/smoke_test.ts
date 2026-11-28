/**
 * Smoke: load validation set and ensure FR proxy ranks FR-leaning above soft control.
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { sanitizeSequence } from "../src/lib/sanitize";
import { quickFrProxy } from "../src/lib/pyrolysis";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(
  readFileSync(resolve(root, "validation/protein_tga_loi_set.json"), "utf8"),
);

type Entry = { id: string; sequence: string; tga_char_pct: number };
const byId = new Map<string, Entry>(
  (data.entries as Entry[]).map((e) => [e.id, e]),
);

const rich = byId.get("aromatic-fr-leaning");
const soft = byId.get("glycine-soft-control");
assert.ok(rich && soft, "missing validation entries");
const rSeq = sanitizeSequence(rich.sequence).cleaned;
const sSeq = sanitizeSequence(soft.sequence).cleaned;
const r = quickFrProxy(rSeq);
const s = quickFrProxy(sSeq);
assert.ok(r > s, `expected FR-leaning proxy ${r} > soft ${s}`);
assert.ok(rich.tga_char_pct > soft.tga_char_pct);
console.log("benchmark smoke ok", { r, s, n: data.entries.length });
