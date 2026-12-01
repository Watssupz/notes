export const HIGHLIGHT_KINDS = [
  "sig",
  "aux",
  "verb",
  "rule",
  "err",
  "ok",
  "em",
] as const;

export type HighlightKind = (typeof HIGHLIGHT_KINDS)[number];

const KIND_SET: ReadonlySet<string> = new Set(HIGHLIGHT_KINDS);

export type GrammarSegment =
  | { type: "text"; text: string }
  | {
      type: "token";
      kind: HighlightKind;
      text: string;
      legacy?: boolean;
      attachedLeft: boolean;
      attachedRight: boolean;
    };

export type ParseGrammarOptions = {
  /**
   * Support legacy `«...»` and `<<...>>` highlight markers as `em`.
   * Set `false` for explicit-only mode where guillemets/double-angles remain literal quotes.
   * Default: `true` for backward compatibility.
   */
  legacyMarkers?: boolean;
};

export type GrammarAuditIssueKind =
  | "unclosed-marker"
  | "unknown-kind"
  | "nested-marker"
  | "empty-marker"
  | "legacy-marker";

export type GrammarAuditIssue = {
  kind: GrammarAuditIssueKind;
  index: number;
  snippet: string;
};

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[\p{L}\p{N}'’]/u.test(ch);
}

function pushText(segments: GrammarSegment[], chunk: string) {
  if (!chunk) return;
  const last = segments[segments.length - 1];
  if (last && last.type === "text") {
    last.text += chunk;
  } else {
    segments.push({ type: "text", text: chunk });
  }
}

/**
 * Parses grammar highlight markers safely into plain text and typed token segments.
 *
 * Official syntax:
 *   `[[sig:...]]`, `[[aux:...]]`, `[[verb:...]]`, `[[rule:...]]`,
 *   `[[err:...]]`, `[[ok:...]]`, `[[em:...]]`
 *
 * Legacy transition syntax (when `legacyMarkers !== false`):
 *   `<<...>>` and `«...»` -> parsed as `em`.
 *
 * Escaping literal quotes / brackets:
 *   `\[[`, `\«`, `\»`, `\<<`, `\>>` render as literal `[[`, `«`, `»`, `<<`, `>>`.
 *
 * Invalid, unclosed, nested, or unknown-kind markers are preserved verbatim as text
 * (never swallowed) and can be detected via `auditGrammarText`.
 */
