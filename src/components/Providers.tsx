'use client';

import { SessionProvider } from 'next-auth/react';
import { useEffect } from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  // Global Auto-Formatting: First letter caps + rest small (Title Case) for text, full small for email
  useEffect(() => {
    const handleInput = (e: Event) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
      if (!target) return;
      if (target.dataset.nocaps === 'true') return;

      if (target.tagName === 'INPUT') {
        const type = (target as HTMLInputElement).type;
        if (type === 'email') {
          const start = target.selectionStart;
          const end = target.selectionEnd;
          const lower = target.value.toLowerCase();
          if (target.value !== lower) {
            target.value = lower;
            if (start !== null && end !== null) target.setSelectionRange(start, end);
          }
          return;
        }
        if (['password', 'number', 'date', 'datetime-local', 'file', 'search'].includes(type)) {
          return;
        }
      }

      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        const formatted = target.value
          .toLowerCase()
          .replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());
        if (target.value !== formatted) {
          target.value = formatted;
          if (start !== null && end !== null) {
            target.setSelectionRange(start, end);
          }
        }
      }
    };
    document.addEventListener('input', handleInput, true);
    return () => document.removeEventListener('input', handleInput, true);
  }, []);

  return <SessionProvider>{children}</SessionProvider>;
}
