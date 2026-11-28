import { AA_CODES, isAA, type AA } from "./aminoAcids";

/** Intended analyzer capacity (aa). Sequences longer than this are truncated. */
const MAX_LEN = 200;

export type SanitizeResult = {
  sequence: string;
  cleaned: AA[];
  removedCount: number;
  truncated: boolean;
  warnings: string[];
  valid: boolean;
};

/** Strip non-AA characters, uppercase, clamp length. Safe for display (no HTML). */
export function sanitizeSequence(raw: string): SanitizeResult {
  const warnings: string[] = [];
  // Drop markup first (including script/style bodies) so pasted HTML cannot
  // inject letter runs into the sequence.
  const withoutTags = String(raw ?? "")
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-zA-Z#0-9]+;/g, " ");
  const upper = withoutTags.toUpperCase().replace(/\s+/g, "");
  let removedCount = 0;
  const kept: string[] = [];

  for (const ch of upper) {
    if (isAA(ch)) {
      kept.push(ch);
    } else if (ch === "X" || ch === "B" || ch === "Z" || ch === "J" || ch === "U" || ch === "O") {
      removedCount += 1;
    } else if (/[A-Z]/.test(ch)) {
      removedCount += 1;
    } else if (ch.trim() !== "") {
      removedCount += 1;
    }
  }

  let truncated = false;
  let sequence = kept.join("");
  if (sequence.length > MAX_LEN) {
    sequence = sequence.slice(0, MAX_LEN);
    truncated = true;
    warnings.push(`Sequence truncated to ${MAX_LEN} residues for local analysis.`);
  }

  if (removedCount > 0) {
    warnings.push(`Removed ${removedCount} non-standard character(s).`);
  }

  const cleaned = sequence.split("").filter(isAA) as AA[];
  const valid = cleaned.length >= 5;

  if (cleaned.length > 0 && cleaned.length < 5) {
    warnings.push("Enter at least 5 standard amino acids for a stable score.");
  }

  return { sequence, cleaned, removedCount, truncated, warnings, valid };
}

export function escapeText(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export { AA_CODES, MAX_LEN };