export function parseGrammarText(
  input: string,
  options: ParseGrammarOptions = {},
): GrammarSegment[] {
  const legacyMarkers = options.legacyMarkers ?? true;
  const segments: GrammarSegment[] = [];
  const len = input.length;
  let i = 0;

  while (i < len) {
    // Escaped sequences so real quotes or literal brackets are preserved intact
    if (input[i] === "\\") {
      if (input.startsWith("\\[[", i)) {
        pushText(segments, "[[");
        i += 3;
        continue;
      }
      if (input.startsWith("\\<<", i)) {
        pushText(segments, "<<");
        i += 3;
        continue;
      }
      if (input.startsWith("\\>>", i)) {
        pushText(segments, ">>");
        i += 3;
        continue;
      }
      if (input[i + 1] === "«" || input[i + 1] === "»") {
        pushText(segments, input[i + 1]);
        i += 2;
        continue;
      }
    }

    // Explicit semantic marker: [[kind:content]]
    if (input[i] === "[" && input[i + 1] === "[") {
      const closeIdx = input.indexOf("]]", i + 2);
      const nextOpenIdx = input.indexOf("[[", i + 2);

      // Unclosed or nested `[[` before `]]`: keep outer `[[` as literal text so nothing is swallowed
      if (closeIdx === -1 || (nextOpenIdx !== -1 && nextOpenIdx < closeIdx)) {
        pushText(segments, "[[");
        i += 2;
        continue;
      }

      const inner = input.slice(i + 2, closeIdx);
      const colonIdx = inner.indexOf(":");
      if (colonIdx > 0) {
        const rawKind = inner.slice(0, colonIdx);
        const content = inner.slice(colonIdx + 1);
        if (KIND_SET.has(rawKind) && content.length > 0) {
          const prevChar = i > 0 ? input[i - 1] : undefined;
          const nextChar = closeIdx + 2 < len ? input[closeIdx + 2] : undefined;
          segments.push({
            type: "token",
            kind: rawKind as HighlightKind,
            text: content,
            attachedLeft: isWordChar(prevChar),
            attachedRight: isWordChar(nextChar),
          });
          i = closeIdx + 2;
          continue;
        }
      }

      // Unknown kind or empty content: keep original text verbatim
      pushText(segments, input.slice(i, closeIdx + 2));
      i = closeIdx + 2;
      continue;
    }

    // Legacy `<<...>>` marker
    if (legacyMarkers && input[i] === "<" && input[i + 1] === "<") {
      const closeIdx = input.indexOf(">>", i + 2);
      const nextOpenIdx = input.indexOf("<<", i + 2);
      if (
        closeIdx !== -1 &&
        (nextOpenIdx === -1 || nextOpenIdx > closeIdx)
      ) {
        const content = input.slice(i + 2, closeIdx);
        if (
          content.length > 0 &&
          !content.includes("<") &&
          !content.includes(">") &&
          !content.includes("[[")
        ) {
          const prevChar = i > 0 ? input[i - 1] : undefined;
          const nextChar = closeIdx + 2 < len ? input[closeIdx + 2] : undefined;
          segments.push({
            type: "token",
            kind: "em",
            text: content,
            legacy: true,
            attachedLeft: isWordChar(prevChar),
            attachedRight: isWordChar(nextChar),
          });
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // Legacy `«...»` marker
    if (legacyMarkers && input[i] === "«") {
      const closeIdx = input.indexOf("»", i + 1);
      const nextOpenIdx = input.indexOf("«", i + 1);
      if (
        closeIdx !== -1 &&
        (nextOpenIdx === -1 || nextOpenIdx > closeIdx)
      ) {
        const content = input.slice(i + 1, closeIdx);
        if (content.length > 0 && !content.includes("[[")) {
          const prevChar = i > 0 ? input[i - 1] : undefined;
          const nextChar = closeIdx + 1 < len ? input[closeIdx + 1] : undefined;
          segments.push({
            type: "token",
            kind: "em",
            text: content,
            legacy: true,
            attachedLeft: isWordChar(prevChar),
            attachedRight: isWordChar(nextChar),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    pushText(segments, input[i]);
    i += 1;
  }

  return segments;
}

/**
 * Extracts the exact plain text as rendered in the DOM (useful for testing
 * that contractions, punctuation, and spacing are never altered).
 */
export function extractPlainGrammarText(
  input: string,
  options: ParseGrammarOptions = {},
): string {
  return parseGrammarText(input, options)
    .map((seg) => seg.text)
    .join("");
}

/**
 * Audits a grammar text string for malformed, unknown-kind, nested, unclosed,
 * empty, or unmigrated legacy markers without mutating content.
 */
export function auditGrammarText(
  input: string,
  options: { reportLegacy?: boolean } = {},
): GrammarAuditIssue[] {
  const reportLegacy = options.reportLegacy ?? true;
  const issues: GrammarAuditIssue[] = [];
  const len = input.length;
  let i = 0;

  while (i < len) {
    if (input[i] === "\\") {
      if (
        input.startsWith("\\[[", i) ||
        input.startsWith("\\<<", i) ||
        input.startsWith("\\>>", i)
      ) {
        i += 3;
        continue;
      }
      if (input[i + 1] === "«" || input[i + 1] === "»") {
        i += 2;
        continue;
      }
    }

    if (input[i] === "[" && input[i + 1] === "[") {
      const closeIdx = input.indexOf("]]", i + 2);
      const nextOpenIdx = input.indexOf("[[", i + 2);

      if (closeIdx === -1) {
        issues.push({
          kind: "unclosed-marker",
          index: i,
          snippet: input.slice(i, Math.min(len, i + 32)),
        });
        i += 2;
        continue;
      }

      if (nextOpenIdx !== -1 && nextOpenIdx < closeIdx) {
        issues.push({
          kind: "nested-marker",
          index: i,
          snippet: input.slice(i, Math.min(len, closeIdx + 2)),
        });
        i += 2;
        continue;
      }

      const inner = input.slice(i + 2, closeIdx);
      const colonIdx = inner.indexOf(":");
      if (colonIdx <= 0) {
        issues.push({
          kind: "unknown-kind",
          index: i,
          snippet: input.slice(i, closeIdx + 2),
        });
      } else {
        const rawKind = inner.slice(0, colonIdx);
        const content = inner.slice(colonIdx + 1);
        if (!KIND_SET.has(rawKind)) {
          issues.push({
            kind: "unknown-kind",
            index: i,
            snippet: input.slice(i, closeIdx + 2),
          });
        } else if (content.trim().length === 0) {
          issues.push({
            kind: "empty-marker",
            index: i,
            snippet: input.slice(i, closeIdx + 2),
          });
        }
      }
      i = closeIdx + 2;
      continue;
    }

    if (reportLegacy) {
      if (input[i] === "<" && input[i + 1] === "<") {
        const closeIdx = input.indexOf(">>", i + 2);
        if (closeIdx !== -1) {
          issues.push({
            kind: "legacy-marker",
            index: i,
            snippet: input.slice(i, closeIdx + 2),
          });
          i = closeIdx + 2;
          continue;
        }
      }
      if (input[i] === "«") {
        const closeIdx = input.indexOf("»", i + 1);
        if (closeIdx !== -1) {
          issues.push({
            kind: "legacy-marker",
            index: i,
            snippet: input.slice(i, closeIdx + 1),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    i += 1;
  }

  return issues;
}
