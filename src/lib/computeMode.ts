/**
 * Compute-mode badges shown on every analysis result.
 * Core is always Tier-1 offline CPU. Tier-2 never blocks scoring.
 */

export type ComputeModeId =
  | "tier1-offline"
  | "tier2-esm2-cpu"
  | "tier2-esmfold-api"
  | "tier2-atlas-api";

export type ComputeMode = {
  id: ComputeModeId;
  label: string;
  detail: string;
  offline: boolean;
  gpu: false; // hard invariant — FlameGuard never requires GPU
  tier2Available: boolean;
  tier2Active: boolean;
};

let tier2EsmLoaded = false;
let tier2ApiReachable = false;

/** Test / harness hooks — production UI never auto-loads heavy models. */
export function __setTier2Flags(opts: {
  esmLoaded?: boolean;
  apiReachable?: boolean;
}) {
  if (opts.esmLoaded !== undefined) tier2EsmLoaded = opts.esmLoaded;
  if (opts.apiReachable !== undefined) tier2ApiReachable = opts.apiReachable;
}

export function resolveComputeMode(opts: {
  enableTier2?: boolean;
}): ComputeMode {
  const want = !!opts.enableTier2;
  if (want && tier2EsmLoaded) {
    return {
      id: "tier2-esm2-cpu",
      label: "Tier 2 · ESM-2 CPU",
      detail:
        "Masked marginal LLR via small ESM-2 (t6_8M / t12_35M) on CPU. Core FR score still Tier-1.",
      offline: true,
      gpu: false,
      tier2Available: true,
      tier2Active: true,
    };
  }
  if (want && tier2ApiReachable) {
    return {
      id: "tier2-esmfold-api",
      label: "Tier 2 · API structure",
      detail:
        "Optional ESMFold / Atlas API when online. Core FR score still Tier-1 offline.",
      offline: false,
      gpu: false,
      tier2Available: true,
      tier2Active: true,
    };
  }
  return {
    id: "tier1-offline",
    label: "Tier 1 · Offline CPU",
    detail:
      "Always-on local chemistry + biophysics. No GPU. Works 100% offline.",
    offline: true,
    gpu: false,
    tier2Available: false,
    tier2Active: false,
  };
}
