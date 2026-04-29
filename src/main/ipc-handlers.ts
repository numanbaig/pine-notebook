import { BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'fs';
import path from 'path';
import * as db from './database';
import {
  buildExportFileContent,
  parseImportedFile,
  sanitizeFilename,
  type ExportPayloadV1,
} from './pageFileFormat';

const EXPORT_FOLDER_NAME = 'Pine Notebook';

function buildPayloadForPage(pageId: string): ExportPayloadV1 | null {
  const page = db.getPage(pageId);
  if (!page) return null;
  const blocksRaw = db.getAllBlocks(pageId) as Record<string, unknown>[];
  const blocks = blocksRaw.map((b) => ({
    type: String(b.type ?? 'text'),
    label: String(b.label ?? ''),
    content: String(b.content ?? ''),
  }));
  const p = page as Record<string, unknown>;
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    page: {
      title: String(p.title ?? 'Untitled'),
      notes: String(p.notes ?? ''),
      viewMode: p.viewMode === 'blocks' ? 'blocks' : 'notes',
      icon: String(p.icon ?? '📄'),
    },
    blocks,
  };
}

export function registerIpcHandlers() {
  ipcMain.on('db:persistSync', () => {
    db.persistDatabase();
  });

  /** Async persist — does not block the renderer (use on visibility change / background). */
  ipcMain.handle('db:persist', () => {
    db.persistDatabase();
  });

  // Pages
  ipcMain.handle('pages:getAll', () => db.getAllPages());
  ipcMain.handle('pages:get', (_, id: string) => db.getPage(id));
  ipcMain.handle('pages:create', (_, title: string, viewMode?: string) =>
    db.createPage(title, viewMode ?? 'notes')
  );
  ipcMain.handle('pages:update', (_, id: string, data: Record<string, unknown>) =>
    db.updatePage(id, data)
  );
  ipcMain.handle('pages:touch', (_, id: string) => db.touchPage(id));
  ipcMain.handle('pages:delete', (_, id: string) => db.deletePage(id));
  ipcMain.handle('pages:restore', (_, id: string) => db.restorePage(id));
  ipcMain.handle('pages:getTrash', () => db.getTrash());
  ipcMain.handle('pages:permanentlyDelete', (_, id: string) =>
    db.permanentlyDeletePage(id)
  );

  ipcMain.handle('pages:exportFile', async (_, pageId: string) => {
    try {
      const payload = buildPayloadForPage(pageId);
      if (!payload) return { ok: false as const, error: 'Page not found' };
      const content = buildExportFileContent(payload);
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const { canceled, filePath } = await dialog.showSaveDialog(win ?? undefined, {
        title: 'Export page',
        defaultPath: `${sanitizeFilename(payload.page.title)}.txt`,
        filters: [
          { name: 'Text file', extensions: ['txt'] },
          { name: 'JSON', extensions: ['json'] },
          { name: 'All files', extensions: ['*'] },
        ],
      });
      if (canceled || !filePath) return { ok: false as const, canceled: true };
      fs.writeFileSync(filePath, content, 'utf8');
      return { ok: true as const, filePath };
    } catch (e) {
      return {
        ok: false as const,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  });

  ipcMain.handle('pages:exportAll', async () => {
    try {
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const { canceled, filePaths } = await dialog.showOpenDialog(win ?? undefined, {
        title: `Export all pages — choose where to create the “${EXPORT_FOLDER_NAME}” folder`,
        buttonLabel: 'Choose folder',
        properties: ['openDirectory', 'createDirectory'],
      });
      if (canceled || !filePaths?.[0]) return { ok: false as const, canceled: true };

      const parentDir = filePaths[0];
      const destDir = path.join(parentDir, EXPORT_FOLDER_NAME);
      fs.mkdirSync(destDir, { recursive: true });

      const pages = db.getAllPages() as Record<string, unknown>[];
      const usedNames = new Set<string>();
      let count = 0;
      for (const row of pages) {
        const id = String(row.id);
        const payload = buildPayloadForPage(id);
        if (!payload) continue;
        const content = buildExportFileContent(payload);
        const base = sanitizeFilename(payload.page.title);
        let fileName = `${base}.txt`;
        let n = 2;
        while (usedNames.has(fileName)) {
          fileName = `${base} (${n}).txt`;
          n += 1;
        }
        usedNames.add(fileName);
        fs.writeFileSync(path.join(destDir, fileName), content, 'utf8');
        count += 1;
      }

      return { ok: true as const, folderPath: destDir, count };
    } catch (e) {
      return {
        ok: false as const,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  });

  ipcMain.handle('pages:importFile', async () => {
    try {
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const { canceled, filePaths } = await dialog.showOpenDialog(win ?? undefined, {
        title: 'Import page',
        properties: ['openFile'],
        filters: [
          { name: 'Text or JSON', extensions: ['txt', 'json'] },
          { name: 'All files', extensions: ['*'] },
        ],
      });
      if (canceled || !filePaths?.[0]) return { ok: false as const, canceled: true };
      let raw = fs.readFileSync(filePaths[0], 'utf8');
      if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
      const data = parseImportedFile(raw);
      const title = data.page.title.trim() || 'Imported';
      const vm = data.page.viewMode === 'blocks' ? 'blocks' : 'notes';
      const created = db.createPage(title, vm) as Record<string, unknown>;
      const newId = String(created.id);
      db.updatePage(newId, {
        notes: data.page.notes,
        icon: data.page.icon,
        viewMode: vm,
      });
      for (const b of data.blocks) {
        db.createBlock(newId, b.type, b.content, b.label);
      }
      return { ok: true as const, pageId: newId };
    } catch (e) {
      return {
        ok: false as const,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  });

  // Blocks
  ipcMain.handle('blocks:getAll', (_, pageId: string) => db.getAllBlocks(pageId));
  ipcMain.handle(
    'blocks:create',
    (_, pageId: string, type: string, content: string, label: string) =>
      db.createBlock(pageId, type, content, label)
  );
  ipcMain.handle('blocks:update', (_, id: string, data: Record<string, unknown>) =>
    db.updateBlock(id, data)
  );
  ipcMain.handle('blocks:delete', (_, id: string) => db.deleteBlock(id));
  ipcMain.handle('blocks:reorder', (_, pageId: string, blockIds: string[]) =>
    db.reorderBlocks(pageId, blockIds)
  );

  // Tags
  ipcMain.handle('tags:getAll', () => db.getAllTags());
  ipcMain.handle('tags:create', (_, name: string, color: string) =>
    db.createTag(name, color)
  );
  ipcMain.handle('tags:delete', (_, id: string) => db.deleteTag(id));
  ipcMain.handle('tags:addToPage', (_, pageId: string, tagId: string) =>
    db.addTagToPage(pageId, tagId)
  );
  ipcMain.handle('tags:removeFromPage', (_, pageId: string, tagId: string) =>
    db.removeTagFromPage(pageId, tagId)
  );
  ipcMain.handle('tags:getPageTags', (_, pageId: string) =>
    db.getPageTags(pageId)
  );

  // Search
  ipcMain.handle('search:global', (_, query: string) => db.globalSearch(query));
}
