/**
 * Scroll a textarea so the line containing [start, end) is visible (centers roughly).
 * Native setSelectionRange does not scroll multiline textareas to the caret.
 */
export function scrollTextareaToRange(el: HTMLTextAreaElement, start: number, end: number): void {
  const style = getComputedStyle(el);
  const lineHeightRaw = style.lineHeight;
  let lh =
    lineHeightRaw === 'normal'
      ? parseFloat(style.fontSize) * 1.45
      : parseFloat(lineHeightRaw);
  if (!Number.isFinite(lh) || lh <= 0) lh = 20;

  const textBefore = el.value.slice(0, Math.max(0, start));
  const lineIndex = textBefore.split('\n').length - 1;
  const targetY = lineIndex * lh;
  const desired = Math.max(0, targetY - el.clientHeight / 2 + lh / 2);
  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
  el.scrollTop = Math.min(desired, maxScroll);
}
