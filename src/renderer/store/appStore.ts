import { create } from 'zustand';

const THEME_KEY = 'notebook-theme';
const LAST_PAGE_ID_KEY = 'pine-notebook-last-page-id';

function getInitialTheme(): 'light' | 'dark' {
  try {
    if (typeof window !== 'undefined') {
      const s = localStorage.getItem(THEME_KEY);
      if (s === 'dark' || s === 'light') return s;
    }
  } catch {
    /* ignore */
  }
  return 'light';
}

interface AppState {
  pages: Page[];
  currentPageId: string | null;
  currentPage: Page | null;
  blocks: Block[];
  tags: Tag[];
  pageTags: Tag[];
  trashPages: Page[];
  showTrash: boolean;
  theme: 'dark' | 'light';
  globalSearchOpen: boolean;
  newPageDialogOpen: boolean;
  pageSearchOpen: boolean;
  pageSearchQuery: string;
  /** After global search Enter: jump to match and highlight (cleared by PageEditor). */
  globalSearchJump: GlobalSearchJump | null;

  loadPages: () => Promise<void>;
  selectPage: (id: string | null, options?: { skipTouch?: boolean }) => Promise<void>;
  /** After loadPages on startup: reopen last page or first page. */
  restoreLastOpenedPage: () => Promise<void>;
  openNewPageDialog: () => void;
  closeNewPageDialog: () => void;
  createPage: (viewMode?: 'notes' | 'blocks') => Promise<void>;
  updatePage: (id: string, data: Partial<Page>) => Promise<void>;
  deletePage: (id: string) => Promise<void>;
  restorePage: (id: string) => Promise<void>;
  permanentlyDeletePage: (id: string) => Promise<void>;
  loadTrash: () => Promise<void>;
  setShowTrash: (show: boolean) => Promise<void>;

  loadBlocks: (pageId: string) => Promise<void>;
  createBlock: (type: string, content: string, label: string) => Promise<void>;
  updateBlock: (id: string, data: Partial<Block>) => Promise<void>;
  deleteBlock: (id: string) => Promise<void>;
  reorderBlocks: (blockIds: string[]) => Promise<void>;

  saveNotes: (notes: string) => Promise<void>;

  loadTags: () => Promise<void>;
  createTag: (name: string, color: string) => Promise<void>;
  deleteTag: (id: string) => Promise<void>;
  addTagToPage: (pageId: string, tagId: string) => Promise<void>;
  removeTagFromPage: (pageId: string, tagId: string) => Promise<void>;
  loadPageTags: (pageId: string) => Promise<void>;

  setGlobalSearchOpen: (open: boolean) => void;
  setPageSearchOpen: (open: boolean) => void;
  setPageSearchQuery: (query: string) => void;
  setGlobalSearchJump: (jump: GlobalSearchJump | null) => void;
  toggleTheme: () => void;

  /** Persist in-editor drafts before leaving the page (called from selectPage, trash, etc.). */
  flushBeforeNavigation: () => Promise<void>;

  exportPageToFile: () => Promise<ExportPageResult | undefined>;
  exportAllPagesToFolder: () => Promise<ExportAllPagesResult>;
  importPageFromFile: () => Promise<ImportPageResult>;
}

