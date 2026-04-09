import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useAppStore } from '../store/appStore';
import { tokenizeQuery, matchesTokens, blockSearchText } from '@shared/searchMatch';
import { useClipboard } from '../hooks/useClipboard';

const TYPE_LABELS: Record<string, { abbr: string; label: string; accent: string }> = {
  text: { abbr: 'Aa', label: 'Text', accent: 'text-th-fg-3' },
  password: { abbr: '••', label: 'Password', accent: 'text-amber-500' },
  link: { abbr: '🔗', label: 'Link', accent: 'text-emerald-500' },
  code: { abbr: '</>', label: 'Code', accent: 'text-green-500' },
};

const SAVE_MS = 400;

interface BlockProps {
  block: Block;
}

export default function BlockComponent({ block }: BlockProps) {
  const { updateBlock, deleteBlock, pageSearchOpen, pageSearchQuery } = useAppStore();
  const { copy, copiedId } = useClipboard();
  const [label, setLabel] = useState(block.label);
  const [content, setContent] = useState(block.content);
  const [showPassword, setShowPassword] = useState(false);
  const [showTypeMenu, setShowTypeMenu] = useState(false);
  const typeMenuRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const pendingRef = useRef<{ label: string; content: string } | null>(null);

  useEffect(() => {
    setLabel(block.label);
    setContent(block.content);
  }, [block.id]);

  const flushSave = useCallback((): Promise<void> => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = undefined;
    }
    pendingRef.current = null;
    return updateBlock(block.id, { label, content });
  }, [block.id, updateBlock, label, content]);

  const scheduleSave = useCallback(
    (nextLabel: string, nextContent: string) => {
      pendingRef.current = { label: nextLabel, content: nextContent };
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = undefined;
        const p = pendingRef.current;
        if (!p) return;
        pendingRef.current = null;
        updateBlock(block.id, { label: p.label, content: p.content });
      }, SAVE_MS);
    },
    [block.id, updateBlock]
  );

  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ register?: (p: Promise<void>) => void }>;
      const p = flushSave();
      ce.detail?.register?.(p);
    };
    window.addEventListener('notebook-flush-blocks', handler);
    return () => window.removeEventListener('notebook-flush-blocks', handler);
  }, [flushSave]);

  useEffect(() => {
    const id = block.id;
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      const p = pendingRef.current;
      if (p) {
        void window.notebook.updateBlock(id, { label: p.label, content: p.content });
      }
    };
  }, [block.id]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (typeMenuRef.current && !typeMenuRef.current.contains(e.target as Node)) {
        setShowTypeMenu(false);
      }
    }
    if (showTypeMenu) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showTypeMenu]);

  const handleTypeChange = (type: Block['type']) => {
    flushSave();
    updateBlock(block.id, { type });
    setShowTypeMenu(false);
  };

  const cfg = TYPE_LABELS[block.type] || TYPE_LABELS.text;
  const isCopied = copiedId === block.id;

  const searchTokens = useMemo(() => tokenizeQuery(pageSearchQuery), [pageSearchQuery]);
  const isSearchHit =
    pageSearchOpen &&
    searchTokens.length > 0 &&
    matchesTokens(blockSearchText(label, content), searchTokens);

  return (
    <div
      data-block-id={block.id}
      className={`group rounded-xl border border-th-border/50 hover:border-th-border bg-th-surface hover:bg-th-raised transition-all duration-150 ${
        isSearchHit ? 'ring-2 ring-emerald-500/40 ring-inset' : ''
      }`}
    >
      <div className="flex items-start gap-3 p-4">
        <div className="relative" ref={typeMenuRef}>
          <button
            type="button"
            onClick={() => setShowTypeMenu(!showTypeMenu)}
            className={`shrink-0 text-[11px] font-semibold font-mono w-9 h-7 flex items-center justify-center rounded-md bg-th-overlay/50 ${cfg.accent} hover:bg-th-overlay transition-colors`}
            title="Change type"
          >
            {cfg.abbr}
          </button>
          {showTypeMenu && (
            <div className="absolute top-full left-0 mt-1 z-10 bg-th-raised border border-th-border rounded-lg shadow-xl py-1 min-w-[130px]">
              {(Object.keys(TYPE_LABELS) as Block['type'][]).map((type) => {
                const c = TYPE_LABELS[type];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleTypeChange(type)}
                    className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-th-overlay transition-colors ${
                      block.type === type ? 'text-emerald-500' : 'text-th-fg-2'
                    }`}
                  >
                    <span className={`font-mono font-semibold w-6 text-center ${c.accent}`}>{c.abbr}</span>
                    {c.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <input
            data-field="block-label"
            value={label}
            onChange={(e) => {
              const v = e.target.value;
              setLabel(v);
              scheduleSave(v, content);
            }}
            onBlur={flushSave}
            placeholder="Label (optional)"
            className="w-full bg-transparent text-xs font-medium text-th-fg-3 placeholder-th-fg-4 outline-none border-b border-transparent hover:border-th-border focus:border-emerald-500/50 pb-1"
          />

          {block.type === 'password' ? (
            <div className="flex gap-2 items-start">
              <input
                data-field="block-content"
                type={showPassword ? 'text' : 'password'}
                value={content}
                onChange={(e) => {
                  const v = e.target.value;
                  setContent(v);
                  scheduleSave(label, v);
                }}
                onBlur={flushSave}
                placeholder="Password or secret…"
                className="flex-1 bg-transparent text-sm font-mono text-th-fg placeholder-th-fg-4 outline-none min-h-[1.5rem]"
              />
            </div>
          ) : (
            <textarea
              data-field="block-content"
              value={content}
              onChange={(e) => {
                const v = e.target.value;
                setContent(v);
                scheduleSave(label, v);
                e.target.style.height = 'auto';
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              onBlur={flushSave}
              placeholder={block.type === 'link' ? 'https://…' : block.type === 'code' ? 'Code…' : 'Content…'}
              rows={2}
              className={`w-full bg-transparent text-sm text-th-fg placeholder-th-fg-4 outline-none resize-none min-h-[3rem] ${
                block.type === 'code'
                  ? 'font-mono text-green-600 dark:text-green-400 bg-th-overlay/30 rounded-lg p-2 -mx-1'
                  : block.type === 'link'
                  ? 'text-emerald-600 dark:text-emerald-400 underline underline-offset-2'
                  : ''
              }`}
            />
          )}

        </div>

        <div className="flex flex-col gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          {block.type === 'password' && (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="p-1.5 rounded-md hover:bg-th-overlay text-th-fg-3 hover:text-th-fg transition-colors"
              title={showPassword ? 'Hide' : 'Reveal'}
            >
              {showPassword ? (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => copy(content, block.id)}
            className={`p-1.5 rounded-md transition-colors ${
              isCopied ? 'text-green-500 bg-green-500/10' : 'hover:bg-th-overlay text-th-fg-3 hover:text-th-fg'
            }`}
            title="Copy"
          >
            {isCopied ? (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={() => deleteBlock(block.id)}
            className="p-1.5 rounded-md hover:bg-red-500/10 text-th-fg-3 hover:text-red-500 transition-colors"
            title="Delete"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
