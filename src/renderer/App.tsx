import React, { useEffect } from 'react';
import { useAppStore } from './store/appStore';
import Sidebar from './components/Sidebar';
import PageEditor from './components/PageEditor';
import GlobalSearch from './components/GlobalSearch';
import NewPageDialog from './components/NewPageDialog';
import TrashView from './components/TrashView';

declare global {
  interface Window {
    __notebookFlush?: () => Promise<void>;
  }
}

function hasNotebookApi(): boolean {
  if (typeof window === 'undefined') return false;
  return 'notebook' in window && (window as unknown as { notebook?: unknown }).notebook != null;
}

export default function App() {
  const notebookReady = hasNotebookApi();

  const {
    loadPages,
    loadTags,
    restoreLastOpenedPage,
    openNewPageDialog,
    setGlobalSearchOpen,
    setPageSearchOpen,
    pageSearchOpen,
    currentPageId,
    showTrash,
    theme,
    toggleTheme,
  } = useAppStore();

  useEffect(() => {
    if (!notebookReady) return;
    void (async () => {
      await loadPages();
      await loadTags();
      await restoreLastOpenedPage();
    })();
  }, [notebookReady, loadPages, loadTags, restoreLastOpenedPage]);

  useEffect(() => {
    if (!notebookReady) return;
    window.__notebookFlush = async () => {
      await useAppStore.getState().flushBeforeNavigation();
    };
    return () => {
      delete window.__notebookFlush;
    };
  }, [notebookReady]);

  useEffect(() => {
    if (!notebookReady) return;
    /** sendSync blocks the renderer — only for unload where sync flush matters. */
    const persistDiskSync = () => {
      try {
        window.notebook.persistDatabaseSync();
      } catch {
        /* ignore */
      }
    };
    const persistDiskAsync = () => window.notebook.persistDatabase().catch(() => {});
    const onBeforeUnload = () => {
      void useAppStore
        .getState()
        .flushBeforeNavigation()
        .then(persistDiskSync)
        .catch(() => persistDiskSync());
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'hidden') return;
      /* Defer so we don't run heavy IPC during the same tick as AppKit focus changes (reduces macOS freezes). */
      setTimeout(() => {
        void useAppStore
          .getState()
          .flushBeforeNavigation()
          .then(persistDiskAsync)
          .catch(persistDiskAsync);
      }, 0);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [notebookReady]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;

      if (mod && (e.key === 'k' || e.key === 'p')) {
        e.preventDefault();
        setGlobalSearchOpen(true);
      }

      if (mod && e.key === 'n') {
        e.preventDefault();
        openNewPageDialog();
      }

      if (mod && e.key === 'f' && currentPageId) {
        e.preventDefault();
        setPageSearchOpen(!pageSearchOpen);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPageId, pageSearchOpen]);

  if (!notebookReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-th-base px-8 text-center">
        <img
          src={`${import.meta.env.BASE_URL}icon.png`}
          alt=""
          width={80}
          height={80}
          className="mb-5 h-20 w-20 rounded-2xl object-cover shadow-lg shadow-black/10 dark:shadow-black/40"
        />
        <p className="text-lg font-semibold text-th-fg mb-3">Pine Notebook is not connected</p>
        <p className="text-sm text-th-fg-3 max-w-lg leading-relaxed">
          The Electron preload script did not load, so pages and notes cannot be saved. This usually happens if you open the Vite URL in a normal browser, or if the dev server URL does not match Electron (port mismatch).
        </p>
        <p className="text-sm text-th-fg-3 max-w-lg mt-4">
          Close other apps using port <code className="px-1.5 py-0.5 rounded bg-th-raised font-mono text-th-fg-2">5173</code>, then run{' '}
          <code className="px-1.5 py-0.5 rounded bg-th-raised font-mono text-th-fg-2">yarn dev</code> so Vite and Electron both use the same port. Use the Electron window, not Safari/Chrome.
        </p>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-th-base text-th-fg">
      <div className="drag-region relative flex w-full shrink-0 items-center justify-center border-b border-th-border/50 bg-th-surface/80 px-3 py-2 pl-20 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setGlobalSearchOpen(true)}
          className="no-drag flex min-w-0 items-center gap-2 rounded-xl border border-th-border/60 bg-th-raised/50 px-3 py-2 text-left text-sm text-th-fg-3 transition-colors hover:border-th-fg-4 hover:text-th-fg-2"
          style={{ width: 'min(36rem, 100%)', maxWidth: '36rem', flex: '0 1 auto' }}
        >
          <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <span className="min-w-0 flex-1 truncate">Search all pages, blocks, and notes…</span>
          <kbd className="shrink-0 text-[10px] px-1.5 py-0.5 font-mono text-th-fg-4 rounded bg-th-overlay/60">
            {navigator.platform.includes('Mac') ? '⌘' : '⌃'}K
          </kbd>
        </button>
        <div className="no-drag pointer-events-auto absolute right-3 top-1/2 z-10 flex -translate-y-1/2 items-center gap-2">
          <img
            src={`${import.meta.env.BASE_URL}icon.png`}
            alt="Pine Notebook"
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-th-border/40"
          />
          <button
            type="button"
            onClick={toggleTheme}
            className="shrink-0 rounded-md p-1.5 text-th-fg-3 transition-colors hover:bg-th-raised hover:text-th-fg"
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
          {theme === 'dark' ? (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ) : (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          )}
          </button>
        </div>
      </div>
      <div className="flex-1 flex overflow-hidden min-h-0">
        <Sidebar />
        {showTrash ? <TrashView /> : <PageEditor />}
      </div>
      <GlobalSearch />
      <NewPageDialog />
    </div>
  );
}
