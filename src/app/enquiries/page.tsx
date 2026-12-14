'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { Plus, Download, Sparkles, ArrowRightLeft, GitBranch } from 'lucide-react';
import Link from 'next/link';

interface Enquiry {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  source: string;
  status: string;
  interestedIn: string;
  visaSubclass: string | null;
  notes: string | null;
  aiScore: number | null;
  aiPriority: string | null;
  aiFollowUpDraft: string | null;
}

export default function EnquiriesPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    source: 'Website',
    interestedIn: 'ADMISSION',
    visaSubclass: '500',
    notes: '',
  });

  const load = async () => {
    const res = await fetch('/api/enquiries');
    if (res.ok) setEnquiries(await res.json());
  };

  useEffect(() => {
    load();
  }, []);

  const createEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowModal(false);
      setForm({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        source: 'Website',
        interestedIn: 'ADMISSION',
        visaSubclass: '500',
        notes: '',
      });
      load();
    }
  };

  const convertLead = async (id: string, target: 'ADMISSION' | 'MIGRATION') => {
    const res = await fetch(`/api/enquiries/${id}/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target }),
    });
    if (res.ok) {
      load();
    }
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#0176D3] uppercase">Leads &amp; Enquiries</div>
            <h1 className="text-xl font-bold">Enquiries Directory ({enquiries.length})</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/enquiries/pipeline"
              className="border border-[#DDDBDA] bg-white hover:bg-[#F3F3F3] px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5 text-[#0176D3]" />
              Kanban Pipeline
            </Link>
            <a
              href="/api/export?type=enquiries"
              className="border border-[#DDDBDA] bg-white hover:bg-[#F3F3F3] px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </a>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="bg-[#0176D3] hover:bg-[#0161AF] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              New Enquiry
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] text-slate-600 uppercase">
              <tr>
                <th className="p-3">Lead Name</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Source</th>
                <th className="p-3">Interest / Visa</th>
                <th className="p-3">Claude AI Score</th>
                <th className="p-3">Status</th>
                <th className="p-3">1-Click Convert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {enquiries.map((e) => (
                <tr key={e.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3 font-bold text-[#032D60]">
                    {e.firstName} {e.lastName}
                  </td>
                  <td className="p-3">
                    <div>{e.phone}</div>
                    <div className="text-slate-400">{e.email}</div>
                  </td>
                  <td className="p-3">{e.source}</td>
                  <td className="p-3">
                    <span className="font-semibold">{e.interestedIn}</span>
                    {e.visaSubclass && <span className="text-slate-500"> ({e.visaSubclass})</span>}
                  </td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-[#0176D3] font-bold">
                      <Sparkles className="w-3 h-3" />
                      {e.aiScore ?? '--'}/100 ({e.aiPriority ?? 'Medium'})
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-[11px]">
                      {e.status}
                    </span>
                  </td>
                  <td className="p-3">
                    {!e.status.startsWith('CONVERTED') ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => convertLead(e.id, 'ADMISSION')}
                          className="bg-[#2E844A] text-white px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1"
                        >
                          <ArrowRightLeft className="w-3 h-3" /> Admission
                        </button>
                        <button
                          type="button"
                          onClick={() => convertLead(e.id, 'MIGRATION')}
                          className="bg-[#032D60] text-white px-2 py-1 rounded text-[11px] font-semibold"
                        >
                          Migration
                        </button>
                      </div>
                    ) : (
                      <span className="text-[#2E844A] font-semibold">Converted</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
            <form
              onSubmit={createEnquiry}
              className="bg-white rounded-xl max-w-lg w-full p-6 space-y-3 shadow-2xl"
            >
              <h2 className="text-lg font-bold text-[#032D60]">New Enquiry (Auto-CAPS + AI Score)</h2>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="First Name"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  className="border border-[#DDDBDA] rounded p-2 text-xs"
                />
                <input
                  required
                  placeholder="Last Name"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  className="border border-[#DDDBDA] rounded p-2 text-xs"
                />
                <input
                  required
                  placeholder="Phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="border border-[#DDDBDA] rounded p-2 text-xs"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="border border-[#DDDBDA] rounded p-2 text-xs"
                />
                <select
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  className="border border-[#DDDBDA] rounded p-2 text-xs"
                >
                  {['Website', 'Walk-in', 'Referral', 'Instagram', 'TikTok', 'Facebook', 'WhatsApp'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <select
                  value={form.interestedIn}
                  onChange={(e) => setForm({ ...form, interestedIn: e.target.value })}
                  className="border border-[#DDDBDA] rounded p-2 text-xs"
                >
                  {['ADMISSION', 'MIGRATION', 'JRP', 'SKILLS_ASSESSMENT', 'ART'].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </div>
              <input
                placeholder="Visa Subclass (e.g. 500, 485, 190)"
                value={form.visaSubclass}
                onChange={(e) => setForm({ ...form, visaSubclass: e.target.value })}
                className="w-full border border-[#DDDBDA] rounded p-2 text-xs"
              />
              <textarea
                placeholder="Counselling / Enquiry Notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-[#DDDBDA] rounded p-2 text-xs"
                rows={3}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs border border-[#DDDBDA] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs bg-[#0176D3] text-white font-semibold rounded-md"
                >
                  Save &amp; AI Score
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
