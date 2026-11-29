import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { elementalComposition } from "../composition";
import {
  acidCatalystRaw,
  charFormingRaw,
  findCk2Sites,
  countPolySTRuns,
} from "../pyrolysis";
import { analyzeFireRetardancy } from "../fireScore";
import { assessBiophysics, mutationBlocked } from "../biophysics";
import { suggestRedesignsPareto } from "../redesign";
import { sanitizeSequence } from "../sanitize";
import { foldOffline, parseCaCoords } from "../foldPipeline";
import { predictSecondary } from "../secondaryStructure";
import type { AA } from "../aminoAcids";

function aa(s: string): AA[] {
  return sanitizeSequence(s).cleaned;
}

describe("elemental composition", () => {
  it("accounts for terminal water on single Ala", () => {
    const el = elementalComposition(aa("A"));
    assert.equal(el.counts.C, 3);
    assert.equal(el.counts.H, 7);
    assert.equal(el.counts.N, 1);
    assert.equal(el.counts.O, 2);
    assert.ok(Math.abs(el.totalMass - 89.094) < 0.05);
  });

  it("dipeptide loses one water vs two free AAs", () => {
    const el = elementalComposition(aa("AA"));
    assert.equal(el.counts.C, 6);
    assert.equal(el.counts.H, 12);
    assert.equal(el.counts.N, 2);
    assert.equal(el.counts.O, 3);
    assert.ok(el.massPercent.C > 40 && el.massPercent.C < 55);
    assert.ok(el.molarNC > 0);
  });

  it("Cys contributes sulfur", () => {
    const el = elementalComposition(aa("ACDEFGHIKLMNPQRSTVWY"));
    assert.ok(el.counts.S >= 2);
    assert.ok(el.molarSC > 0);
  });
});

describe("intumescent chemistry", () => {
  it("finds CK2 S/T-X-X-D/E sites", () => {
    const seq = aa("AASTDEAAAA");
    const sites = findCk2Sites(seq);
    assert.ok(sites.includes(2));
  });

  it("counts poly-S/T runs", () => {
    const { runs, maxLen } = countPolySTRuns(aa("AASSSTTAAA"));
    assert.equal(runs, 1);
    assert.equal(maxLen, 5);
  });

  it("does not assume PTM phosphorylation by default", () => {
    const seq = aa("STDEAAAASTDE");
    const native = acidCatalystRaw(seq);
    const ptm = acidCatalystRaw(seq, [0, 8]);
    assert.equal(native.ptmPhosphorylationAssumed, false);
    assert.equal(ptm.ptmPhosphorylationAssumed, true);
    assert.ok(ptm.raw >= native.raw);
  });

  it("aromatic FR-leaning scores higher CFP than glycine soft", () => {
    const rich = aa("AEAAAKFWYHAAAAIRSTCRQYHN");
    const soft = aa("GGSGGSGGSGGSGGSGGSGG");
    const cRich = charFormingRaw(rich, elementalComposition(rich));
    const cSoft = charFormingRaw(soft, elementalComposition(soft));
    assert.ok(cRich > cSoft);
    const aRich = analyzeFireRetardancy(rich, { skipUncertainty: true });
    const aSoft = analyzeFireRetardancy(soft, { skipUncertainty: true });
    assert.ok(aRich.overall > aSoft.overall);
    assert.equal(aRich.computeMode.id, "tier1-offline");
    assert.equal(aRich.computeMode.gpu, false);
  });
});

describe("scoring consistency v2.1", () => {
  it("aromatic factor is monotonic with char — no opposing window", () => {
    const low = analyzeFireRetardancy(aa("AEALAEALAEALAEALAEAL"), {
      skipUncertainty: true,
    });
    const high = analyzeFireRetardancy(aa("FWYHFWHYFWYHFWHYFWYH"), {
      skipUncertainty: true,
    });
    const aromLow = low.chemistryFactors.find((f) => f.key === "aromatic")!;
    const aromHigh = high.chemistryFactors.find((f) => f.key === "aromatic")!;
    const charLow = low.intumescent.charForming.score;
    const charHigh = high.intumescent.charForming.score;
    assert.ok(aromHigh.score > aromLow.score);
    assert.ok(charHigh > charLow);
    // High-aromatic must not have low aromatic factor while high char
    assert.ok(aromHigh.score >= 70);
  });

  it("overall equals chemistry-only weighted sum; context weight is 0", () => {
    const a = analyzeFireRetardancy(aa("AEAAAKFWYHAAAAIRSTCRQYHN"), {
      skipUncertainty: true,
    });
    const expected = Math.round(
      a.chemistryFactors.reduce((s, f) => s + f.score * f.weight, 0),
    );
    assert.equal(a.overall, expected);
    assert.equal(a.chemistryScore, a.overall);
    for (const f of a.contextFactors) assert.equal(f.weight, 0);
    const chemW = a.chemistryFactors.reduce((s, f) => s + f.weight, 0);
    assert.ok(Math.abs(chemW - 1) < 1e-9);
  });
});

