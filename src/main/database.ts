import initSqlJs, { Database as SqlJsDatabase, SqlValue } from 'sql.js';
import { app } from 'electron';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { tokenizeQuery, tokenMatchScore, snippetLinesAroundMatch } from '../shared/searchMatch';

let db: SqlJsDatabase | null = null;

function getDbPath(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'notebook.db');
}

function saveDatabase() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(getDbPath(), buffer);
}

/** Write in-memory DB to disk (call on quit and before window closes). */
export function persistDatabase() {
  saveDatabase();
}

export async function initDatabase(): Promise<void> {
  const SQL = await initSqlJs();
  const dbPath = getDbPath();

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run('PRAGMA journal_mode = WAL;');
  db.run('PRAGMA foreign_keys = ON;');

  db.run(`
    CREATE TABLE IF NOT EXISTS pages (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'Untitled',
      icon TEXT NOT NULL DEFAULT '📄',
      isPinned INTEGER NOT NULL DEFAULT 0,
      isDeleted INTEGER NOT NULL DEFAULT 0,
      viewMode TEXT NOT NULL DEFAULT 'notes',
      notes TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS blocks (
      id TEXT PRIMARY KEY,
      pageId TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'text',
      content TEXT NOT NULL DEFAULT '',
      label TEXT NOT NULL DEFAULT '',
      "order" INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (pageId) REFERENCES pages(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL DEFAULT '#3b82f6'
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS page_tags (
      pageId TEXT NOT NULL,
      tagId TEXT NOT NULL,
      PRIMARY KEY (pageId, tagId),
      FOREIGN KEY (pageId) REFERENCES pages(id) ON DELETE CASCADE,
      FOREIGN KEY (tagId) REFERENCES tags(id) ON DELETE CASCADE
    );
  `);

  // Migrations for existing databases
  try { db.run(`ALTER TABLE pages ADD COLUMN viewMode TEXT NOT NULL DEFAULT 'blocks'`); } catch { /* already exists */ }
  try { db.run(`ALTER TABLE pages ADD COLUMN notes TEXT NOT NULL DEFAULT ''`); } catch { /* already exists */ }

  saveDatabase();
}

export function getDb(): SqlJsDatabase {
  if (!db) throw new Error('Database not initialized');
  return db;
}

// ── Pages ──

export function getAllPages() {
  const rows = getDb().exec(
    `SELECT * FROM pages WHERE isDeleted = 0 ORDER BY isPinned DESC, updatedAt DESC`
  );
  return rowsToObjects(rows);
}

export function getPage(id: string) {
  const rows = getDb().exec(`SELECT * FROM pages WHERE id = ?`, [id]);
  const objects = rowsToObjects(rows);
  return objects[0] || null;
}

export function createPage(title: string, viewMode: string = 'notes') {
  const id = uuidv4();
  const now = new Date().toISOString();
  getDb().run(
    `INSERT INTO pages (id, title, viewMode, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`,
    [id, title, viewMode, now, now]
  );
  saveDatabase();
  const created = getPage(id);
  if (!created) {
    throw new Error(`createPage: failed to read page after insert (id=${id})`);
  }
  return created;
}

/** Bump updatedAt so the page sorts first within its pinned/unpinned group (used when opening a page). */
export function touchPage(id: string) {
  const now = new Date().toISOString();
  getDb().run(`UPDATE pages SET updatedAt = ? WHERE id = ? AND isDeleted = 0`, [now, id]);
  saveDatabase();
  return getPage(id);
}

export function updatePage(id: string, data: Record<string, unknown>) {
  const allowedFields = ['title', 'icon', 'isPinned', 'isDeleted', 'viewMode', 'notes'];
  const updates: string[] = [];
  const values: SqlValue[] = [];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(data[field] as SqlValue);
    }
  }

  if (updates.length === 0) return getPage(id);

  updates.push(`updatedAt = ?`);
  values.push(new Date().toISOString());
  values.push(id);

  getDb().run(`UPDATE pages SET ${updates.join(', ')} WHERE id = ?`, values);
  saveDatabase();
  return getPage(id);
}

export function deletePage(id: string) {
  getDb().run(`UPDATE pages SET isDeleted = 1, updatedAt = ? WHERE id = ?`, [
    new Date().toISOString(),
    id,
  ]);
  saveDatabase();
}

export function restorePage(id: string) {
  getDb().run(`UPDATE pages SET isDeleted = 0, updatedAt = ? WHERE id = ?`, [
    new Date().toISOString(),
    id,
  ]);
  saveDatabase();
}

