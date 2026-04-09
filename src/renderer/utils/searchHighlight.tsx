import React from 'react';
import { tokenizeQuery } from '@shared/searchMatch';

function escapeRegex(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Highlight query tokens in plain text (case-insensitive). */
export function highlightTokens(text: string, query: string): React.ReactNode {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return text;
  const pattern = tokens.map(escapeRegex).join('|');
  if (!pattern) return text;
  const regex = new RegExp(`(${pattern})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, i) => {
    const isMatch = tokens.some((t) => t.toLowerCase() === part.toLowerCase());
    return isMatch ? (
      <mark key={i} className="bg-yellow-300/40 dark:bg-yellow-400/30 text-yellow-800 dark:text-yellow-200 rounded px-0.5">
        {part}
      </mark>
    ) : (
      part
    );
  });
}
