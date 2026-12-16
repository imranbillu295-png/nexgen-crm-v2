'use client';

import { AlertTriangle } from 'lucide-react';

export interface DupMatch {
  module: string;
  id: string;
  name: string;
  phone: string;
  email: string | null;
  detail: string;
}

export function DuplicateWarningBanner({
  matches,
  onForceSave,
  onDismiss,
}: {
  matches: DupMatch[];
  onForceSave: () => void;
  onDismiss: () => void;
}) {
  if (matches.length === 0) return null;

  return (
    <div className="mx-5 mt-3 p-3 bg-amber-50 border border-amber-400 rounded-lg text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Duplicate Record Found in CRM ({matches.length})</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onForceSave}
            className="bg-[#D97706] hover:bg-[#B45309] text-white px-2.5 py-1 rounded font-semibold"
          >
            Save Anyway
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="bg-white border border-amber-300 px-2.5 py-1 rounded font-semibold text-amber-900"
          >
            Dismiss
          </button>
        </div>
      </div>
      <div className="space-y-1 text-[11px] text-amber-900">
        {matches.map((m) => (
          <div key={`${m.module}-${m.id}`} className="bg-white/80 px-2 py-1 rounded border border-amber-200">
            <strong>[{m.module}]</strong> {m.name} • {m.phone} {m.email ? `• ${m.email}` : ''} ({m.detail})
          </div>
        ))}
      </div>
    </div>
  );
}