export function getTrash() {
  const rows = getDb().exec(
    `SELECT * FROM pages WHERE isDeleted = 1 ORDER BY updatedAt DESC`
  );
  return rowsToObjects(rows);
}

export function permanentlyDeletePage(id: string) {
  getDb().run(`DELETE FROM pages WHERE id = ?`, [id]);
  saveDatabase();
}

// ── Blocks ──

export function getAllBlocks(pageId: string) {
  const rows = getDb().exec(
    `SELECT * FROM blocks WHERE pageId = ? ORDER BY "order" ASC`,
    [pageId]
  );
  return rowsToObjects(rows);
}

export function createBlock(
  pageId: string,
  type: string,
  content: string,
  label: string
) {
  const id = uuidv4();
  const now = new Date().toISOString();

  const maxOrderRows = getDb().exec(
    `SELECT COALESCE(MAX("order"), -1) as maxOrd FROM blocks WHERE pageId = ?`,
    [pageId]
  );
  const maxOrder = rowsToObjects(maxOrderRows)[0]?.maxOrd ?? -1;

  getDb().run(
    `INSERT INTO blocks (id, pageId, type, content, label, "order", createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, pageId, type, content, label, (maxOrder as number) + 1, now]
  );

  getDb().run(`UPDATE pages SET updatedAt = ? WHERE id = ?`, [now, pageId]);
  saveDatabase();

  const rows = getDb().exec(`SELECT * FROM blocks WHERE id = ?`, [id]);
  return rowsToObjects(rows)[0];
}

export function updateBlock(id: string, data: Record<string, unknown>) {
  const allowedFields = ['type', 'content', 'label'];
  const updates: string[] = [];
  const values: SqlValue[] = [];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(data[field] as SqlValue);
    }
  }

  if (updates.length === 0) {
    const rows = getDb().exec(`SELECT * FROM blocks WHERE id = ?`, [id]);
    return rowsToObjects(rows)[0];
  }

  values.push(id);
  getDb().run(`UPDATE blocks SET ${updates.join(', ')} WHERE id = ?`, values);

  const rows = getDb().exec(`SELECT * FROM blocks WHERE id = ?`, [id]);
  const block = rowsToObjects(rows)[0];
  if (block) {
    const now = new Date().toISOString();
    getDb().run(`UPDATE pages SET updatedAt = ? WHERE id = ?`, [
      now,
      block.pageId as string,
    ]);
  }
  saveDatabase();
  return block;
}

export function deleteBlock(id: string) {
  const rows = getDb().exec(`SELECT pageId FROM blocks WHERE id = ?`, [id]);
  const block = rowsToObjects(rows)[0];

  getDb().run(`DELETE FROM blocks WHERE id = ?`, [id]);

  if (block) {
    const now = new Date().toISOString();
    getDb().run(`UPDATE pages SET updatedAt = ? WHERE id = ?`, [
      now,
      block.pageId as string,
    ]);
  }
  saveDatabase();
}

export function reorderBlocks(pageId: string, blockIds: string[]) {
  for (let i = 0; i < blockIds.length; i++) {
    getDb().run(
      `UPDATE blocks SET "order" = ? WHERE id = ? AND pageId = ?`,
      [i, blockIds[i], pageId]
    );
  }
  saveDatabase();
}

// ── Tags ──

export function getAllTags() {
  const rows = getDb().exec(`SELECT * FROM tags ORDER BY name ASC`);
  return rowsToObjects(rows);
}

export function createTag(name: string, color: string) {
  const id = uuidv4();
  getDb().run(`INSERT INTO tags (id, name, color) VALUES (?, ?, ?)`, [
    id,
    name,
    color,
  ]);
  saveDatabase();
  const rows = getDb().exec(`SELECT * FROM tags WHERE id = ?`, [id]);
  return rowsToObjects(rows)[0];
}

export function deleteTag(id: string) {
  getDb().run(`DELETE FROM tags WHERE id = ?`, [id]);
  saveDatabase();
}

export function addTagToPage(pageId: string, tagId: string) {
  getDb().run(
    `INSERT OR IGNORE INTO page_tags (pageId, tagId) VALUES (?, ?)`,
    [pageId, tagId]
  );
  saveDatabase();
}

export function removeTagFromPage(pageId: string, tagId: string) {
  getDb().run(`DELETE FROM page_tags WHERE pageId = ? AND tagId = ?`, [
    pageId,
    tagId,
  ]);
  saveDatabase();
}

export function getPageTags(pageId: string) {
  const rows = getDb().exec(
    `SELECT t.* FROM tags t INNER JOIN page_tags pt ON t.id = pt.tagId WHERE pt.pageId = ?`,
    [pageId]
  );
  return rowsToObjects(rows);
}

// ── Search ──

export function globalSearch(query: string) {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];

  /** Case-insensitive substring match; avoids LIKE treating % and _ as wildcards. */
  const titleConds = tokens.map(() => 'INSTR(LOWER(p.title), LOWER(?)) > 0').join(' AND ');
  const titleParams = [...tokens];

  const blockConds = tokens
    .map(() => '(INSTR(LOWER(b.content), LOWER(?)) > 0 OR INSTR(LOWER(b.label), LOWER(?)) > 0)')
    .join(' AND ');
  const blockParams = tokens.flatMap((t) => [t, t]);

  const notesConds = tokens.map(() => 'INSTR(LOWER(p.notes), LOWER(?)) > 0').join(' AND ');
  const notesParams = [...tokens];

  const rows = getDb().exec(
    `
    SELECT
      p.id as pageId,
      p.title as pageTitle,
      NULL as blockId,
      NULL as blockContent,
      NULL as blockLabel,
      NULL as blockType,
      'title' as matchSource,
      p.title as snippet
    FROM pages p
    WHERE p.isDeleted = 0 AND ${titleConds}

    UNION ALL

    SELECT
      p.id as pageId,
      p.title as pageTitle,
      b.id as blockId,
      b.content as blockContent,
      b.label as blockLabel,
      b.type as blockType,
      'content' as matchSource,
      b.content as snippet
    FROM blocks b
    INNER JOIN pages p ON b.pageId = p.id
    WHERE p.isDeleted = 0 AND ${blockConds}

    UNION ALL

    SELECT
      p.id as pageId,
      p.title as pageTitle,
      NULL as blockId,
      p.notes as blockContent,
      'Page Notes' as blockLabel,
      'notes' as blockType,
      'content' as matchSource,
      p.notes as snippet
    FROM pages p
    WHERE p.isDeleted = 0 AND p.notes != '' AND ${notesConds}
    `,
    [...titleParams, ...blockParams, ...notesParams]
  );

  const raw = rowsToObjects(rows) as Record<string, unknown>[];

  function rowScore(r: Record<string, unknown>): number {
    const ms = String(r.matchSource ?? '');
    const bl = r.blockLabel != null ? String(r.blockLabel) : '';
    const bc = r.blockContent != null ? String(r.blockContent) : '';
    const sn = String(r.snippet ?? '');
    if (ms === 'title') return tokens.length * 3;
    if (String(r.blockType) === 'notes') {
      return tokenMatchScore(bl, sn, tokens);
    }
    return tokenMatchScore(bl, bc || sn, tokens);
  }

  raw.sort((a, b) => {
    const d = rowScore(b) - rowScore(a);
    if (d !== 0) return d;
    return String(a.pageTitle ?? '').localeCompare(String(b.pageTitle ?? ''));
  });

  for (const r of raw) {
    const ms = String(r.matchSource ?? '');
    if (ms === 'title') {
      r.snippet = String(r.pageTitle ?? '');
      continue;
    }
    const full = String(r.blockContent ?? r.snippet ?? '');
    r.snippet = snippetLinesAroundMatch(full, tokens);
  }

  return raw.slice(0, 50);
}

// ── Helpers ──

/** sql.js / SQLite often returns lowercase column names; the renderer expects camelCase. */
function normalizeColumnName(col: string): string {
  const lower = col.toLowerCase();
  const map: Record<string, string> = {
    id: 'id',
    viewmode: 'viewMode',
    ispinned: 'isPinned',
    isdeleted: 'isDeleted',
    createdat: 'createdAt',
    updatedat: 'updatedAt',
    pageid: 'pageId',
    pagetitle: 'pageTitle',
    blockid: 'blockId',
    blockcontent: 'blockContent',
    blocklabel: 'blockLabel',
    blocktype: 'blockType',
    matchsource: 'matchSource',
  };
  return map[lower] ?? col;
}

function rowsToObjects(
  result: { columns: string[]; values: unknown[][] }[]
): Record<string, unknown>[] {
  if (!result || result.length === 0) return [];
  const { columns, values } = result[0];
  return values.map((row) => {
    const obj: Record<string, unknown> = {};
    columns.forEach((col, i) => {
      obj[normalizeColumnName(col)] = row[i];
    });
    return obj;
  });
}
