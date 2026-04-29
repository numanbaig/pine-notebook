import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAppStore } from '../store/appStore';
import { useClipboard } from '../hooks/useClipboard';
import { highlightTokens } from '../utils/searchHighlight';

export default function GlobalSearch() {
  const { globalSearchOpen, setGlobalSearchOpen, selectPage } = useAppStore();
  const { copy, copiedId } = useClipboard();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const queryRef = useRef('');
  const resultsRef = useRef<SearchResult[]>([]);
  const selectedIndexRef = useRef(0);

  queryRef.current = query;
  resultsRef.current = results;
  selectedIndexRef.current = selectedIndex;

  useEffect(() => {
    if (globalSearchOpen && inputRef.current) {
      inputRef.current.focus();
      setQuery('');
      setResults([]);
      setSelectedIndex(0);
    }
  }, [globalSearchOpen]);

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const res = await window.notebook.globalSearch(q);
      setResults(res);
      setSelectedIndex(0);
    } catch {
      setResults([]);
    }
    setIsSearching(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => doSearch(query), 150);
    return () => clearTimeout(timer);
  }, [query, doSearch]);

  useEffect(() => {
    const el = document.querySelector(`[data-search-result-index="${selectedIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const openResult = useCallback(
    async (result: SearchResult) => {
      const q = queryRef.current.trim();
      const kind: GlobalSearchJump['kind'] =
        result.matchSource === 'title' ? 'title' : result.blockType === 'notes' ? 'notes' : 'block';
      useAppStore.getState().setGlobalSearchJump({
        pageId: result.pageId,
        query: q,
        blockId: result.blockId ?? undefined,
        kind,
      });
      setGlobalSearchOpen(false);
      await selectPage(result.pageId);
    },
    [selectPage, setGlobalSearchOpen]
  );

  const openSelected = useCallback(() => {
    const result = resultsRef.current[selectedIndexRef.current];
    if (result) void openResult(result);
  }, [openResult]);

  const copySelected = useCallback(() => {
    const result = resultsRef.current[selectedIndexRef.current];
    if (!result) return;
    const text = getCopyableText(result);
    if (text) void copy(text, copyKeyForResult(result));
  }, [copy]);

  /** Capture phase so Esc / Enter work even when focus is on a row button, not the input. */
  useEffect(() => {
    if (!globalSearchOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === 'c' || e.key === 'C')) {
        if (resultsRef.current.length === 0) return;
        const active = document.activeElement;
        if (active instanceof HTMLInputElement && active === inputRef.current) {
          if (active.selectionStart !== active.selectionEnd) return;
        }
        e.preventDefault();
        e.stopPropagation();
        copySelected();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setGlobalSearchOpen(false);
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        const len = resultsRef.current.length;
        setSelectedIndex((i) => Math.min(i + 1, Math.max(0, len - 1)));
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => Math.max(i - 1, 0));
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (e.shiftKey) {
          copySelected();
        } else {
          openSelected();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [globalSearchOpen, setGlobalSearchOpen, openSelected, copySelected]);

  if (!globalSearchOpen) return null;

  const grouped = groupByPage(results);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] bg-black/50 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) setGlobalSearchOpen(false);
      }}
    >
      <div className="w-full max-w-2xl bg-th-surface border border-th-border rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-th-border/50">
          <svg className="w-5 h-5 text-th-fg-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, block labels, and content (words: all must match)…"
            className="flex-1 bg-transparent text-th-fg placeholder-th-fg-4 outline-none text-base"
          />
          <kbd className="px-2 py-0.5 rounded bg-th-raised text-th-fg-4 text-xs font-mono">Esc</kbd>
        </div>

        <div className="max-h-[50vh] overflow-y-auto">
          {query.trim() && results.length === 0 && !isSearching && (
            <div className="px-5 py-8 text-center text-th-fg-4 text-sm">No results for &quot;{query}&quot;</div>
          )}

          {isSearching && <div className="px-5 py-4 text-center text-th-fg-4 text-sm">Searching...</div>}

          {grouped.map(([pageId, pageTitle, items]) => (
            <div key={pageId} className="border-b border-th-border/30 last:border-0">
              <div className="px-5 py-2 text-xs font-medium text-th-fg-4 uppercase tracking-wide bg-th-raised/30">
                {highlightTokens(pageTitle as string, query)}
              </div>
              {items.map((result, idx) => {
                const globalIdx = results.indexOf(result);
                const isSelected = globalIdx === selectedIndex;
                const copyKey = copyKeyForResult(result);
                const didCopy = copiedId === copyKey;
                return (
                  <div
                    key={`${pageId}-${idx}-${result.blockId ?? result.matchSource}-${result.snippet?.slice(0, 20)}`}
                    data-search-result-index={globalIdx}
                    className={`flex items-center gap-2 px-5 py-3 transition-colors ${
                      isSelected ? 'bg-emerald-600/15' : 'hover:bg-th-raised/50'
                    }`}
                  >
                    <button
                      type="button"
                      className="flex-1 min-w-0 text-left cursor-pointer"
                      onClick={() => {
                        const text = getCopyableText(result);
                        if (text) void copy(text, copyKey);
                      }}
                    >
                      {result.blockLabel && (
                        <div className="text-xs text-th-fg-3 mb-0.5">{highlightTokens(result.blockLabel, query)}</div>
                      )}
                      <div className="text-sm text-th-fg break-all line-clamp-3">{highlightTokens(result.snippet, query)}</div>
                      {result.blockType && (
                        <span className="text-[10px] text-th-fg-4 uppercase mt-0.5 inline-block">{result.blockType}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void openResult(result);
                      }}
                      className="shrink-0 px-2 py-1.5 rounded-md text-xs text-th-fg-3 hover:text-th-fg hover:bg-th-overlay transition-colors"
                      title="Open page"
                    >
                      Open
                    </button>
                    {getCopyableText(result) && (
                      <span className="shrink-0 text-[10px] text-th-fg-4 w-14 text-center" aria-hidden>
                        {didCopy ? 'Copied' : ''}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {results.length > 0 && (
          <div className="px-5 py-2 border-t border-th-border/50 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-th-fg-4">
            <span>
              <kbd className="px-1 py-0.5 rounded bg-th-raised font-mono">↑↓</kbd> navigate
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-th-raised font-mono">Enter</kbd> open page
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-th-raised font-mono">Shift+Enter</kbd> copy
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-th-raised font-mono">
                {navigator.platform.includes('Mac') ? '⌘C' : 'Ctrl+C'}
              </kbd>{' '}
              copy match
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-th-raised font-mono">Click row</kbd> copy
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-th-raised font-mono">Esc</kbd> close
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function getCopyableText(r: SearchResult): string {
  if (r.matchSource === 'title') return r.pageTitle ?? '';
  if (r.blockType === 'notes') return r.blockContent ?? r.snippet ?? '';
  return r.blockContent ?? '';
}

function copyKeyForResult(r: SearchResult): string {
  if (r.blockId) return r.blockId;
  return `page-${r.pageId}-${r.matchSource}`;
}

function groupByPage(results: SearchResult[]): [string, string, SearchResult[]][] {
  const map = new Map<string, { title: string; items: SearchResult[] }>();
  for (const r of results) {
    if (!map.has(r.pageId)) map.set(r.pageId, { title: r.pageTitle, items: [] });
    map.get(r.pageId)!.items.push(r);
  }
  return Array.from(map.entries()).map(([id, { title, items }]) => [id, title, items]);
}
