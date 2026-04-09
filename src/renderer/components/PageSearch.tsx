import React, { useRef, useEffect, useMemo } from 'react';
import { useAppStore } from '../store/appStore';
import { useClipboard } from '../hooks/useClipboard';
import { tokenizeQuery, matchesTokens, blockSearchText } from '@shared/searchMatch';
import { highlightTokens } from '../utils/searchHighlight';

function escapeRegex(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default function PageSearch() {
  const { blocks, currentPage, pageSearchQuery, setPageSearchQuery, setPageSearchOpen } = useAppStore();
  const { copy, copiedId } = useClipboard();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const tokens = useMemo(() => tokenizeQuery(pageSearchQuery), [pageSearchQuery]);

  const matchingBlocks = useMemo(() => {
    if (tokens.length === 0) return [];
    return blocks.filter((b) => matchesTokens(blockSearchText(b.label, b.content), tokens));
  }, [blocks, tokens]);

  const viewMode = currentPage?.viewMode === 'blocks' ? 'blocks' : 'notes';

  const matchCount = useMemo(() => {
    if (tokens.length === 0) return 0;
    let count = 0;
    for (const b of blocks) {
      if (matchesTokens(blockSearchText(b.label, b.content), tokens)) count += 1;
    }
    if (currentPage?.notes && matchesTokens(currentPage.notes, tokens)) {
      for (const t of tokens) {
        const re = new RegExp(escapeRegex(t), 'gi');
        count += (currentPage.notes.match(re) || []).length;
      }
    }
    return count;
  }, [blocks, currentPage, tokens]);

  return (
    <div className="shrink-0 px-8 py-2 border-b border-th-border/30 bg-th-surface/50">
      <div className="flex items-center gap-3">
        <svg className="w-4 h-4 text-th-fg-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          ref={inputRef}
          value={pageSearchQuery}
          onChange={(e) => setPageSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setPageSearchOpen(false);
          }}
          placeholder="Search this page (all words must match)…"
          className="flex-1 bg-transparent text-sm text-th-fg placeholder-th-fg-4 outline-none"
        />
        {pageSearchQuery && (
          <span className="text-xs text-th-fg-4 shrink-0">
            {matchCount} match{matchCount !== 1 ? 'es' : ''}
          </span>
        )}
        <button
          type="button"
          onClick={() => setPageSearchOpen(false)}
          className="p-1 rounded-md hover:bg-th-overlay text-th-fg-3 hover:text-th-fg transition-colors"
          aria-label="Close search"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {viewMode === 'blocks' && tokens.length > 0 && matchingBlocks.length > 0 && (
        <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-th-border/50 bg-th-raised/30 divide-y divide-th-border/30">
          <div className="px-3 py-1.5 text-[10px] font-medium uppercase tracking-wide text-th-fg-4">Matching blocks — click to copy value</div>
          {matchingBlocks.map((b) => {
            const preview = b.content.length > 200 ? `${b.content.slice(0, 200)}…` : b.content;
            const ck = `page-search-${b.id}`;
            const copied = copiedId === ck;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => void copy(b.content, ck)}
                className="w-full text-left px-3 py-2 hover:bg-th-overlay/80 transition-colors"
              >
                <div className="text-xs font-medium text-th-fg-2 truncate">{b.label ? highlightTokens(b.label, pageSearchQuery) : '—'}</div>
                <div className="text-sm text-th-fg mt-0.5 font-mono break-all line-clamp-4">{highlightTokens(preview, pageSearchQuery)}</div>
                <div className="text-[10px] text-th-fg-4 mt-1">{copied ? 'Copied' : `${b.type} · click copies full value`}</div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
