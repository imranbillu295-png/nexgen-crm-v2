'use client';

import { LightningShell } from '@/components/LightningShell';
import { SalesPath } from '@/components/SalesPath';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import { AiDocAutoFill } from '@/components/AiDocAutoFill';
import { SendInvoiceButtons } from '@/components/SendInvoiceButtons';
import { QuickContactActions } from '@/components/QuickContactActions';
import { NotesStreamEditor } from '@/components/NotesStreamEditor';
import { useEffect, useState } from 'react';
import { Scale, Plus, Pencil, Trash2, X } from 'lucide-react';
import { sortCasesWorkingFirst, isCompletedStage } from '@/lib/caseSort';
import { useHighlightId, pinHighlightedFirst } from '@/lib/useHighlight';
import {
  ART_CURRENT_VISAS,
  ART_APPEALED_SUBCLASSES,
  ART_ENGLISH_TYPES,
  ART_HEARING_LOCATIONS,
  ART_CASE_STATUSES,
  ART_OUTCOMES,
  SERVICE_PAYMENT_STATUSES,
  QUALIFICATIONS,
  AU_STATES,
  COUNTRIES,
  STAFF_OPTIONS,
} from '@/lib/crmOptions';

interface ArtRow {
  id: string;
  tribunalRef: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  dob: string | null;
  passportNumber: string | null;
  nationality: string | null;
  currentVisaStatus: string | null;
  visaExpiryDate: string | null;
  assignedStaff: string | null;
  highestQualification: string | null;
  institution: string | null;
  yearCompleted: string | null;
  englishTestType: string | null;
  englishScore: string | null;
  englishTestDate: string | null;
  streetAddress: string | null;
  suburb: string | null;
  state: string | null;
  postcode: string | null;
  country: string | null;
  visaRefused: string;
  familyComposition?: string | null;
  originalAppDate: string | null;
  refusalDate: string | null;
  lodgementDate: string;
  hearingDate: string | null;
  submissionDeadline: string | null;
  hearingLocation: string | null;
  stage: string;
  appealOutcome: string;
  representative: string | null;
  groundsOfAppeal: string | null;
  nextFollowUpDate: string | null;
  totalCharges: number;
  amountPaid: number;
  paymentStatus: string;
  paymentDueDate: string | null;
  notes: string | null;
  student: { firstName: string; lastName: string; phone: string; email: string | null };
}

const EMPTY_ART = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  dob: '',
  passportNumber: '',
  nationality: 'India',
  currentVisaStatus: '500',
  visaExpiryDate: '',
  assignedStaff: 'ADMIN',
  highestQualification: 'Bachelor Degree',
  institution: '',
  yearCompleted: '',
  englishTestType: 'IELTS',
  englishScore: '',
  englishTestDate: '',
  streetAddress: '',
  suburb: '',
  state: 'VIC',
  postcode: '',
  country: 'Australia',
  visaRefused: '500',
  familyComposition: 'Client Only (Single Applicant)',
  tribunalRef: '',
  originalAppDate: '',
  refusalDate: '',
  lodgementDate: new Date().toISOString().slice(0, 10),
  hearingDate: '',
  submissionDeadline: '',
  hearingLocation: 'Melbourne',
  stage: 'Lodged',
  appealOutcome: 'Pending',
  representative: '',
  groundsOfAppeal: '',
  nextFollowUpDate: '',
  totalCharges: '' as string | number,
  amountPaid: '' as string | number,
  paymentStatus: 'Unpaid',
  paymentDueDate: '',
  notes: '',
};

const COMPLETED_STAGES = ['Decision Received', 'Withdrawn', 'Closed'];
const ART_PATH = ['Lodged', 'Acknowledged by ART', 'Awaiting Hearing', 'Hearing Scheduled', 'Hearing Completed', 'Decision Received'];

