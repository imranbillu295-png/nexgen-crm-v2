'use client';

import { LightningShell } from '@/components/LightningShell';
import { NotesStreamEditor } from '@/components/NotesStreamEditor';
import { MonthFilterBar, matchesMonth, getCurrentMonthKey } from '@/components/MonthFilterBar';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import { DuplicateWarningBanner, DupMatch } from '@/components/DuplicateWarningBanner';
import { useEffect, useState } from 'react';
import { Plus, Download, Sparkles, GitBranch, X, Trash2, Pencil } from 'lucide-react';
import Link from 'next/link';
import {
  GENDERS,
  MARITAL_STATUSES_ADMISSION,
  ENQUIRY_CONTACT_METHODS,
  ENQUIRY_CATEGORIES,
  ENQUIRY_SOURCES,
  ENQUIRY_PRIORITIES,
} from '@/lib/crmOptions';

interface Enquiry {
  id: string;
  firstName: string;
  lastName: string;
  dob: string | null;
  gender: string | null;
  maritalStatus: string | null;
  nationality: string | null;
  passportNumber: string | null;
  email: string | null;
  phone: string;
  alternatePhone: string | null;
  address: string | null;
  preferredContactMethod: string | null;
  source: string;
  status: string;
  priority: string;
  interestedIn: string;
  visaSubclass: string | null;
  followUpDate: string | null;
  notes: string | null;
  aiScore: number | null;
  aiPriority: string | null;
  createdAt: string;
  assignedTo: { id: string; name: string } | null;
}

interface Staff {
  id: string;
  name: string;
  role: string;
}

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  dob: '',
  gender: 'Male',
  maritalStatus: 'Single',
  nationality: '',
  passportNumber: '',
  email: '',
  phone: '',
  alternatePhone: '',
  address: '',
  preferredContactMethod: 'Phone Call',
  interestedIn: 'Admission',
  visaSubclass: '',
  source: 'Walk-in',
  priority: 'Medium',
  assignedToId: '',
  followUpDate: '',
  notes: '',
};