export const useAppStore = create<AppState>((set, get) => ({
  pages: [],
  currentPageId: null,
  currentPage: null,
  blocks: [],
  tags: [],
  pageTags: [],
  trashPages: [],
  showTrash: false,
  theme: getInitialTheme(),
  globalSearchOpen: false,
  newPageDialogOpen: false,
  pageSearchOpen: false,
  pageSearchQuery: '',
  globalSearchJump: null,

  setGlobalSearchJump: (jump) => set({ globalSearchJump: jump }),

  flushBeforeNavigation: async () => {},

  exportPageToFile: async () => {
    const id = get().currentPageId;
    if (!id) return undefined;
    await get().flushBeforeNavigation();
    return window.notebook.exportPageFile(id);
  },

  exportAllPagesToFolder: async () => {
    await get().flushBeforeNavigation();
    return window.notebook.exportAllPages();
  },

  importPageFromFile: async () => {
    await get().flushBeforeNavigation();
    const r = await window.notebook.importPageFile();
    if (r.ok && r.pageId) {
      await get().loadPages();
      await get().selectPage(r.pageId);
    }
    return r;
  },

  loadPages: async () => {
    const pages = await window.notebook.getPages();
    set({ pages });
    const { currentPageId } = get();
    if (currentPageId) {
      const currentPage = pages.find(p => p.id === currentPageId) || null;
      set({ currentPage });
    }
  },

  restoreLastOpenedPage: async () => {
    const pages = get().pages;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LAST_PAGE_ID_KEY);
    } catch {
      /* ignore */
    }
    if (saved && pages.some((p) => p.id === saved)) {
      await get().selectPage(saved, { skipTouch: true });
    } else if (pages.length > 0) {
      await get().selectPage(pages[0].id, { skipTouch: true });
    }
  },

  selectPage: async (id, options) => {
    await get().flushBeforeNavigation();
    set({ currentPageId: id, pageSearchOpen: false, pageSearchQuery: '', showTrash: false });
    if (id) {
      try {
        localStorage.setItem(LAST_PAGE_ID_KEY, id);
      } catch {
        /* ignore */
      }
      if (!options?.skipTouch) {
        await window.notebook.touchPage(id);
      }
      await get().loadPages();
      const [blocks, pageTags, page] = await Promise.all([
        window.notebook.getBlocks(id),
        window.notebook.getPageTags(id),
        window.notebook.getPage(id),
      ]);
      const fromList = get().pages.find((p) => p.id === id) ?? null;
      const currentPage = page ?? fromList;
      set({ blocks, pageTags, currentPage });
    } else {
      try {
        if (get().pages.length === 0) {
          localStorage.removeItem(LAST_PAGE_ID_KEY);
        }
      } catch {
        /* ignore */
      }
      set({ blocks: [], pageTags: [], currentPage: null });
    }
  },

  openNewPageDialog: () => set({ newPageDialogOpen: true }),
  closeNewPageDialog: () => set({ newPageDialogOpen: false }),

  createPage: async (viewMode = 'notes') => {
    try {
      const page = await window.notebook.createPage('Untitled', viewMode);
      await get().loadPages();
      const id = page?.id;
      if (typeof id === 'string' && id.length > 0) {
        await get().selectPage(id);
        return;
      }
      console.warn('createPage: missing id from main process, selecting newest page');
      const pages = get().pages;
      if (pages.length > 0) await get().selectPage(pages[0].id);
    } catch (e) {
      console.error('createPage failed:', e);
      await get().loadPages();
      throw e;
    }
  },

  updatePage: async (id, data) => {
    const updated = await window.notebook.updatePage(id, data);
    await get().loadPages();
    if (get().currentPageId === id) {
      set({ currentPage: updated });
    }
  },

  deletePage: async (id) => {
    await get().flushBeforeNavigation();
    await window.notebook.deletePage(id);
    await get().loadPages();
    if (get().currentPageId === id) {
      const remaining = get().pages;
      await get().selectPage(remaining.length > 0 ? remaining[0].id : null);
    }
  },

  restorePage: async (id) => {
    await window.notebook.restorePage(id);
    await get().loadPages();
    await get().loadTrash();
  },

  permanentlyDeletePage: async (id) => {
    await window.notebook.permanentlyDeletePage(id);
    await get().loadTrash();
  },

  loadTrash: async () => {
    const trashPages = await window.notebook.getTrash();
    set({ trashPages });
  },

  setShowTrash: async (show) => {
    if (show) await get().flushBeforeNavigation();
    set({ showTrash: show, currentPageId: null, currentPage: null, blocks: [], pageTags: [] });
    if (show) get().loadTrash();
  },

  loadBlocks: async (pageId) => {
    const blocks = await window.notebook.getBlocks(pageId);
    set({ blocks });
  },

  createBlock: async (type, content, label) => {
    const { currentPageId } = get();
    if (!currentPageId) return;
    await window.notebook.createBlock(currentPageId, type, content, label);
    await get().loadBlocks(currentPageId);
  },

  updateBlock: async (id, data) => {
    set((state) => ({
      blocks: state.blocks.map((b) => (b.id === id ? { ...b, ...data } : b)),
    }));
    await window.notebook.updateBlock(id, data);
  },

  deleteBlock: async (id) => {
    await window.notebook.deleteBlock(id);
    const { currentPageId } = get();
    if (currentPageId) await get().loadBlocks(currentPageId);
  },

  reorderBlocks: async (blockIds) => {
    const { currentPageId } = get();
    if (!currentPageId) return;
    await window.notebook.reorderBlocks(currentPageId, blockIds);
    await get().loadBlocks(currentPageId);
  },

  saveNotes: async (notes) => {
    const { currentPageId, currentPage } = get();
    if (!currentPageId || !currentPage) return;
    set({ currentPage: { ...currentPage, notes } });
    await window.notebook.updatePage(currentPageId, { notes });
  },

  loadTags: async () => {
    const tags = await window.notebook.getTags();
    set({ tags });
  },

  createTag: async (name, color) => {
    await window.notebook.createTag(name, color);
    await get().loadTags();
  },

  deleteTag: async (id) => {
    await window.notebook.deleteTag(id);
    await get().loadTags();
  },

  addTagToPage: async (pageId, tagId) => {
    await window.notebook.addTagToPage(pageId, tagId);
    await get().loadPageTags(pageId);
  },

  removeTagFromPage: async (pageId, tagId) => {
    await window.notebook.removeTagFromPage(pageId, tagId);
    await get().loadPageTags(pageId);
  },

  loadPageTags: async (pageId) => {
    const pageTags = await window.notebook.getPageTags(pageId);
    set({ pageTags });
  },

  setGlobalSearchOpen: (open) => set({ globalSearchOpen: open }),
  setPageSearchOpen: (open) => set({ pageSearchOpen: open, pageSearchQuery: '' }),
  setPageSearchQuery: (query) => set({ pageSearchQuery: query }),

  toggleTheme: () => {
    const newTheme = get().theme === 'dark' ? 'light' : 'dark';
    set({ theme: newTheme });
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, newTheme);
    } catch {
      /* ignore */
    }
  },
}));
