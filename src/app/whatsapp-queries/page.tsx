'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { Download, MessageSquare, Plus, Trash2 } from 'lucide-react';

interface WAQuery {
  id: string;
  clientName: string;
  phone: string;
  queryText: string;
  quickNotes: string | null;
  status: string;
  assignedTo: string;
}

export default function WhatsAppQueriesPage() {
  const [items, setItems] = useState<WAQuery[]>([]);
  const [form, setForm] = useState({ clientName: '', phone: '', queryText: '', quickNotes: '' });

  const load = async () => {
    const res = await fetch('/api/whatsapp-queries');
    if (res.ok) setItems(await res.json());
  };

  useEffect(() => {
    load();
  }, []);

  const addQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/whatsapp-queries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setForm({ clientName: '', phone: '', queryText: '', quickNotes: '' });
      load();
    }
  };

  const updateItem = async (id: string, status: string, quickNotes?: string) => {
    await fetch('/api/whatsapp-queries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, quickNotes }),
    });
    load();
  };

  const deleteItem = async (id: string) => {
    if (!confirm('Delete this WhatsApp query?')) return;
    await fetch(`/api/whatsapp-queries?id=${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#2E844A] uppercase">
              Hyderabad Offshore Office (Sabrina) • Isolated Module
            </div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#2E844A]" /> WhatsApp Queries
            </h1>
          </div>
          <a
            href="/api/export?type=whatsapp"
            className="border border-[#DDDBDA] bg-white hover:bg-[#F3F3F3] px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Excel
          </a>
        </div>

        <form onSubmit={addQuery} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm grid md:grid-cols-5 gap-2">
          <input
            required
            placeholder="Client Name"
            value={form.clientName}
            onChange={(e) => setForm({ ...form, clientName: e.target.value })}
            className="border border-[#DDDBDA] rounded p-2 text-xs"
          />
          <input
            required
            placeholder="WhatsApp Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="border border-[#DDDBDA] rounded p-2 text-xs"
          />
          <input
            required
            placeholder="Query Details"
            value={form.queryText}
            onChange={(e) => setForm({ ...form, queryText: e.target.value })}
            className="border border-[#DDDBDA] rounded p-2 text-xs md:col-span-2"
          />
          <button
            type="submit"
            className="bg-[#2E844A] hover:bg-[#236B3B] text-white rounded text-xs font-semibold flex items-center justify-center gap-1 py-2"
          >
            <Plus className="w-3.5 h-3.5" /> Log Query
          </button>
        </form>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
          {items.map((item) => (
            <div key={item.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm text-[#032D60]">{item.clientName}</div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={item.status}
                    onChange={(e) => updateItem(item.id, e.target.value)}
                    className="text-[11px] font-bold border border-[#DDDBDA] rounded px-2 py-1 bg-[#F8FAFC]"
                  >
                    {['NEW', 'IN_PROGRESS', 'FOLLOW_UP', 'RESOLVED'].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteItem(item.id)}
                    title="Delete Query"
                    className="text-red-600 hover:bg-red-50 p-1 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-xs text-slate-500">{item.phone}</div>
              <div className="text-xs bg-[#F8FAFC] p-2 rounded border border-[#F3F3F3]">{item.queryText}</div>
              <input
                defaultValue={item.quickNotes || ''}
                placeholder="Quick notes (press Enter to save)..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    updateItem(item.id, item.status, (e.target as HTMLInputElement).value);
                  }
                }}
                className="w-full text-xs border border-[#DDDBDA] rounded px-2 py-1.5"
              />
            </div>
          ))}
        </div>
      </div>
    </LightningShell>
  );
}