export default function EnquiriesPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dupMatches, setDupMatches] = useState<DupMatch[]>([]);
  const [monthFilter, setMonthFilter] = useState(() => getCurrentMonthKey());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = async () => {
    const [eRes, sRes] = await Promise.all([fetch('/api/enquiries'), fetch('/api/staff')]);
    if (eRes.ok) setEnquiries(await eRes.json());
    if (sRes.ok) {
      const sData: Staff[] = await sRes.json();
      setStaff(sData);
      if (sData.length > 0 && !form.assignedToId) {
        setForm((f) => ({ ...f, assignedToId: sData[0].id }));
      }
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setDupMatches([]);
    setForm({ ...EMPTY_FORM, assignedToId: staff[0]?.id || '' });
    setShowModal(true);
  };

  const openEdit = (e: Enquiry) => {
    setEditingId(e.id);
    setDupMatches([]);
    setForm({
      firstName: e.firstName || '',
      lastName: e.lastName || '',
      dob: e.dob || '',
      gender: e.gender || 'Male',
      maritalStatus: e.maritalStatus || 'Single',
      nationality: e.nationality || '',
      passportNumber: e.passportNumber || '',
      email: e.email || '',
      phone: e.phone || '',
      alternatePhone: e.alternatePhone || '',
      address: e.address || '',
      preferredContactMethod: e.preferredContactMethod || 'Phone Call',
      interestedIn: e.interestedIn || 'Admission',
      visaSubclass: e.visaSubclass || '',
      source: e.source || 'Walk-in',
      priority: e.priority || 'Medium',
      assignedToId: e.assignedTo?.id || staff[0]?.id || '',
      followUpDate: e.followUpDate || '',
      notes: e.notes || '',
    });
    setShowModal(true);
  };

  const saveEnquiry = async (forceCreate = false) => {
    const res = await fetch(editingId ? `/api/enquiries/${editingId}` : '/api/enquiries', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, forceCreate }),
    });
    if (res.status === 409) {
      const data = await res.json();
      setDupMatches(data.matches || []);
      return;
    }
    if (res.ok) {
      setShowModal(false);
      setEditingId(null);
      setDupMatches([]);
      setForm({ ...EMPTY_FORM, assignedToId: staff[0]?.id || '' });
      load();
    }
  };

  const createEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveEnquiry(false);
  };

  const convertLead = async (
    id: string,
    target: 'ADMISSION' | 'MIGRATION' | 'ART' | 'JRP' | 'SKILLS_ASSESSMENT'
  ) => {
    const res = await fetch(`/api/enquiries/${id}/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target }),
    });
    if (res.ok) {
      setEnquiries((prev) => prev.filter((item) => item.id !== id));
      load();
    }
  };

  const deleteEnquiry = async (id: string) => {
    if (!confirm('Delete this enquiry?')) return;
    await fetch(`/api/enquiries/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#C59326] uppercase">Leads &amp; Enquiries</div>
            <h1 className="text-xl font-bold">Enquiries Directory ({enquiries.length})</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/enquiries/pipeline"
              className="border border-[#DDDBDA] bg-white hover:bg-[#F3F3F3] px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5 text-[#C59326]" />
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
              onClick={openCreate}
              className="bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              New Student Enquiry
            </button>
          </div>
        </div>

        <MonthFilterBar
          items={enquiries}
          getDate={(e) => e.createdAt}
          selectedMonth={monthFilter}
          onSelectMonth={(m) => {
            setMonthFilter(m);
            setPage(1);
          }}
        />

        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] text-slate-600 uppercase">
              <tr>
                <th className="p-3">Lead Name</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Source / Priority</th>
                <th className="p-3">Category / Visa</th>
                <th className="p-3">Counsellor</th>
                <th className="p-3">Claude AI Score</th>
                <th className="p-3">Status</th>
                <th className="p-3">1-Click Convert</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {paginate(
                enquiries.filter((e) => matchesMonth(e.createdAt, monthFilter)),
                page,
                pageSize
              ).map((e) => (
                <tr key={e.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3 font-bold text-[#0F172A]">
                    {e.firstName} {e.lastName}
                  </td>
                  <td className="p-3 font-medium text-slate-800">{e.phone}</td>
                  <td className="p-3">
                    <div>{e.source}</div>
                    <div className="text-[10px] font-bold text-[#A67919]">{e.priority}</div>
                  </td>
                  <td className="p-3">
                    <span className="font-semibold">{e.interestedIn}</span>
                    {e.visaSubclass && <span className="text-slate-500"> ({e.visaSubclass})</span>}
                  </td>
                  <td className="p-3">{e.assignedTo?.name || '--'}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#A67919] font-bold">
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
                    <select
                      defaultValue=""
                      onChange={(ev) => {
                        const val = ev.target.value as
                          | 'ADMISSION'
                          | 'MIGRATION'
                          | 'ART'
                          | 'JRP'
                          | 'SKILLS_ASSESSMENT'
                          | '';
                        if (val) convertLead(e.id, val);
                      }}
                      className="border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-700 font-medium rounded-md px-2.5 py-1.5 text-[11px] focus:outline-none focus:border-[#C59326] cursor-pointer"
                    >
                      <option value="" disabled className="bg-white text-slate-500">
                        Send to Module...
                      </option>
                      <option value="ADMISSION" className="bg-white text-slate-700">Admission</option>
                      <option value="MIGRATION" className="bg-white text-slate-700">Migration</option>
                      <option value="ART" className="bg-white text-slate-700">ART</option>
                      <option value="JRP" className="bg-white text-slate-700">JRP</option>
                      <option value="SKILLS_ASSESSMENT" className="bg-white text-slate-700">Skills Assessment</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(e)}
                        title="Edit Enquiry"
                        className="text-[#0176D3] hover:bg-sky-50 p-1.5 rounded"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEnquiry(e.id)}
                        title="Delete Enquiry"
                        className="text-red-600 hover:bg-red-50 p-1.5 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={enquiries.filter((e) => matchesMonth(e.createdAt, monthFilter)).length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />

        {/* 19-Field New Student Enquiry Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form
              onSubmit={createEnquiry}
              className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-[#C59326]">
                <h2 className="text-base font-bold">
                  {editingId ? 'Edit Student Enquiry' : 'New Student Enquiry (19 Fields)'}
                </h2>
                <button type="button" onClick={() => setShowModal(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <DuplicateWarningBanner
                matches={dupMatches}
                onForceSave={() => saveEnquiry(true)}
                onDismiss={() => setDupMatches([])}
              />

              <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-semibold block mb-1">First Name *</label>
                  <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Last Name *</label>
                  <input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Date of Birth</label>
                  <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Gender</label>
                  <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                    {GENDERS.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Marital Status</label>
                  <select value={form.maritalStatus} onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                    {MARITAL_STATUSES_ADMISSION.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Nationality</label>
                  <input value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Passport Number</label>
                  <input value={form.passportNumber} onChange={(e) => setForm({ ...form, passportNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Email Address *</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Mobile Number *</label>
                  <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Alternate Phone</label>
                  <input value={form.alternatePhone} onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold block mb-1">Address</label>
                  <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Preferred Contact Method</label>
                  <select value={form.preferredContactMethod} onChange={(e) => setForm({ ...form, preferredContactMethod: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                    {ENQUIRY_CONTACT_METHODS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Category / Interest *</label>
                  <select required value={form.interestedIn} onChange={(e) => setForm({ ...form, interestedIn: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                    {ENQUIRY_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Visa / Course Interest</label>
                  <input value={form.visaSubclass} onChange={(e) => setForm({ ...form, visaSubclass: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Source</label>
                  <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                    {ENQUIRY_SOURCES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Priority</label>
                  <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                    {ENQUIRY_PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Assigned Counsellor *</label>
                  <select required value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Follow-up Date</label>
                  <input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div className="sm:col-span-2 md:col-span-3">
                  <NotesStreamEditor
                    heading="4. Enquiry Notes & Remarks"
                    value={form.notes}
                    onSave={(val) => setForm((f) => ({ ...f, notes: val }))}
                  />
                </div>
              </div>

              <div className="p-4 border-t border-[#DDDBDA] flex justify-end gap-2 bg-[#F8FAFC]">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs border border-[#DDDBDA] rounded-md bg-white">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs bg-[#C59326] hover:bg-[#A67919] text-white font-semibold rounded-md">
                  Save Enquiry &amp; AI Score
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
