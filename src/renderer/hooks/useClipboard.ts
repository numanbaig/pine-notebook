import { useState, useCallback } from 'react';

export function useClipboard(timeout = 2000) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = useCallback(
    async (text: string, id?: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(id ?? 'default');
        setTimeout(() => setCopiedId(null), timeout);
        return true;
      } catch {
        return false;
      }
    },
    [timeout]
  );

  return { copy, copiedId };
}
