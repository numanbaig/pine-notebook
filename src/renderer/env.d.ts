type ExportPageResult =
  | { ok: true; filePath: string }
  | { ok: false; canceled?: boolean; error?: string };

type ExportAllPagesResult =
  | { ok: true; folderPath: string; count: number }
  | { ok: false; canceled?: boolean; error?: string };

type ImportPageResult =
  | { ok: true; pageId: string }
  | { ok: false; canceled?: boolean; error?: string };

interface NotebookAPI {
  persistDatabaseSync: () => void;
  persistDatabase: () => Promise<void>;

  getPages: () => Promise<Page[]>;
  getPage: (id: string) => Promise<Page | null>;
  createPage: (title: string, viewMode?: 'notes' | 'blocks') => Promise<Page>;
  updatePage: (id: string, data: Partial<Page>) => Promise<Page>;
  touchPage: (id: string) => Promise<Page | null>;
  deletePage: (id: string) => Promise<void>;
  restorePage: (id: string) => Promise<void>;
  getTrash: () => Promise<Page[]>;
  permanentlyDeletePage: (id: string) => Promise<void>;
  exportPageFile: (pageId: string) => Promise<ExportPageResult>;
  exportAllPages: () => Promise<ExportAllPagesResult>;
  importPageFile: () => Promise<ImportPageResult>;

  getBlocks: (pageId: string) => Promise<Block[]>;
  createBlock: (pageId: string, type: string, content: string, label: string) => Promise<Block>;
  updateBlock: (id: string, data: Partial<Block>) => Promise<Block>;
  deleteBlock: (id: string) => Promise<void>;
  reorderBlocks: (pageId: string, blockIds: string[]) => Promise<void>;

  getTags: () => Promise<Tag[]>;
  createTag: (name: string, color: string) => Promise<Tag>;
  deleteTag: (id: string) => Promise<void>;
  addTagToPage: (pageId: string, tagId: string) => Promise<void>;
  removeTagFromPage: (pageId: string, tagId: string) => Promise<void>;
  getPageTags: (pageId: string) => Promise<Tag[]>;

  globalSearch: (query: string) => Promise<SearchResult[]>;
}

interface Page {
  id: string;
  title: string;
  icon: string;
  isPinned: number;
  isDeleted: number;
  viewMode: 'blocks' | 'notes';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

interface Block {
  id: string;
  pageId: string;
  type: 'text' | 'password' | 'link' | 'code';
  content: string;
  label: string;
  order: number;
  createdAt: string;
}

interface Tag {
  id: string;
  name: string;
  color: string;
}

interface SearchResult {
  pageId: string;
  pageTitle: string;
  blockId?: string;
  blockContent?: string;
  blockLabel?: string;
  blockType?: string;
  matchSource: 'title' | 'content';
  snippet: string;
}

interface GlobalSearchJump {
  pageId: string;
  query: string;
  blockId?: string;
  kind: 'title' | 'notes' | 'block';
}

interface Window {
  notebook: NotebookAPI;
}
