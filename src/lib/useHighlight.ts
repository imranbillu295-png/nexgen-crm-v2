'use client';

import { useEffect, useState } from 'react';

/**
 * Reads `?highlight=<id>` from the URL so search result clicks can pin and highlight a single record.
 */
export function useHighlightId() {
  const [highlightId, setHighlightId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const id = new URLSearchParams(window.location.search).get('highlight');
      setHighlightId(id || null);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const clearHighlight = () => {
    setHighlightId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('highlight');
    window.history.replaceState({}, '', url.toString());
  };

  return { highlightId, clearHighlight };
}

/**
 * Moves the highlighted record to the front so it appears on page 1 immediately.
 */
export function pinHighlightedFirst<T extends { id: string }>(
  items: T[],
  highlightId: string | null
): T[] {
  if (!highlightId) return items;
  const target = items.find((i) => i.id === highlightId);
  if (!target) return items;
  return [target, ...items.filter((i) => i.id !== highlightId)];
}
