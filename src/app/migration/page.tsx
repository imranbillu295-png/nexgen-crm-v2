'use client';

import { LightningShell } from '@/components/LightningShell';
import { SalesPath } from '@/components/SalesPath';
import { useEffect, useState } from 'react';
import { Plane } from 'lucide-react';

interface MigrationRow {
  id: string;
  caseNumber: string;
  visaSubclass: string;
  onshoreStatus: string;
  stage: string;
  paymentStatus: string;
  student: { firstName: string; lastName: string; studentCode: string };
  notes: { id: string; author: string; content: string }[];
}

const MIG_STAGES = ['INTAKE', 'DOCS_COLLECTION', 'LODGED', 'RFI', 'GRANTED', 'REFUSED'];

export default function MigrationPage() {
  const [cases, setCases] = useState<MigrationRow[]>([]);
  const [noteInput, setNoteInput] = useState<Record<string, string>>({});

  const load = async () => {
    const res = await fetch('/api/migration');
    if (res.ok) setCases(await res.json());
  };

  useEffect(() => {
    load();
  }, []);

  const updateCase = async (id: string, payload: { stage?: string; note?: string }) => {
    await fetch('/api/migration', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...payload }),
    });
    if (payload.note) setNoteInput((p) => ({ ...p, [id]: '' }));
    load();
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Migration &amp; Visas</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Plane className="w-5 h-5 text-[#0176D3]" /> Migration Cases ({cases.length})
          </h1>
        </div>

        {cases.map((c) => (
          <div key={c.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-[#0176D3] font-bold">{c.caseNumber}</div>
                <div className="text-base font-bold text-[#032D60]">
                  {c.student.firstName} {c.student.lastName} — Subclass {c.visaSubclass}
                </div>
              </div>
              <div className="text-xs font-semibold">
                {c.onshoreStatus} • Payment: {c.paymentStatus}
              </div>
            </div>

            <SalesPath
              stages={MIG_STAGES}
              currentStage={c.stage}
              onSelectStage={(stage) => updateCase(c.id, { stage })}
            />

            <div className="flex gap-2">
              <input
                value={noteInput[c.id] || ''}
                onChange={(e) => setNoteInput((p) => ({ ...p, [c.id]: e.target.value }))}
                placeholder="Add timestamped migration case note..."
                className="flex-1 border border-[#DDDBDA] rounded px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => noteInput[c.id]?.trim() && updateCase(c.id, { note: noteInput[c.id] })}
                className="bg-[#0176D3] text-white px-3 py-1.5 rounded text-xs font-semibold"
              >
                Save Note
              </button>
            </div>

            <div className="space-y-1">
              {c.notes.map((n) => (
                <div key={n.id} className="text-xs bg-[#F8FAFC] p-2 rounded border border-[#F3F3F3]">
                  <strong>{n.author}:</strong> {n.content}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </LightningShell>
  );
}
