/** Plain-text export is raw content only; import supports JSON, legacy structured .txt, or any UTF-8 text as notes. */

export const JSON_MARKER = '=== NOTEBOOK_JSON (do not edit below for re-import) ===';

export type ExportBlock = {
  type: string;
  label: string;
  content: string;
};

export type ExportPayloadV1 = {
  version: 1;
  exportedAt: string;
  page: {
    title: string;
    notes: string;
    viewMode: string;
    icon: string;
  };
  blocks: ExportBlock[];
};

/** Notes plus each block: optional "Label: …" line then body; blocks separated by a blank line. */
export function buildExportFileContent(payload: ExportPayloadV1): string {
  const { page, blocks } = payload;
  const notes = page.notes ?? '';
  const blockTexts = blocks
    .map((b) => formatBlockPlainExport(b))
    .filter((c) => c.length > 0);
  const parts: string[] = [];
  if (notes.length > 0) parts.push(notes);
  if (blockTexts.length > 0) parts.push(blockTexts.join('\n\n'));
  if (parts.length === 0) return '';
  return parts.join('\n\n');
}

function formatBlockPlainExport(b: ExportBlock): string {
  const content = (b.content ?? '').replace(/\r\n/g, '\n');
  const label = (b.label ?? '').trim();
  if (label.length > 0 && content.length > 0) {
    return `Label: ${label}\n${content}`;
  }
  if (label.length > 0) {
    return `Label: ${label}`;
  }
  return content;
}

export function parseImportedFile(raw: string): ExportPayloadV1 {
  const text = raw.replace(/^\uFEFF/, '');
  const trimmed = text.trim();

  if (trimmed.startsWith('{')) {
    return validatePayload(JSON.parse(trimmed));
  }
  const idx = text.indexOf(JSON_MARKER);
  if (idx !== -1) {
    const jsonPart = text.slice(idx + JSON_MARKER.length).trim();
    return validatePayload(JSON.parse(jsonPart));
  }

  const fromText = parsePlainTextExport(text);
  if (fromText) return fromText;

  return parseContentOnlyFallback(text);
}

/** Parse plain-text export (no JSON section); legacy MY NOTEBOOK / PINE PAGES / PINE NOTEBOOK header or minimal NOTES+BLOCKS only. */
function parsePlainTextExport(raw: string): ExportPayloadV1 | null {
  const head = raw.trimStart();
  const hasLegacyHeader = /^(MY NOTEBOOK|PINE PAGES|PINE NOTEBOOK)/m.test(head);
  const hasMinimalExport = /^=== NOTES ===/m.test(head);
  if (!hasLegacyHeader && !hasMinimalExport) {
    return null;
  }

  const notesMatch = raw.match(/=== NOTES ===\s*\r?\n([\s\S]*?)(?=\r?\n=== BLOCKS ===)/);
  let notes = notesMatch ? notesMatch[1].replace(/\r\n/g, '\n').replace(/\n$/, '') : '';
  if (notes.trim() === '(empty)') notes = '';

  const blocksMatch = raw.match(/=== BLOCKS ===\s*\r?\n([\s\S]*)$/);
  const blocksSection = blocksMatch ? blocksMatch[1].trim() : '';

  const blocks: ExportBlock[] = [];
  if (blocksSection && blocksSection !== '(no blocks)') {
    const chunks = blocksSection
      .split(/--- BLOCK ---/)
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    for (const chunk of chunks) {
      blocks.push(parseBlockChunk(chunk));
    }
  }

  let exportedAt = new Date().toISOString();
  let title = 'Imported';
  let icon = '📄';
  let viewMode: 'notes' | 'blocks' = blocks.length > 0 ? 'blocks' : 'notes';

  if (hasLegacyHeader) {
    const exportedMatch = raw.match(/^Exported:\s*(.+)$/m);
    if (exportedMatch?.[1]?.trim()) exportedAt = exportedMatch[1].trim();
    const titleMatch = raw.match(/^Title:\s*(.*)$/m);
    const iconMatch = raw.match(/^Icon:\s*(.*)$/m);
    const viewModeMatch = raw.match(/^ViewMode:\s*(\S+)\s*$/m);
    if (titleMatch?.[1] !== undefined) title = titleMatch[1].trim() || 'Imported';
    if (iconMatch?.[1] !== undefined) icon = iconMatch[1].trim() || '📄';
    const vmRaw = viewModeMatch?.[1]?.toLowerCase();
    if (vmRaw === 'blocks' || vmRaw === 'notes') viewMode = vmRaw;
  }

  return {
    version: 1,
    exportedAt,
    page: { title, notes, viewMode, icon },
    blocks,
  };
}

/** Plain file with no markers: treat entire body as notes (UTF-8). */
function parseContentOnlyFallback(raw: string): ExportPayloadV1 {
  const text = raw.replace(/^\uFEFF/, '');
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    page: {
      title: 'Imported',
      notes: text,
      viewMode: 'notes',
      icon: '📄',
    },
    blocks: [],
  };
}

function parseBlockChunk(chunk: string): ExportBlock {
  const lines = chunk.split(/\r?\n/);
  let type = 'text';
  let label = '';
  const contentLines: string[] = [];
  let phase: 'seek' | 'afterContent' = 'seek';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (phase === 'seek') {
      if (line.startsWith('Type:')) {
        type = line.slice(5).trim() || 'text';
        continue;
      }
      if (line.startsWith('Label:')) {
        label = line.slice(6).trim();
        continue;
      }
      if (line.startsWith('Content:')) {
        phase = 'afterContent';
        contentLines.push(...lines.slice(i + 1));
        break;
      }
    }
  }

  let content = contentLines.join('\n');
  if (content.endsWith('\n')) content = content.slice(0, -1);

  return { type, label, content };
}

function validatePayload(data: unknown): ExportPayloadV1 {
  if (!data || typeof data !== 'object') throw new Error('Invalid file');
  const o = data as Record<string, unknown>;
  if (o.version !== 1) throw new Error('Unsupported export version');
  const page = o.page as Record<string, unknown> | undefined;
  if (!page || typeof page.title !== 'string') throw new Error('Invalid page data');
  const blocks = o.blocks;
  if (!Array.isArray(blocks)) throw new Error('Invalid blocks');
  const safeBlocks: ExportBlock[] = blocks.map((b) => {
    const x = b as Record<string, unknown>;
    return {
      type: typeof x.type === 'string' ? x.type : 'text',
      label: typeof x.label === 'string' ? x.label : '',
      content: typeof x.content === 'string' ? x.content : '',
    };
  });
  return {
    version: 1,
    exportedAt: typeof o.exportedAt === 'string' ? o.exportedAt : new Date().toISOString(),
    page: {
      title: page.title,
      notes: typeof page.notes === 'string' ? page.notes : '',
      viewMode: page.viewMode === 'blocks' || page.viewMode === 'notes' ? page.viewMode : 'notes',
      icon: typeof page.icon === 'string' ? page.icon : '📄',
    },
    blocks: safeBlocks,
  };
}

export function sanitizeFilename(title: string): string {
  const s = title.replace(/[/\\?%*:|"<>]/g, '').trim() || 'Untitled';
  return s.slice(0, 80);
}
