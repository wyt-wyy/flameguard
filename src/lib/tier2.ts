/**
 * Optional Tier-2 extensions (CPU / API only — never GPU, never required).
 *
 * - Small ESM-2 on CPU (`esm2_t6_8M` or `t12_35M`) for masked marginal LLR
 * - ESMFold / Atlas API when online
 *
 * Core FR scoring and biophysics work 100% offline without these modules.
 * This file exposes a safe stub interface; heavy weights are not bundled.
 */

import type { AA } from "./aminoAcids";
import { __setTier2Flags } from "./computeMode";

export type Tier2LlRResult = {
  available: false | true;
  mode: "unavailable" | "esm2-cpu" | "api";
  meanLLR?: number;
  detail: string;
};

export type Tier2StructureResult = {
  available: false | true;
  mode: "unavailable" | "esmfold-api" | "atlas-api";
  detail: string;
};

/**
 * Attempt optional ESM-2 CPU LLR. Returns unavailable unless a host adapter
 * registers a backend (kept out of the browser bundle by default).
 */
export async function optionalEsm2LlR(
  _seq: AA[],
): Promise<Tier2LlRResult> {
  return {
    available: false,
    mode: "unavailable",
    detail:
      "ESM-2 CPU adapter not loaded. Install optional worker to enable masked marginal LLR (t6_8M / t12_35M). Core score unaffected.",
  };
}

export async function optionalStructureApi(
  _seq: AA[],
): Promise<Tier2StructureResult> {
  return {
    available: false,
    mode: "unavailable",
    detail:
      "ESMFold / Atlas API not configured. Core offline structure remains Chou–Fasman + local Cα.",
  };
}

/** Enable Tier-2 mode badge in tests / Node harnesses without shipping weights. */
export function enableTier2Harness(kind: "esm2-cpu" | "api") {
  if (kind === "esm2-cpu") __setTier2Flags({ esmLoaded: true });
  else __setTier2Flags({ apiReachable: true });
}

export function disableTier2Harness() {
  __setTier2Flags({ esmLoaded: false, apiReachable: false });
}
