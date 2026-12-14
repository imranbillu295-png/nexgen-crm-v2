'use client';

import { SessionProvider } from 'next-auth/react';
import { useEffect } from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  // Global Auto-Uppercase (CAPS) typing across CRM forms (skips email/password/search/file)
  useEffect(() => {
    const handleInput = (e: Event) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
      if (!target) return;
      if (target.dataset.nocaps === 'true') return;
      if (target.tagName === 'INPUT') {
        const type = (target as HTMLInputElement).type;
        if (['email', 'password', 'number', 'date', 'datetime-local', 'file', 'search'].includes(type)) {
          return;
        }
      }
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        const upper = target.value.toUpperCase();
        if (target.value !== upper) {
          target.value = upper;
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
