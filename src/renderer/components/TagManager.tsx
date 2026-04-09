import React, { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../store/appStore';

const TAG_COLORS = [
  '#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#06b6d4',
];

export default function TagManager({ pageId }: { pageId: string }) {
  const { tags, pageTags, loadTags, addTagToPage, removeTagFromPage, createTag } = useAppStore();
  const [showMenu, setShowMenu] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(TAG_COLORS[0]);
  const [showNewTag, setShowNewTag] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { loadTags(); }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
        setShowNewTag(false);
      }
    }
    if (showMenu) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showMenu]);

  const pageTagIds = new Set(pageTags.map((t) => t.id));
  const availableTags = tags.filter((t) => !pageTagIds.has(t.id));

  const handleCreateTag = () => {
    if (!newTagName.trim()) return;
    createTag(newTagName.trim(), newTagColor).then(() => {
      setNewTagName('');
      setShowNewTag(false);
    });
  };

  return (
    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
      {pageTags.map((tag) => (
        <span
          key={tag.id}
          className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
          style={{ backgroundColor: tag.color + '20', color: tag.color }}
        >
          {tag.name}
          <button onClick={() => removeTagFromPage(pageId, tag.id)} className="hover:opacity-70 ml-0.5">×</button>
        </span>
      ))}
      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="text-xs text-th-fg-4 hover:text-th-fg-2 px-1.5 py-0.5 rounded hover:bg-th-raised transition-colors"
        >
          + Tag
        </button>
        {showMenu && (
          <div className="absolute top-full left-0 mt-1 z-20 bg-th-raised border border-th-border rounded-xl shadow-xl min-w-[200px] py-2">
            {availableTags.length > 0 && (
              <div className="max-h-32 overflow-y-auto">
                {availableTags.map((tag) => (
                  <button
                    key={tag.id}
                    onClick={() => { addTagToPage(pageId, tag.id); setShowMenu(false); }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-th-fg-2 hover:bg-th-overlay transition-colors"
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tag.color }} />
                    {tag.name}
                  </button>
                ))}
              </div>
            )}
            <div className="border-t border-th-border mt-1 pt-1">
              {showNewTag ? (
                <div className="px-3 py-2 space-y-2">
                  <input
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="Tag name"
                    className="w-full bg-th-overlay text-xs text-th-fg placeholder-th-fg-4 rounded-lg px-2 py-1.5 outline-none"
                    onKeyDown={(e) => { if (e.key === 'Enter') handleCreateTag(); }}
                    autoFocus
                  />
                  <div className="flex gap-1 flex-wrap">
                    {TAG_COLORS.map((color) => (
                      <button
                        key={color}
                        onClick={() => setNewTagColor(color)}
                        className={`w-4 h-4 rounded-full transition-transform ${newTagColor === color ? 'scale-125 ring-2 ring-white/30' : ''}`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setShowNewTag(false)} className="text-[10px] px-2 py-1 text-th-fg-3 hover:text-th-fg">Cancel</button>
                    <button onClick={handleCreateTag} className="text-[10px] px-2 py-1 bg-emerald-600 text-white rounded">Create</button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowNewTag(true)}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-th-fg-3 hover:text-th-fg hover:bg-th-overlay transition-colors"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                  Create new tag
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
