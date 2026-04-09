import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useAppStore } from '../store/appStore';
import {
  tokenizeQuery,
  matchesTokens,
  blockSearchText,
  findInclusiveMatchRange,
  findRangeInBlockContentOrLabel,
} from '@shared/searchMatch';
import BlockComponent from './Block';
import PageSearch from './PageSearch';
import TagManager from './TagManager';
import { scrollTextareaToRange } from '../utils/scrollTextareaToRange';

const EMOJI_OPTIONS = ['📄', '📝', '🔑', '🔗', '💻', '📋', '⭐', '🏠', '🛠️', '📦', '🎯', '📊', '🔒', '💡', '📁', '🌐'];

function detectBlockType(content: string): 'link' | 'password' | 'code' | 'text' {
  const trimmed = content.trim();
  if (/^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed)) return 'link';
  if (/[{}\[\]();]/.test(trimmed) && trimmed.includes('\n')) return 'code';
  return 'text';
}

const TITLE_DEBOUNCE_MS = 400;
const NOTES_DEBOUNCE_MS = 400;

type FlushBlocksDetail = { register: (p: Promise<void>) => void };

export default function PageEditor() {
  const {
    currentPage,
    currentPageId,
    blocks,
    updatePage,
    deletePage,
    createBlock,
    saveNotes,
    pageSearchOpen,
    exportPageToFile,
    setPageSearchQuery,
    setPageSearchOpen,
    setGlobalSearchJump,
  } = useAppStore();
  const pageSearchQuery = useAppStore((s) => s.pageSearchQuery);
  const globalSearchJump = useAppStore((s) => s.globalSearchJump);

  const sortedBlocks = useMemo(() => {
    const tokens = tokenizeQuery(pageSearchQuery);
    if (tokens.length === 0) return blocks;
    const scored = blocks.map((b) => ({
      b,
      match: matchesTokens(blockSearchText(b.label, b.content), tokens),
    }));
    return [
      ...scored.filter((x) => x.match).map((x) => x.b),
      ...scored.filter((x) => !x.match).map((x) => x.b),
    ];
  }, [blocks, pageSearchQuery]);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [notesContent, setNotesContent] = useState('');
  const titleTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const notesTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const titleRef = useRef(titleDraft);
  const notesRef = useRef(notesContent);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);
  titleRef.current = titleDraft;
  notesRef.current = notesContent;

  useEffect(() => {
    if (currentPage) {
      setTitleDraft(currentPage.title);
      setNotesContent(currentPage.notes || '');
    }
  }, [currentPage?.id]);

  const flushTitle = useCallback(() => {
    if (titleTimerRef.current) {
      clearTimeout(titleTimerRef.current);
      titleTimerRef.current = undefined;
    }
    if (!currentPageId || !currentPage) return;
    const t = titleDraft.trim() || 'Untitled';
    if (t !== currentPage.title) {
      updatePage(currentPageId, { title: t });
    }
  }, [currentPageId, currentPage, titleDraft, updatePage]);

  const scheduleTitle = useCallback(
    (value: string) => {
      setTitleDraft(value);
      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
      titleTimerRef.current = setTimeout(() => {
        titleTimerRef.current = undefined;
        if (!currentPageId) return;
        const t = value.trim() || 'Untitled';
        updatePage(currentPageId, { title: t });
      }, TITLE_DEBOUNCE_MS);
    },
    [currentPageId, updatePage]
  );

  const flushNotes = useCallback(() => {
    if (notesTimerRef.current) {
      clearTimeout(notesTimerRef.current);
      notesTimerRef.current = undefined;
    }
    saveNotes(notesContent);
  }, [notesContent, saveNotes]);

  const handleNotesChange = useCallback(
    (value: string) => {
      setNotesContent(value);
      if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
      notesTimerRef.current = setTimeout(() => {
        notesTimerRef.current = undefined;
        saveNotes(value);
      }, NOTES_DEBOUNCE_MS);
    },
    [saveNotes]
  );

  useEffect(() => {
    return () => {
      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
      if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    };
  }, []);

  const flushBeforeNavigation = useCallback(async () => {
    if (titleTimerRef.current) {
      clearTimeout(titleTimerRef.current);
      titleTimerRef.current = undefined;
    }
    if (notesTimerRef.current) {
      clearTimeout(notesTimerRef.current);
      notesTimerRef.current = undefined;
    }

    const pending: Promise<void>[] = [];
    window.dispatchEvent(
      new CustomEvent<FlushBlocksDetail>('notebook-flush-blocks', {
        detail: {
          register: (p) => pending.push(p),
        },
      })
    );
    await Promise.all(pending);

    const { currentPageId: pid, currentPage: page, updatePage: up } = useAppStore.getState();
    if (!pid || !page) return;
    const t = titleRef.current.trim() || 'Untitled';
    const n = notesRef.current;
    await up(pid, { title: t, notes: n });
  }, []);

  useEffect(() => {
    useAppStore.setState({ flushBeforeNavigation });
    return () => {
      useAppStore.setState({ flushBeforeNavigation: async () => {} });
    };
  }, [flushBeforeNavigation]);

  /** Navigate + highlight after global search (Enter). Waits until title/notes state matches page (post-navigation sync). */
  useEffect(() => {
    const jump = globalSearchJump;
    if (!jump || jump.pageId !== currentPageId || !currentPage) return;

    const tokens = tokenizeQuery(jump.query);
    setPageSearchQuery(jump.query);
    setPageSearchOpen(true);

    const finish = () => setGlobalSearchJump(null);

    if (jump.kind === 'notes' && currentPage.viewMode !== 'notes') {
      void updatePage(currentPageId, { viewMode: 'notes' });
      return;
    }
    if (jump.kind === 'block' && currentPage.viewMode !== 'blocks') {
      void updatePage(currentPageId, { viewMode: 'blocks' });
      return;
    }

    if (jump.kind === 'title' && titleDraft !== currentPage.title) return;
    if (jump.kind === 'notes' && notesContent !== (currentPage.notes ?? '')) return;

    let cancelled = false;

    const applyTextareaScroll = (el: HTMLTextAreaElement, start: number, end: number) => {
      scrollTextareaToRange(el, start, end);
      requestAnimationFrame(() => scrollTextareaToRange(el, start, end));
    };

    const run = () => {
      if (cancelled) return;

      if (jump.kind === 'title') {
        const el = titleInputRef.current;
        el?.scrollIntoView({ block: 'center', behavior: 'auto' });
        const r = findInclusiveMatchRange(titleDraft, tokens);
        if (r && el) {
          el.focus();
          el.setSelectionRange(r.start, r.end);
        }
        finish();
        return;
      }

      if (jump.kind === 'notes') {
        const ta = notesTextareaRef.current;
        ta?.scrollIntoView({ block: 'center', behavior: 'auto' });
        const r = findInclusiveMatchRange(notesContent, tokens);
        if (r && ta) {
          ta.focus();
          ta.setSelectionRange(r.start, r.end);
          applyTextareaScroll(ta, r.start, r.end);
        }
        finish();
        return;
      }

      if (jump.kind === 'block' && jump.blockId) {
        const block = blocks.find((b) => b.id === jump.blockId);
        if (!block) return;

        const tryBlock = (attempt: number) => {
          if (cancelled) return;
          const wrap = document.querySelector(`[data-block-id="${jump.blockId}"]`);
          if (!wrap && attempt < 40) {
            requestAnimationFrame(() => tryBlock(attempt + 1));
            return;
          }
          wrap?.scrollIntoView({ block: 'center', behavior: 'auto' });
          const r = findRangeInBlockContentOrLabel(block.label, block.content, tokens);
          if (r) {
            const sel = wrap?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
              r.field === 'label' ? '[data-field="block-label"]' : '[data-field="block-content"]'
            );
            if (sel) {
              sel.focus();
              sel.setSelectionRange(r.start, r.end);
              if (sel instanceof HTMLTextAreaElement) {
                applyTextareaScroll(sel, r.start, r.end);
              }
            }
          }
          finish();
        };
        tryBlock(0);
        return;
      }

      finish();
    };

    const id = requestAnimationFrame(() => requestAnimationFrame(run));
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [
    globalSearchJump,
    currentPageId,
    currentPage,
    blocks,
    titleDraft,
    notesContent,
    setPageSearchQuery,
    setPageSearchOpen,
    setGlobalSearchJump,
    updatePage,
  ]);

  if (!currentPage || !currentPageId) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-th-fg-4">
        <svg className="w-16 h-16 mb-4 text-th-overlay" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-lg">Select a page or create a new one</p>
        <p className="text-sm text-th-fg-4 mt-1">
          Press{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-th-raised text-th-fg-3 text-xs font-mono">
            {navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}+N
          </kbd>{' '}
          for a new page
        </p>
      </div>
    );
  }

  const viewMode = currentPage.viewMode === 'blocks' ? 'blocks' : 'notes';

  const handleAddEmptyBlock = () => {
    createBlock('text', '', '');
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (viewMode === 'notes') return;
    const text = e.clipboardData.getData('text');
    if (text?.trim()) {
      e.preventDefault();
      const type = detectBlockType(text);
      createBlock(type, text, '');
    }
  };

  return (
    <div
      className="flex-1 flex flex-col overflow-hidden"
      data-page-search-active={pageSearchOpen ? 'true' : undefined}
      onPaste={handlePaste}
    >
      <div className="shrink-0 px-8 pt-6 pb-4 border-b border-th-border/30">
        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="w-10 h-10 text-2xl flex items-center justify-center hover:bg-th-raised rounded-lg transition-colors"
            >
              {currentPage.icon}
            </button>
            {showEmojiPicker && (
              <div className="absolute top-full left-0 mt-1 z-20 bg-th-raised border border-th-border rounded-xl shadow-xl p-2 grid grid-cols-8 gap-0.5 w-[280px]">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      updatePage(currentPageId, { icon: emoji });
                      setShowEmojiPicker(false);
                    }}
                    className="w-8 h-8 text-lg flex items-center justify-center rounded-lg hover:bg-th-overlay transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            ref={titleInputRef}
            type="text"
            value={titleDraft}
            onChange={(e) => scheduleTitle(e.target.value)}
            onBlur={flushTitle}
            className="flex-1 text-2xl font-bold bg-transparent text-th-fg placeholder-th-fg-4 outline-none border-b border-transparent hover:border-th-border focus:border-emerald-500/50 pb-0.5 min-w-0"
            placeholder="Untitled"
            aria-label="Page title"
          />

          <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-th-fg-4 px-2 py-1 rounded-md bg-th-raised">
            {viewMode === 'notes' ? 'Notes' : 'Blocks'}
          </span>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const r = await exportPageToFile();
                if (r && !r.ok && 'error' in r && r.error) window.alert(r.error);
              }}
              className="p-2 rounded-lg text-th-fg-3 hover:text-th-fg hover:bg-th-raised transition-colors"
              title="Export page to file…"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => updatePage(currentPageId, { isPinned: currentPage.isPinned ? 0 : 1 })}
              className={`p-2 rounded-lg transition-colors ${
                currentPage.isPinned ? 'text-amber-500 bg-amber-500/10' : 'text-th-fg-3 hover:text-th-fg hover:bg-th-raised'
              }`}
              title={currentPage.isPinned ? 'Unpin' : 'Pin'}
            >
              <svg className="w-4 h-4" fill={currentPage.isPinned ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => deletePage(currentPageId)}
              className="p-2 rounded-lg text-th-fg-3 hover:text-red-500 hover:bg-red-500/10 transition-colors"
              title="Move to trash"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        <TagManager pageId={currentPageId} />
      </div>

      {pageSearchOpen && <PageSearch />}

      {viewMode === 'notes' ? (
        <div className="flex-1 overflow-y-auto px-8 py-4">
          <textarea
            ref={notesTextareaRef}
            value={notesContent}
            onChange={(e) => handleNotesChange(e.target.value)}
            onBlur={flushNotes}
            placeholder="Start typing or paste anything. Everything saves automatically."
            className="w-full h-full min-h-[400px] bg-transparent text-th-fg placeholder-th-fg-4 outline-none resize-none text-sm leading-relaxed"
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-8 py-4 space-y-3">
          {sortedBlocks.map((block) => (
            <BlockComponent key={block.id} block={block} />
          ))}

          {blocks.length === 0 && (
            <div className="text-center py-12 text-th-fg-4">
              <p className="text-sm">No blocks yet. Add one or paste into this page.</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleAddEmptyBlock}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed border-th-border hover:border-th-fg-4 text-th-fg-4 hover:text-th-fg-3 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add block
          </button>
        </div>
      )}
    </div>
  );
}
