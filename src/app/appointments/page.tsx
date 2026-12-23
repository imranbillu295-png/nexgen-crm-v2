'use client';

import { LightningShell } from '@/components/LightningShell';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import { useHighlightId, pinHighlightedFirst } from '@/lib/useHighlight';
import { useEffect, useState } from 'react';
import { Calendar, Plus, ArrowRightLeft, Trash2, Pencil } from 'lucide-react';

interface Appt {
  id: string;
  clientName: string;
  clientPhone: string;
  mode: string;
  scheduledAt: string;
  staffName: string;
  discussionNotes: string | null;
  status: string;
}

const STAFF_LIST = ['ADMIN', 'ALI', 'KOMAL', 'GURGIRAT'];

export default function AppointmentsPage() {
  const [appts, setAppts] = useState<Appt[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'TODAY' | 'TOMORROW' | 'NEXT7' | 'PAST'>('TODAY');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const { highlightId } = useHighlightId();
  const [showNew, setShowNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    clientName: '',
    clientPhone: '',
    mode: 'IN_PERSON',
    staffName: 'KOMAL',
    scheduledAt: new Date().toISOString().slice(0, 16),
  });

  const load = async () => {
    const res = await fetch('/api/appointments');
    if (res.ok) setAppts(await res.json());
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = appts.filter((a) => {
    const d = new Date(a.scheduledAt);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startTomorrow = new Date(startToday.getTime() + 86400000);
    const endTomorrow = new Date(startTomorrow.getTime() + 86400000);
    const end7 = new Date(startToday.getTime() + 7 * 86400000);

    if (filter === 'TODAY') return d >= startToday && d < startTomorrow;
    if (filter === 'TOMORROW') return d >= startTomorrow && d < endTomorrow;
    if (filter === 'NEXT7') return d >= startToday && d <= end7;
    if (filter === 'PAST') return d < startToday;
    return true;
  });

  const saveNotes = async (id: string, discussionNotes: string) => {
    setSavingId(id);
    await fetch(`/api/appointments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discussionNotes }),
    });
    setSavingId(null);
  };

  const convertAppt = async (id: string, target: 'ADMISSION' | 'MIGRATION') => {
    await fetch(`/api/appointments/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target }),
    });
    load();
  };

  const deleteAppt = async (id: string) => {
    if (!confirm('Delete this appointment?')) return;
    await fetch(`/api/appointments/${id}`, { method: 'DELETE' });
    load();
  };

  const openEditAppt = (a: Appt) => {
    setEditingId(a.id);
    const d = new Date(a.scheduledAt);
    const localDt = isNaN(d.getTime())
      ? ''
      : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    setForm({
      clientName: a.clientName,
      clientPhone: a.clientPhone,
      mode: a.mode,
      staffName: a.staffName,
      scheduledAt: localDt,
    });
    setShowNew(true);
  };

  const createAppt = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(editingId ? `/api/appointments/${editingId}` : '/api/appointments', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowNew(false);
      setEditingId(null);
      load();
    }
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#0176D3] uppercase">Calendar &amp; Consultations</div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#0176D3]" /> Appointments Schedule
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setShowNew(true);
            }}
            className="bg-[#0176D3] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Book Appointment
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['TODAY', 'TOMORROW', 'NEXT7', 'PAST', 'ALL'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
                filter === f
                  ? 'bg-[#0176D3] text-white border-[#0176D3]'
                  : 'bg-white text-[#444] border-[#DDDBDA]'
              }`}
            >
              {f === 'NEXT7' ? 'Next 7 Days' : f}
            </button>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {paginate(pinHighlightedFirst(filtered, highlightId), page, pageSize).map((a) => (
            <div
              key={a.id}
              className={`bg-white border rounded-lg p-4 shadow-sm space-y-2.5 ${
                highlightId === a.id
                  ? 'border-[#C59326] ring-2 ring-[#C59326] bg-[#FFFBEB]/60 shadow-lg'
                  : 'border-[#DDDBDA]'
              }`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-bold text-sm text-[#032D60]">{a.clientName}</div>
                  <div className="text-xs text-slate-500">
                    {a.mode} • Staff: <strong>{a.staffName}</strong> • {a.clientPhone}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {new Date(a.scheduledAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-[#0176D3]">
                    {a.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditAppt(a)}
                    title="Edit Appointment"
                    className="text-[#0176D3] hover:bg-sky-50 p-1 rounded"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAppt(a.id)}
                    title="Delete Appointment"
                    className="text-red-600 hover:bg-red-50 p-1 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                  <span>Inline Discussion Notes (auto-saves on blur)</span>
                  {savingId === a.id && <span className="text-[#0176D3]">Saving...</span>}
                </div>
                <textarea
                  defaultValue={a.discussionNotes || ''}
                  onBlur={(e) => saveNotes(a.id, e.target.value)}
                  rows={2}
                  className="w-full border border-[#DDDBDA] rounded p-2 text-xs"
                />
              </div>

              {!a.status.startsWith('CONVERTED') && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => convertAppt(a.id, 'ADMISSION')}
                    className="bg-[#2E844A] text-white px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1"
                  >
                    <ArrowRightLeft className="w-3 h-3" /> Convert to Admission
                  </button>
                  <button
                    type="button"
                    onClick={() => convertAppt(a.id, 'MIGRATION')}
                    className="bg-[#032D60] text-white px-2.5 py-1 rounded text-[11px] font-semibold"
                  >
                    Convert to Migration
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <PaginationBar
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />

        {showNew && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
            <form onSubmit={createAppt} className="bg-white rounded-xl max-w-md w-full p-5 space-y-3">
              <h2 className="font-bold text-base text-[#032D60]">
                {editingId ? 'Edit Appointment' : 'Book Appointment'}
              </h2>
              <input
                required
                placeholder="Client Name"
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                className="w-full border border-[#DDDBDA] rounded p-2 text-xs"
              />
              <input
                required
                placeholder="Phone"
                value={form.clientPhone}
                onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                className="w-full border border-[#DDDBDA] rounded p-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.mode}
                  onChange={(e) => setForm({ ...form, mode: e.target.value })}
                  className="border border-[#DDDBDA] rounded p-2 text-xs"
                >
                  {['IN_PERSON', 'PHONE_CALL', 'GOOGLE_MEET', 'WHATSAPP'].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
                <select
                  value={form.staffName}
                  onChange={(e) => setForm({ ...form, staffName: e.target.value })}
                  className="border border-[#DDDBDA] rounded p-2 text-xs"
                >
                  {STAFF_LIST.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <input
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                className="w-full border border-[#DDDBDA] rounded p-2 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNew(false)} className="px-3 py-1.5 text-xs border rounded">
                  Cancel
                </button>
                <button type="submit" className="px-3 py-1.5 text-xs bg-[#0176D3] text-white rounded font-semibold">
                  {editingId ? 'Save Changes' : 'Book'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
