import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store/appStore';

export default function NewPageDialog() {
  const { newPageDialogOpen, closeNewPageDialog, createPage } = useAppStore();
  const [kind, setKind] = useState<'notes' | 'blocks'>('notes');

  useEffect(() => {
    if (newPageDialogOpen) setKind('notes');
  }, [newPageDialogOpen]);

  if (!newPageDialogOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && closeNewPageDialog()}
    >
      <div className="w-full max-w-md bg-th-surface border border-th-border rounded-2xl shadow-2xl p-6">
        <h2 className="text-lg font-semibold text-th-fg mb-1">New page</h2>
        <p className="text-sm text-th-fg-3 mb-4">Notes is the default: one free-form page. Blocks gives separate labeled cards for passwords, links, and snippets.</p>

        <div className="grid grid-cols-2 gap-2 mb-6">
          <button
            type="button"
            onClick={() => setKind('notes')}
            className={`rounded-xl border-2 p-4 text-left transition-colors ${
              kind === 'notes'
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-th-border hover:border-th-fg-4'
            }`}
          >
            <div className="text-sm font-medium text-th-fg">Notes</div>
            <div className="text-xs text-th-fg-3 mt-1">Free-form text. Paste whole pages, keys, or long snippets.</div>
          </button>
          <button
            type="button"
            onClick={() => setKind('blocks')}
            className={`rounded-xl border-2 p-4 text-left transition-colors ${
              kind === 'blocks'
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-th-border hover:border-th-fg-4'
            }`}
          >
            <div className="text-sm font-medium text-th-fg">Blocks</div>
            <div className="text-xs text-th-fg-3 mt-1">Labeled items: passwords, links, and snippets in separate cards.</div>
          </button>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={closeNewPageDialog}
            className="px-4 py-2 text-sm rounded-lg text-th-fg-3 hover:text-th-fg hover:bg-th-raised transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await createPage(kind);
                closeNewPageDialog();
              } catch (e) {
                console.error('Could not create page:', e);
              }
            }}
            className="px-4 py-2 text-sm rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