export default function ArtPage() {
  const [cases, setCases] = useState<ArtRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const { highlightId } = useHighlightId();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_ART);

  const load = async () => {
    const res = await fetch('/api/art');
    if (res.ok) setCases(await res.json());
  };

  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get('month');
    if (m) setMonthFilter(m);
    load();
  }, []);

  const openEdit = (c: ArtRow) => {
    setEditingId(c.id);
    setForm({
      firstName: c.firstName || c.student.firstName || '',
      lastName: c.lastName || c.student.lastName || '',
      phone: c.phone || c.student.phone || '',
      email: c.email || c.student.email || '',
      dob: c.dob || '',
      passportNumber: c.passportNumber || '',
      nationality: c.nationality || 'India',
      currentVisaStatus: c.currentVisaStatus || '500',
      visaExpiryDate: c.visaExpiryDate || '',
      assignedStaff: c.assignedStaff || 'ADMIN',
      highestQualification: c.highestQualification || 'Bachelor Degree',
      institution: c.institution || '',
      yearCompleted: c.yearCompleted || '',
      englishTestType: c.englishTestType || 'IELTS',
      englishScore: c.englishScore || '',
      englishTestDate: c.englishTestDate || '',
      streetAddress: c.streetAddress || '',
      suburb: c.suburb || '',
      state: c.state || 'VIC',
      postcode: c.postcode || '',
      country: c.country || 'Australia',
      visaRefused: c.visaRefused || '500',
      familyComposition: c.familyComposition || 'Client Only (Single Applicant)',
      tribunalRef: c.tribunalRef || '',
      originalAppDate: c.originalAppDate || '',
      refusalDate: c.refusalDate || '',
      lodgementDate: c.lodgementDate || '',
      hearingDate: c.hearingDate || '',
      submissionDeadline: c.submissionDeadline || '',
      hearingLocation: c.hearingLocation || 'Melbourne',
      stage: c.stage || 'Lodged',
      appealOutcome: c.appealOutcome || 'Pending',
      representative: c.representative || '',
      groundsOfAppeal: c.groundsOfAppeal || '',
      nextFollowUpDate: c.nextFollowUpDate || '',
      totalCharges: c.totalCharges ?? 0,
      amountPaid: c.amountPaid ?? 0,
      paymentStatus: c.paymentStatus || 'Unpaid',
      paymentDueDate: c.paymentDueDate || '',
      notes: c.notes || '',
    });
    setShowModal(true);
  };

  const saveArt = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/art', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
    });
    if (res.ok) {
      setShowModal(false);
      setEditingId(null);
      load();
    }
  };

  const inlinePatch = async (id: string, patch: Record<string, unknown>) => {
    await fetch('/api/art', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    load();
  };

  const deleteArt = async (id: string) => {
    if (!confirm('Delete this ART Appeal?')) return;
    await fetch(`/api/art?id=${id}`, { method: 'DELETE' });
    load();
  };

  const activeCount = cases.filter((c) => !COMPLETED_STAGES.includes(c.stage)).length;
  const completedCount = cases.filter((c) => COMPLETED_STAGES.includes(c.stage)).length;
  const months = Array.from(new Set(cases.map((c) => c.lodgementDate.slice(0, 7)))).filter(Boolean);

  const filtered = cases.filter((c) => {
    const isDone = COMPLETED_STAGES.includes(c.stage);
    if (statusFilter === 'ACTIVE' && isDone) return false;
    if (statusFilter === 'COMPLETED' && !isDone) return false;
    if (monthFilter !== 'ALL' && !c.lodgementDate.startsWith(monthFilter)) return false;
    return true;
  });

  const balanceDue = Math.max(0, Number(form.totalCharges || 0) - Number(form.amountPaid || 0));

  return (
    <LightningShell>
      <div className="space-y-2.5">
        <div className="bg-white border border-[#DDDBDA] rounded-lg px-4 py-3 shadow-sm flex flex-wrap justify-between items-center gap-2">
          <div>
            <div className="text-[11px] font-semibold text-[#C59326] uppercase">Administrative Review Tribunal</div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#C59326]" /> ART Appeals ({cases.length})
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(EMPTY_ART);
              setShowModal(true);
            }}
            className="bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> New ART Appeal
          </button>
        </div>

        {/* Compact Stat Cards & Month Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {([
              { key: 'ALL', label: `Total (${cases.length})` },
              { key: 'ACTIVE', label: `Active (${activeCount})` },
              { key: 'COMPLETED', label: `Completed (${completedCount})` },
            ] as const).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setStatusFilter(s.key)}
                className={`px-3 py-1 rounded-md text-xs font-semibold border ${
                  statusFilter === s.key ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white border-[#DDDBDA]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setMonthFilter('ALL')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                monthFilter === 'ALL' ? 'bg-[#C59326] text-white border-[#C59326]' : 'bg-white border-[#DDDBDA]'
              }`}
            >
              All Months
            </button>
            {months.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonthFilter(m)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                  monthFilter === m ? 'bg-[#C59326] text-white border-[#C59326]' : 'bg-white border-[#DDDBDA]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Compact Migration-Style Cards + SalesPath */}
        <div className="space-y-2">
          {paginate(
            pinHighlightedFirst(sortCasesWorkingFirst(filtered, (c) => c.stage, 'ART'), highlightId),
            page,
            pageSize
          ).map((c) => {
            const done = isCompletedStage(c.stage, 'ART');
            const isHighlighted = highlightId === c.id;
            return (
            <div
              key={c.id}
              className={`bg-white border rounded-lg px-3 py-2.5 shadow-sm space-y-2 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
                isHighlighted
                  ? 'border-[#C59326] ring-2 ring-[#C59326] bg-[#FFFBEB]/60 shadow-lg'
                  : done
                  ? 'opacity-70 border-slate-200 bg-slate-50/70'
                  : 'border-[#DDDBDA]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono bg-[#FFFBEB] text-[#A67919] border border-[#D4A843]/40 px-1.5 py-0.5 rounded font-bold">
                    {c.tribunalRef}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    title="Edit ART Appeal"
                    className="text-sm font-bold text-[#0F172A] hover:text-[#0176D3] hover:underline text-left cursor-pointer"
                  >
                    {c.firstName || c.student.firstName} {c.lastName || c.student.lastName}
                  </button>
                  <span className="text-xs text-slate-500">
                    — Subclass {c.visaRefused} ({c.appealOutcome})
                  </span>
                </div>
                <div className="text-[11px] font-semibold flex items-center gap-2.5">
                  <span className="text-slate-600">
                    Hearing: {c.hearingDate || 'TBA'} ({c.hearingLocation || 'Melbourne'})
                    {c.nextFollowUpDate ? ` • Follow-up: ${c.nextFollowUpDate}` : ''}
                  </span>
                  <select
                    value={c.assignedStaff || 'ADMIN'}
                    onChange={(e) => inlinePatch(c.id, { assignedStaff: e.target.value })}
                    className="border border-[#DDDBDA] rounded px-1.5 py-0.5 text-[11px] bg-white"
                  >
                    {STAFF_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <SendInvoiceButtons module="ART" caseId={c.id} />
                  <QuickContactActions phone={c.phone || c.student?.phone} clientName={`${c.firstName || c.student.firstName} ${c.lastName || c.student.lastName}`} />
                  <button type="button" onClick={() => openEdit(c)} title="Edit ART Appeal" className="text-[#0176D3] hover:bg-sky-50 p-1 rounded">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => deleteArt(c.id)} title="Delete ART Appeal" className="text-red-600 hover:bg-red-50 p-1 rounded">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <SalesPath
                compact
                stages={ART_PATH}
                currentStage={c.stage}
                onSelectStage={(stage) => inlinePatch(c.id, { stage })}
              />
            </div>
            );
          })}
        </div>

        <PaginationBar
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />

        {/* Full Editable ART Appeal Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form onSubmit={saveArt} className="bg-white rounded-xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex justify-between items-center border-b-2 border-[#C59326]">
                <h2 className="font-bold text-base">
                  {editingId ? `Edit ART Appeal (${form.tribunalRef})` : 'New ART Appeal (First Name & Appealed Subclass Required)'}
                </h2>
                <button type="button" onClick={() => setShowModal(false)}><X className="w-4 h-4" /></button>
              </div>

              <div className="p-5 overflow-y-auto space-y-6 text-xs">
                <AiDocAutoFill
                  onExtracted={(d) => {
                    setForm((f) => ({
                      ...f,
                      ...(d.firstName ? { firstName: d.firstName } : {}),
                      ...(d.lastName ? { lastName: d.lastName } : {}),
                      ...(d.phone ? { phone: d.phone } : {}),
                      ...(d.email ? { email: d.email } : {}),
                      ...(d.dob ? { dob: d.dob } : {}),
                      ...(d.passportNumber ? { passportNumber: d.passportNumber } : {}),
                      ...(d.nationality ? { nationality: d.nationality } : {}),
                      ...(d.visaExpiry ? { visaExpiryDate: d.visaExpiry } : {}),
                      ...(d.highestQualification ? { highestQualification: d.highestQualification } : {}),
                      ...(d.institution ? { institution: d.institution } : {}),
                      ...(d.graduationYear ? { yearCompleted: d.graduationYear } : {}),
                      ...(d.englishTestType ? { englishTestType: d.englishTestType } : {}),
                      ...(d.overallScore ? { englishScore: d.overallScore } : {}),
                      ...(d.englishTestDate ? { englishTestDate: d.englishTestDate } : {}),
                      ...(d.streetAddress ? { streetAddress: d.streetAddress } : {}),
                      ...(d.suburb ? { suburb: d.suburb } : {}),
                      ...(d.state ? { state: d.state } : {}),
                      ...(d.postcode ? { postcode: d.postcode } : {}),
                    }));
                  }}
                />
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">1. Personal Information, Education &amp; Address</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">First Name *</label><input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Last Name</label><input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Date of Birth</label><input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Passport Number</label><input value={form.passportNumber} onChange={(e) => setForm({ ...form, passportNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Nationality</label><select value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Current Visa Status</label><select value={form.currentVisaStatus} onChange={(e) => setForm({ ...form, currentVisaStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ART_CURRENT_VISAS.map((v) => <option key={v}>{v}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Visa Expiry Date</label><input type="date" value={form.visaExpiryDate} onChange={(e) => setForm({ ...form, visaExpiryDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Assigned Counsellor</label><select value={form.assignedStaff} onChange={(e) => setForm({ ...form, assignedStaff: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{STAFF_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Highest Qualification</label><select value={form.highestQualification} onChange={(e) => setForm({ ...form, highestQualification: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{QUALIFICATIONS.map((q) => <option key={q}>{q}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Institution</label><input value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Year Completed</label><input value={form.yearCompleted} onChange={(e) => setForm({ ...form, yearCompleted: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">English Test Type</label><select value={form.englishTestType} onChange={(e) => setForm({ ...form, englishTestType: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ART_ENGLISH_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">English Score</label><input value={form.englishScore} onChange={(e) => setForm({ ...form, englishScore: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Test Date</label><input type="date" value={form.englishTestDate} onChange={(e) => setForm({ ...form, englishTestDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="md:col-span-2"><label className="font-semibold block mb-1">Residential Address</label><input value={form.streetAddress} onChange={(e) => setForm({ ...form, streetAddress: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Suburb</label><input value={form.suburb} onChange={(e) => setForm({ ...form, suburb: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">State</label><select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{AU_STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Postcode</label><input value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Country</label><select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">2. Tribunal &amp; Appeal Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">Appealed Visa Subclass *</label><select required value={form.visaRefused} onChange={(e) => setForm({ ...form, visaRefused: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ART_APPEALED_SUBCLASSES.map((v) => <option key={v}>{v}</option>)}</select></div>
                    <div>
                      <label className="font-semibold block mb-1">Family Member / Composition</label>
                      <select value={form.familyComposition} onChange={(e) => setForm({ ...form, familyComposition: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                        <option value="Client Only (Single Applicant)">Client Only (Single Applicant)</option>
                        <option value="Client + Spouse / Partner">Client + Spouse / Partner</option>
                        <option value="Client + Family (Spouse & Children)">Client + Family (Spouse &amp; Children)</option>
                        <option value="Other Family Composition">Other Family Composition</option>
                      </select>
                    </div>
                    <div><label className="font-semibold block mb-1">Tribunal Reference Number</label><input value={form.tribunalRef} onChange={(e) => setForm({ ...form, tribunalRef: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Original Application Date</label><input type="date" value={form.originalAppDate} onChange={(e) => setForm({ ...form, originalAppDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Refusal / Cancellation Date</label><input type="date" value={form.refusalDate} onChange={(e) => setForm({ ...form, refusalDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Appeal Lodgement Date</label><input type="date" value={form.lodgementDate} onChange={(e) => setForm({ ...form, lodgementDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Hearing Date</label><input type="date" value={form.hearingDate} onChange={(e) => setForm({ ...form, hearingDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Submission Deadline</label><input type="date" value={form.submissionDeadline} onChange={(e) => setForm({ ...form, submissionDeadline: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Hearing Location / Registry</label><select value={form.hearingLocation} onChange={(e) => setForm({ ...form, hearingLocation: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ART_HEARING_LOCATIONS.map((l) => <option key={l}>{l}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Case Status</label><select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ART_CASE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Appeal Outcome</label><select value={form.appealOutcome} onChange={(e) => setForm({ ...form, appealOutcome: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ART_OUTCOMES.map((o) => <option key={o}>{o}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Representative / Lawyer</label><input value={form.representative} onChange={(e) => setForm({ ...form, representative: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Next Follow-up Date</label><input type="date" value={form.nextFollowUpDate} onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="md:col-span-4"><label className="font-semibold block mb-1">Grounds of Appeal</label><input value={form.groundsOfAppeal} onChange={(e) => setForm({ ...form, groundsOfAppeal: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">3. Service Charges &amp; Payment</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                    <div><label className="font-semibold block mb-1">Total Charges ($)</label><input type="number" placeholder="0.00" value={form.totalCharges} onChange={(e) => setForm({ ...form, totalCharges: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Amount Paid ($)</label><input type="number" placeholder="0.00" value={form.amountPaid} onChange={(e) => setForm({ ...form, amountPaid: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Balance Due</label><div className="p-2 bg-[#FFFBEB] border border-[#D4A843] rounded font-bold text-[#A67919]">${balanceDue.toFixed(2)}</div></div>
                    <div><label className="font-semibold block mb-1">Payment Status</label><select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{SERVICE_PAYMENT_STATUSES.map((p) => <option key={p}>{p}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Payment Due Date</label><input type="date" value={form.paymentDueDate} onChange={(e) => setForm({ ...form, paymentDueDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <NotesStreamEditor
                    heading="4. File Notes & Instructions"
                    value={form.notes}
                    onSave={(val) => setForm((f) => ({ ...f, notes: val }))}
                  />
                </div>
              </div>

              <div className="p-4 border-t border-[#DDDBDA] flex justify-end gap-2 bg-[#F8FAFC]">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs border rounded-md bg-white">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs bg-[#C59326] hover:bg-[#A67919] text-white font-semibold rounded-md">Save ART Appeal</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
