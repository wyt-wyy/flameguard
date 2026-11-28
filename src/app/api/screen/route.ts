import { NextResponse } from "next/server";
import { sanitizeSequence } from "@/lib/sanitize";
import { analyzeFireRetardancy } from "@/lib/fireScore";
import { isAA, type AA } from "@/lib/aminoAcids";

export const runtime = "nodejs";

function parseFasta(text: string): { id: string; seq: string }[] {
  const out: { id: string; seq: string }[] = [];
  let id = "seq";
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) {
      out.push({
        id,
        seq: buf.join("").toUpperCase().replace(/[^A-Z]/g, ""),
      });
      buf = [];
    }
  };
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith(">")) {
      flush();
      id = line.slice(1).trim() || `seq${out.length + 1}`;
    } else buf.push(line.trim());
  }
  flush();
  return out;
}

/**
 * POST /api/screen — batch FASTA or JSON sequences (CPU, no GPU).
 * Body: { fasta?: string, sequences?: {id, sequence}[] }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    let entries: { id: string; seq: string }[] = [];
    if (typeof body.fasta === "string") {
      entries = parseFasta(body.fasta);
    } else if (Array.isArray(body.sequences)) {
      entries = body.sequences.map(
        (s: { id?: string; sequence?: string }, i: number) => ({
          id: s.id ?? `seq${i + 1}`,
          seq: String(s.sequence ?? ""),
        }),
      );
    } else {
      return NextResponse.json(
        { error: "Provide fasta string or sequences array." },
        { status: 400 },
      );
    }

    if (entries.length > 200) {
      return NextResponse.json(
        { error: "Max 200 sequences per request." },
        { status: 400 },
      );
    }

    const results = entries.map((e) => {
      const s = sanitizeSequence(e.seq);
      if (!s.valid) {
        return { id: e.id, ok: false as const, warnings: s.warnings };
      }
      const residues = s.cleaned.filter(isAA) as AA[];
      const a = analyzeFireRetardancy(residues, { seed: 42 });
      return {
        id: e.id,
        ok: true as const,
        sequence: s.sequence,
        overall: a.overall,
        grade: a.grade,
        confidence: a.uncertainty.tier,
        mcLow: a.uncertainty.mcLow,
        mcHigh: a.uncertainty.mcHigh,
        mode: a.computeMode,
        intumescent: a.intumescent,
        biophysics: {
          developability: a.biophysics.developability,
          gravy: a.biophysics.gravy,
          pI: a.biophysics.pI,
          pass: a.biophysics.pass,
        },
        elemental: a.elemental.massPercent,
      };
    });

    return NextResponse.json({
      format: "flameguard-batch-screen",
      count: results.length,
      results,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "screen failed" },
      { status: 500 },
    );
  }
}
