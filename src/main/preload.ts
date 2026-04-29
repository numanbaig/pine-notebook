import { contextBridge, ipcRenderer } from 'electron';

const api = {
  persistDatabaseSync: () => {
    ipcRenderer.sendSync('db:persistSync');
  },
  persistDatabase: () => ipcRenderer.invoke('db:persist'),

  // Pages
  getPages: () => ipcRenderer.invoke('pages:getAll'),
  getPage: (id: string) => ipcRenderer.invoke('pages:get', id),
  createPage: (title: string, viewMode?: 'notes' | 'blocks') =>
    ipcRenderer.invoke('pages:create', title, viewMode),
  updatePage: (id: string, data: Record<string, unknown>) =>
    ipcRenderer.invoke('pages:update', id, data),
  touchPage: (id: string) => ipcRenderer.invoke('pages:touch', id),
  deletePage: (id: string) => ipcRenderer.invoke('pages:delete', id),
  restorePage: (id: string) => ipcRenderer.invoke('pages:restore', id),
  getTrash: () => ipcRenderer.invoke('pages:getTrash'),
  permanentlyDeletePage: (id: string) => ipcRenderer.invoke('pages:permanentlyDelete', id),
  exportPageFile: (pageId: string) => ipcRenderer.invoke('pages:exportFile', pageId),
  exportAllPages: () => ipcRenderer.invoke('pages:exportAll'),
  importPageFile: () => ipcRenderer.invoke('pages:importFile'),

  // Blocks
  getBlocks: (pageId: string) => ipcRenderer.invoke('blocks:getAll', pageId),
  createBlock: (pageId: string, type: string, content: string, label: string) =>
    ipcRenderer.invoke('blocks:create', pageId, type, content, label),
  updateBlock: (id: string, data: Record<string, unknown>) =>
    ipcRenderer.invoke('blocks:update', id, data),
  deleteBlock: (id: string) => ipcRenderer.invoke('blocks:delete', id),
  reorderBlocks: (pageId: string, blockIds: string[]) =>
    ipcRenderer.invoke('blocks:reorder', pageId, blockIds),

  // Tags
  getTags: () => ipcRenderer.invoke('tags:getAll'),
  createTag: (name: string, color: string) => ipcRenderer.invoke('tags:create', name, color),
  deleteTag: (id: string) => ipcRenderer.invoke('tags:delete', id),
  addTagToPage: (pageId: string, tagId: string) =>
    ipcRenderer.invoke('tags:addToPage', pageId, tagId),
  removeTagFromPage: (pageId: string, tagId: string) =>
    ipcRenderer.invoke('tags:removeFromPage', pageId, tagId),
  getPageTags: (pageId: string) => ipcRenderer.invoke('tags:getPageTags', pageId),

  // Search
  globalSearch: (query: string) => ipcRenderer.invoke('search:global', query),
};

contextBridge.exposeInMainWorld('notebook', api);
