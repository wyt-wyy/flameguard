/** App / model provenance — bump when heuristic tables or scoring change. */

export const APP_VERSION = "0.2.0";
export const MODEL_VERSION = "fr-heuristic-v1.1";
export const MODEL_TABLE_HASH = "aa-props-v1-kyte-doolittle-char";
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
  runtime: "client-side · no GPU server",
} as const;
