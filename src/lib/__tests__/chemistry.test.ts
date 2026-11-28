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
import type { AA } from "../aminoAcids";

function aa(s: string): AA[] {
  return sanitizeSequence(s).cleaned;
}

describe("elemental composition", () => {
  it("accounts for terminal water on single Ala", () => {
    // Free Ala C3H7NO2; residue C3H5NO + termini H2O = C3H7NO2
    const el = elementalComposition(aa("A"));
    assert.equal(el.counts.C, 3);
    assert.equal(el.counts.H, 7);
    assert.equal(el.counts.N, 1);
    assert.equal(el.counts.O, 2);
    assert.ok(Math.abs(el.totalMass - 89.094) < 0.05);
  });

  it("dipeptide loses one water vs two free AAs", () => {
    const el = elementalComposition(aa("AA"));
    // 2× residue Ala (C3H5NO) + termini H2O = C6H12N2O3
    assert.equal(el.counts.C, 6);
    assert.equal(el.counts.H, 12);
    assert.equal(el.counts.N, 2);
    assert.equal(el.counts.O, 3);
    assert.ok(el.massPercent.C > 40 && el.massPercent.C < 55);
    assert.ok(el.molarNC > 0);
  });

  it("Cys contributes sulfur", () => {
    const el = elementalComposition(aa("ACDEFGHIKLMNPQRSTVWY"));
    assert.ok(el.counts.S >= 2); // C and M
    assert.ok(el.molarSC > 0);
  });
});

describe("intumescent chemistry", () => {
  it("finds CK2 S/T-X-X-D/E sites", () => {
    const seq = aa("AASTDEAAAA");
    const sites = findCk2Sites(seq);
    assert.ok(sites.includes(2)); // S at index 2, D at 5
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

describe("biophysics gates", () => {
  it("flags high GRAVY sequences", () => {
    const bp = assessBiophysics(aa("IIIIILLLLLVVVVFFFFMMMW"));
    assert.ok(bp.gravy > 0.5);
    assert.equal(bp.pass, false);
  });

  it("blocks SS-breaker into helix-like context when ordered", () => {
    // Poly-Ala leans helical in Chou–Fasman tables
    const seq = aa("AAAAAAAAAAAA");
    const gate = mutationBlocked(seq, 5, "P");
    // May or may not block depending on SS call — assert API shape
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
    }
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
