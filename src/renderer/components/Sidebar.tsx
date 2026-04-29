import React, { useState } from 'react';
import { useAppStore } from '../store/appStore';
import AboutModal from './AboutModal';

export default function Sidebar() {
  const {
    pages,
    currentPageId,
    selectPage,
    openNewPageDialog,
    showTrash,
    setShowTrash,
    importPageFromFile,
    exportAllPagesToFolder,
  } = useAppStore();

  const [aboutOpen, setAboutOpen] = useState(false);

  const pinnedPages = pages.filter((p) => p.isPinned);
  const unpinnedPages = pages.filter((p) => !p.isPinned);

  return (
    <div className="w-64 h-full flex flex-col bg-th-surface border-r border-th-border/50 select-none shrink-0">
      <div className="border-b border-th-border/50 p-2 space-y-1">
        <button
          onClick={openNewPageDialog}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-th-fg-3 hover:bg-th-raised hover:text-th-fg transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          New Page
        </button>
        <button
          onClick={async () => {
            const r = await importPageFromFile();
            if (!r.ok && 'error' in r && r.error) window.alert(r.error);
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-th-fg-3 hover:bg-th-raised hover:text-th-fg transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Import page…
        </button>
      </div>

      {/* Pages list */}
      <div className="flex-1 overflow-y-auto px-2 space-y-1">
        {pinnedPages.length > 0 && (
          <div className="mb-2">
            <div className="px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-th-fg-4">
              Pinned
            </div>
            {pinnedPages.map((page) => (
              <PageItem key={page.id} page={page} isActive={page.id === currentPageId} onClick={() => selectPage(page.id)} />
            ))}
          </div>
        )}

        {unpinnedPages.length > 0 && (
          <div>
            {pinnedPages.length > 0 && (
              <div className="px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-th-fg-4">
                All Pages
              </div>
            )}
            {unpinnedPages.map((page) => (
              <PageItem key={page.id} page={page} isActive={page.id === currentPageId} onClick={() => selectPage(page.id)} />
            ))}
          </div>
        )}

        {pages.length === 0 && (
          <div className="px-3 py-8 text-center text-sm text-th-fg-4">
            No pages yet.
          </div>
        )}
      </div>

      {/* Trash */}
      <div className="p-2 border-t border-th-border/50 space-y-1">
        <button
          type="button"
          onClick={async () => {
            const r = await exportAllPagesToFolder();
            if (r.ok) {
              window.alert(
                `Exported ${r.count} page${r.count === 1 ? '' : 's'} into folder:\n${r.folderPath}`
              );
            } else if (!r.ok && 'error' in r && r.error) {
              window.alert(r.error);
            }
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-th-fg-3 hover:bg-th-raised hover:text-th-fg transition-colors"
          title="Creates a “Pine Notebook” folder here with one .txt file per page (page titles as file names)"
        >
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Export all pages…
        </button>
        <button
          onClick={() => setShowTrash(!showTrash)}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
            showTrash ? 'bg-th-raised text-th-fg' : 'text-th-fg-3 hover:bg-th-raised hover:text-th-fg'
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Trash
        </button>
        <button
          type="button"
          onClick={() => setAboutOpen(true)}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-th-fg-3 hover:bg-th-raised hover:text-th-fg transition-colors"
        >
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          About & privacy
        </button>
      </div>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

function PageItem({ page, isActive, onClick }: { page: Page; isActive: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors text-left ${
        isActive
          ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400'
          : 'text-th-fg-2 hover:bg-th-raised hover:text-th-fg'
      }`}
    >
      <span className="text-base shrink-0 w-5 text-center">{page.icon}</span>
      <span className="truncate flex-1">{page.title}</span>
      <span className="text-[9px] uppercase text-th-fg-4 shrink-0 font-medium" title={page.viewMode === 'blocks' ? 'Blocks page' : 'Notes page'}>
        {page.viewMode === 'blocks' ? 'B' : 'N'}
      </span>
      {page.isPinned ? (
        <svg className="w-3 h-3 text-amber-500 shrink-0" fill="currentColor" viewBox="0 0 24 24">
          <path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
        </svg>
      ) : null}
    </button>
  );
}