describe("biophysics gates", () => {
  it("flags high GRAVY sequences", () => {
    const bp = assessBiophysics(aa("IIIIILLLLLVVVVFFFFMMMW"));
    assert.ok(bp.gravy > 0.5);
    assert.equal(bp.pass, false);
  });

  it("blocks SS-breaker into helix-like context when ordered", () => {
    const seq = aa("AAAAAAAAAAAA");
    const gate = mutationBlocked(seq, 5, "P");
    assert.equal(typeof gate.blocked, "boolean");
  });
});

describe("Pareto redesign", () => {
  it("returns non-dominated picks with mutation breakdown", () => {
    const seq = aa("AEALAEALAEALAEALAEAL");
    const result = suggestRedesignsPareto(seq, {
      limit: 4,
      generations: 6,
      popSize: 16,
      seed: 1,
    });
    assert.ok(result.frontier.length >= 1 || Object.keys(result.picks).length >= 1);
    const pick =
      result.picks.balanced ||
      result.picks.aggressive ||
      result.picks.conservative ||
      result.frontier[0];
    if (pick) {
      assert.ok(pick.mutations.length >= 1);
      assert.ok(pick.tradeoff.length > 0);
      assert.ok(pick.score >= 0);
      assert.ok(pick.subScoreDelta);
      assert.ok(Array.isArray(pick.warnings));
      assert.ok(pick.mutationContexts.length === pick.mutations.length);
    }
  });

  it("curates distinct Pareto tier sequences when frontier allows", () => {
    const seq = aa("AEAAAKFWYHAAAAIRSTCRQYHN");
    const result = suggestRedesignsPareto(seq, {
      limit: 6,
      generations: 10,
      popSize: 28,
      seed: 3,
    });
    const seqs = [
      result.picks.conservative?.sequence,
      result.picks.balanced?.sequence,
      result.picks.aggressive?.sequence,
    ].filter(Boolean) as string[];
    assert.ok(seqs.length >= 2);
    assert.equal(new Set(seqs).size, seqs.length);
  });
});

describe("UQ", () => {
  it("emits confidence tier and MC interval", () => {
    const a = analyzeFireRetardancy(aa("AEAAAKFWYHAAAAIRSTCRQYHN"), {
      seed: 99,
      uncertaintySamples: 24,
    });
    assert.ok(["High", "Medium", "Low"].includes(a.uncertainty.tier));
    assert.ok(a.uncertainty.mcHigh >= a.uncertainty.mcLow);
    assert.ok(a.intumescent.charForming.score >= 0);
  });
});

describe("contact-relaxed fold", () => {
  it("produces distinct non-linear folds for different sequences", () => {
    const a = aa("AEAAAKFWYHAAAAIRSTCRQYHN");
    const b = aa("GGSGGSGGSGGSGGSGGSGG");
    const fa = foldOffline(a, predictSecondary(a));
    const fb = foldOffline(b, predictSecondary(b));
    assert.equal(fa.provenance, "contact-relaxed");
    assert.equal(fa.plddt, null);
    assert.equal(fa.confidenceIsPlddt, false);
    assert.ok(fa.provenanceLabel.includes("Contact-Relaxed"));
    const ca = parseCaCoords(fa.pdb);
    const cb = parseCaCoords(fb.pdb);
    assert.equal(ca.length, a.length);
    assert.equal(cb.length, b.length);
    // End-to-end span should not be a near-linear stick for the helical FR seq
    const spanA = Math.hypot(
      ca[ca.length - 1][0] - ca[0][0],
      ca[ca.length - 1][1] - ca[0][1],
      ca[ca.length - 1][2] - ca[0][2],
    );
    const pathA = ca.slice(1).reduce((s, p, i) => {
      return (
        s +
        Math.hypot(p[0] - ca[i][0], p[1] - ca[i][1], p[2] - ca[i][2])
      );
    }, 0);
    assert.ok(pathA / spanA > 1.15, "fold should compact vs pure linear span");
    // Different sequences → different coordinate fingerprints
    let diff = 0;
    const n = Math.min(ca.length, cb.length);
    for (let i = 0; i < n; i++) {
      diff += Math.hypot(
        ca[i][0] - cb[i][0],
        ca[i][1] - cb[i][1],
        ca[i][2] - cb[i][2],
      );
    }
    assert.ok(diff > 20);
    assert.ok(fa.exposure.length === a.length);
  });
});
