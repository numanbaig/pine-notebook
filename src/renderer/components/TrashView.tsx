import React from 'react';
import { useAppStore } from '../store/appStore';

export default function TrashView() {
  const { trashPages, restorePage, permanentlyDeletePage } = useAppStore();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="shrink-0 px-8 pt-6 pb-4 border-b border-th-border/30">
        <h1 className="text-2xl font-bold text-th-fg flex items-center gap-3">
          <svg className="w-7 h-7 text-th-fg-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Trash
        </h1>
        <p className="text-sm text-th-fg-4 mt-1">Deleted pages can be restored or permanently removed.</p>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-4 space-y-2">
        {trashPages.length === 0 && (
          <div className="text-center py-12 text-th-fg-4 text-sm">Trash is empty</div>
        )}

        {trashPages.map((page) => (
          <div key={page.id} className="flex items-center gap-3 p-3 rounded-xl bg-th-surface border border-th-border/50">
            <span className="text-xl">{page.icon}</span>
            <div className="flex-1 min-w-0">
              <div className="text-sm text-th-fg truncate">{page.title}</div>
              <div className="text-xs text-th-fg-4">Deleted {new Date(page.updatedAt).toLocaleDateString()}</div>
            </div>
            <button onClick={() => restorePage(page.id)} className="px-3 py-1.5 text-xs rounded-lg text-emerald-500 hover:bg-emerald-500/10 transition-colors">Restore</button>
            <button onClick={() => permanentlyDeletePage(page.id)} className="px-3 py-1.5 text-xs rounded-lg text-red-500 hover:bg-red-500/10 transition-colors">Delete Forever</button>
          </div>
        ))}
      </div>
    </div>
  );
}
