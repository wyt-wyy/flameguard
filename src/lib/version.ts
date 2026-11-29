/** App / model provenance — bump when scoring equations or tables change. */

export const APP_VERSION = "0.4.0";
export const MODEL_VERSION = "fr-pyrolysis-v2.1";
export const MODEL_TABLE_HASH = "elemental-ciaaw-intumescent-v2.1";
export const LICENSE = "Apache-2.0";
export const REPO_URL = "https://github.com/wyt-wyy/flameguard";
export const LIVE_URL = "https://flameguard.apps.grok.bot";

export const PROVENANCE = {
  appVersion: APP_VERSION,
  modelVersion: MODEL_VERSION,
  tableHash: MODEL_TABLE_HASH,
  license: LICENSE,
  repoUrl: REPO_URL,
  liveUrl: LIVE_URL,
  runtime: "client-side · zero-GPU · Tier-1 offline · optional remote fold",
} as const;
