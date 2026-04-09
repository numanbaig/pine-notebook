/** Whitespace-split query into non-empty tokens (case preserved for display; matching is lowercased). */
export function tokenizeQuery(query: string): string[] {
  return query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

/** Every token must appear in text (substring, case-insensitive). */
export function matchesTokens(text: string | null | undefined, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const lower = (text ?? '').toLowerCase();
  return tokens.every((t) => lower.includes(t.toLowerCase()));
}

/** Concatenate fields for block-style matching (label + content). */
export function blockSearchText(label: string, content: string): string {
  return `${label}\n${content}`;
}

/** Score for sorting: higher = better. Label-only hits rank above content-only. */
export function tokenMatchScore(label: string, content: string, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const l = label.toLowerCase();
  const c = content.toLowerCase();
  let score = 0;
  for (const t of tokens) {
    const tl = t.toLowerCase();
    if (l.includes(tl)) score += 2;
    else if (c.includes(tl)) score += 1;
  }
  return score;
}

const SNIPPET_LINE_COUNT = 3;

/** First window of up to `SNIPPET_LINE_COUNT` lines where all tokens appear; else first line with any token + following lines. */
export function snippetLinesAroundMatch(fullText: string, tokens: string[]): string {
  const text = fullText ?? '';
  if (!text.trim()) return '';
  const lines = text.split(/\r?\n/);
  if (tokens.length === 0) {
    return lines.slice(0, SNIPPET_LINE_COUNT).join('\n');
  }
  for (let i = 0; i < lines.length; i++) {
    const window = lines.slice(i, i + SNIPPET_LINE_COUNT).join('\n');
    if (matchesTokens(window, tokens)) {
      return window;
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toLowerCase();
    if (tokens.some((t) => line.includes(t.toLowerCase()))) {
      return lines.slice(i, i + SNIPPET_LINE_COUNT).join('\n');
    }
  }
  return lines.slice(0, Math.min(SNIPPET_LINE_COUNT, lines.length)).join('\n');
}

/** Smallest span covering the first occurrence of each token (for textarea/title selection). */
export function findInclusiveMatchRange(text: string, tokens: string[]): { start: number; end: number } | null {
  if (tokens.length === 0) return null;
  const lower = text.toLowerCase();
  let minStart = text.length;
  let maxEnd = 0;
  let any = false;
  for (const t of tokens) {
    const tl = t.toLowerCase();
    const idx = lower.indexOf(tl);
    if (idx < 0) return null;
    any = true;
    minStart = Math.min(minStart, idx);
    maxEnd = Math.max(maxEnd, idx + t.length);
  }
  if (!any) return null;
  return { start: minStart, end: maxEnd };
}

/** Prefer a match range in block content, then in label. */
export function findRangeInBlockContentOrLabel(
  label: string,
  content: string,
  tokens: string[]
): { field: 'content' | 'label'; start: number; end: number } | null {
  const inC = findInclusiveMatchRange(content, tokens);
  if (inC) return { field: 'content', ...inC };
  const inL = findInclusiveMatchRange(label, tokens);
  if (inL) return { field: 'label', ...inL };
  return null;
}
