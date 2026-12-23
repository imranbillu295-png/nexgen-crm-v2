'use client';

import { LightningShell } from '@/components/LightningShell';
import { SalesPath } from '@/components/SalesPath';
import { SendInvoiceButtons } from '@/components/SendInvoiceButtons';
import { NotesStreamEditor } from '@/components/NotesStreamEditor';
import { MonthFilterBar, matchesMonth, getCurrentMonthKey } from '@/components/MonthFilterBar';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import { AiDocAutoFill } from '@/components/AiDocAutoFill';
import { useEffect, useState } from 'react';
import { Award, Plus, Pencil, Trash2, X } from 'lucide-react';
import { sortCasesWorkingFirst, isCompletedStage } from '@/lib/caseSort';
import { useHighlightId, pinHighlightedFirst } from '@/lib/useHighlight';
import {
  SKILLS_AUTHORITIES,
  SKILLS_STAGES,
  SKILLS_OUTCOMES,
  SKILLS_DOC_STATUSES,
  AUTHORITY_PRESETS,
  QUALIFICATIONS,
  EMPLOYMENT_TYPES,
  ENGLISH_TEST_TYPES,
  SERVICE_PAYMENT_STATUSES,
  COUNTRIES,
  STAFF_OPTIONS,
} from '@/lib/crmOptions';

interface SkillsRow {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  dob: string | null;
  passportNumber: string | null;
  nationality: string | null;
  countryOfResidence: string | null;
  address: string | null;
  assignedOfficer: string | null;
  status: string;
  nextFollowUpDate: string | null;
  authority: string;
  occupation: string;
  anzscoCode: string | null;
  pathwayStream: string | null;
  referenceNo: string | null;
  submittedDate: string | null;
  outcomeDate: string | null;
  outcome: string;
  outcomeLetterRef: string | null;
  outcomeExpiry: string | null;
  priorityProcessing: boolean;
  priorityFee: number;
  portalUrl: string | null;
  portalUsername: string | null;
  portalPassword: string | null;
  securityQA: string | null;
  linkedinUrl: string | null;
  qualifications: string | null;
  workExperience: string | null;
  visaSubclass: string | null;
  visaExpiry: string | null;
  englishTestType: string | null;
  englishTestDate: string | null;
  overallScore: string | null;
  listeningScore: string | null;
  readingScore: string | null;
  writingScore: string | null;
  speakingScore: string | null;
  trfNumber: string | null;
  documentChecklist: string | null;
  totalCharges: number;
  authorityFee: number;
  amountPaid: number;
  paymentStatus: string;
  paymentDueDate: string | null;
  invoiceNumber: string | null;
  reminders: string | null;
  followUpLogs: string | null;
  notes: string | null;
  createdAt: string;
  student: { firstName: string; lastName: string; phone: string; email: string | null };
}

const STATUS_CARDS = ['Working', 'Docs Pending', 'Ready to Lodge', 'Lodged', 'Positive Outcome', 'Action Required'];
const SKILLS_PATH = ['Working', 'Docs Pending', 'Ready to Lodge', 'Lodged', 'Positive Outcome'];

function safeParse<T>(json: string | null | undefined, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

export default function SkillsAssessmentPage() {
  const [items, setItems] = useState<SkillsRow[]>([]);
  const [stageFilter, setStageFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState(() => getCurrentMonthKey());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const { highlightId } = useHighlightId();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    dob: '',
    passportNumber: '',
    nationality: 'India',
    countryOfResidence: 'Australia',
    address: '',
    assignedOfficer: 'ADMIN',
    status: 'Working',
    nextFollowUpDate: '',
    authority: 'ACS',
    occupation: 'Software Engineer',
    anzscoCode: '261313',
    pathwayStream: 'Post Australian Study',
    referenceNo: '',
    submittedDate: '',
    outcomeDate: '',
    outcome: 'Pending',
    outcomeLetterRef: '',
    outcomeExpiry: '',
    priorityProcessing: false,
    priorityFee: 0,
    portalUrl: '',
    portalUsername: '',
    portalPassword: '',
    securityQA: '',
    linkedinUrl: '',
    visaSubclass: '485',
    visaExpiry: '',
    englishTestType: 'PTE',
    englishTestDate: '',
    overallScore: '',
    listeningScore: '',
    readingScore: '',
    writingScore: '',
    speakingScore: '',
    trfNumber: '',
    totalCharges: 1200,
    authorityFee: 550,
    amountPaid: 0,
    paymentStatus: 'Unpaid',
    paymentDueDate: '',
    invoiceNumber: '',
    notes: '',
  });

  const [qualifications, setQualifications] = useState([
    { level: 'Bachelor Degree', courseTitle: '', institution: '', country: 'Australia', startDate: '', completionDate: '', gpa: '', cricos: '', notes: '' },
  ]);
  const [workExperience, setWorkExperience] = useState([
    { employer: '', jobTitle: '', country: 'Australia', startDate: '', endDate: '', hoursPerWeek: '38', type: 'Full-time', duties: '', referee: '' },
  ]);
  const [docChecklist, setDocChecklist] = useState(
    AUTHORITY_PRESETS.ACS.checklist.map((name) => ({ name, status: 'Pending', expiry: '', link: '' }))
  );
  const [reminders, setReminders] = useState<{ date: string; text: string }[]>([]);
  const [followUpLogs, setFollowUpLogs] = useState<{ date: string; type: string; summary: string }[]>([]);

  const load = async () => {
    const res = await fetch('/api/skills-assessment');
    if (res.ok) setItems(await res.json());
  };

  useEffect(() => {
    load();
  }, []);

  const selectAuthority = (auth: string) => {
    const preset = AUTHORITY_PRESETS[auth];
    setForm((f) => ({
      ...f,
      authority: auth,
      occupation: preset?.occupations[0]?.title || f.occupation,
      anzscoCode: preset?.occupations[0]?.anzsco || f.anzscoCode,
      pathwayStream: preset?.pathways[0] || '',
    }));
    if (preset) {
      setDocChecklist(preset.checklist.map((name) => ({ name, status: 'Pending', expiry: '', link: '' })));
    }
  };

  const openNew = () => {
    setEditingId(null);
    setForm((prev) => ({
      ...prev,
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      dob: '',
      passportNumber: '',
      nationality: 'India',
      countryOfResidence: 'Australia',
      address: '',
      assignedOfficer: 'ADMIN',
      status: 'Working',
      nextFollowUpDate: '',
      referenceNo: '',
      submittedDate: '',
      outcomeDate: '',
      outcome: 'Pending',
      outcomeLetterRef: '',
      outcomeExpiry: '',
      priorityProcessing: false,
      priorityFee: 0,
      portalUrl: '',
      portalUsername: '',
      portalPassword: '',
      securityQA: '',
      linkedinUrl: '',
      visaSubclass: '485',
      visaExpiry: '',
      englishTestType: 'PTE',
      englishTestDate: '',
      overallScore: '',
      listeningScore: '',
      readingScore: '',
      writingScore: '',
      speakingScore: '',
      trfNumber: '',
      totalCharges: 0,
      authorityFee: 0,
      amountPaid: 0,
      paymentStatus: 'Unpaid',
      paymentDueDate: '',
      invoiceNumber: '',
      notes: '',
    }));
    setQualifications([
      { level: 'Bachelor Degree', courseTitle: '', institution: '', country: 'Australia', startDate: '', completionDate: '', gpa: '', cricos: '', notes: '' },
    ]);
    setWorkExperience([
      { employer: '', jobTitle: '', country: 'Australia', startDate: '', endDate: '', hoursPerWeek: '38', type: 'Full-time', duties: '', referee: '' },
    ]);
    setReminders([]);
    setFollowUpLogs([]);
    selectAuthority('ACS');
    setShowModal(true);
  };

  const openEdit = (row: SkillsRow) => {
    setEditingId(row.id);
    setForm({
      firstName: row.firstName || row.student.firstName || '',
      lastName: row.lastName || row.student.lastName || '',
      phone: row.phone || row.student.phone || '',
      email: row.email || row.student.email || '',
      dob: row.dob || '',
      passportNumber: row.passportNumber || '',
      nationality: row.nationality || 'India',
      countryOfResidence: row.countryOfResidence || 'Australia',
      address: row.address || '',
      assignedOfficer: row.assignedOfficer || 'ADMIN',
      status: row.status || 'Working',
      nextFollowUpDate: row.nextFollowUpDate || '',
      authority: row.authority || 'ACS',
      occupation: row.occupation || '',
      anzscoCode: row.anzscoCode || '',
      pathwayStream: row.pathwayStream || '',
      referenceNo: row.referenceNo || '',
      submittedDate: row.submittedDate || '',
      outcomeDate: row.outcomeDate || '',
      outcome: row.outcome || 'Pending',
      outcomeLetterRef: row.outcomeLetterRef || '',
      outcomeExpiry: row.outcomeExpiry || '',
      priorityProcessing: Boolean(row.priorityProcessing),
      priorityFee: row.priorityFee ?? 0,
      portalUrl: row.portalUrl || '',
      portalUsername: row.portalUsername || '',
      portalPassword: row.portalPassword || '',
      securityQA: row.securityQA || '',
      linkedinUrl: row.linkedinUrl || '',
      visaSubclass: row.visaSubclass || '485',
      visaExpiry: row.visaExpiry || '',
      englishTestType: row.englishTestType || 'PTE',
      englishTestDate: row.englishTestDate || '',
      overallScore: row.overallScore || '',
      listeningScore: row.listeningScore || '',
      readingScore: row.readingScore || '',
      writingScore: row.writingScore || '',
      speakingScore: row.speakingScore || '',
      trfNumber: row.trfNumber || '',
      totalCharges: row.totalCharges ?? 0,
      authorityFee: row.authorityFee ?? 0,
      amountPaid: row.amountPaid ?? 0,
      paymentStatus: row.paymentStatus || 'Unpaid',
      paymentDueDate: row.paymentDueDate || '',
      invoiceNumber: row.invoiceNumber || '',
      notes: row.notes || '',
    });
    setQualifications(
      safeParse(row.qualifications, [
        { level: 'Bachelor Degree', courseTitle: '', institution: '', country: 'Australia', startDate: '', completionDate: '', gpa: '', cricos: '', notes: '' },
      ])
    );
    setWorkExperience(
      safeParse(row.workExperience, [
        { employer: '', jobTitle: '', country: 'Australia', startDate: '', endDate: '', hoursPerWeek: '38', type: 'Full-time', duties: '', referee: '' },
      ])
    );
    setDocChecklist(
      safeParse(
        row.documentChecklist,
        (AUTHORITY_PRESETS[row.authority]?.checklist || AUTHORITY_PRESETS.ACS.checklist).map((name) => ({
          name,
          status: 'Pending',
          expiry: '',
          link: '',
        }))
      )
    );
    setReminders(safeParse(row.reminders, []));
    setFollowUpLogs(safeParse(row.followUpLogs, []));
    setShowModal(true);
  };

  const saveSkills = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/skills-assessment', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(editingId ? { id: editingId } : {}),
        ...form,
        qualifications,
        workExperience,
        documentChecklist: docChecklist,
        reminders,
        followUpLogs,
      }),
    });
    if (res.ok) {
      setShowModal(false);
      setEditingId(null);
      load();
    }
  };

  const changeSkillsStage = async (id: string, status: string) => {
    await fetch('/api/skills-assessment', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    load();
  };

  const deleteSkills = async (id: string) => {
    if (!confirm('Delete this Skills Assessment profile?')) return;
    await fetch(`/api/skills-assessment?id=${id}`, { method: 'DELETE' });
    load();
  };

  const filtered = items.filter(
    (it) => (stageFilter === 'ALL' || it.status === stageFilter) && matchesMonth(it.createdAt, monthFilter)
  );
  const readyDocs = docChecklist.filter((d) => d.status === 'Received' || d.status === 'Verified').length;
  const readinessPct = docChecklist.length > 0 ? Math.round((readyDocs / docChecklist.length) * 100) : 0;
  const balanceDue = Math.max(0, Number(form.totalCharges || 0) + Number(form.authorityFee || 0) - Number(form.amountPaid || 0));
  const preset = AUTHORITY_PRESETS[form.authority];

  return (
    <LightningShell>
      <div className="space-y-2.5">
        <div className="bg-white border border-[#DDDBDA] rounded-lg px-4 py-3 shadow-sm flex flex-wrap justify-between items-center gap-2">
          <div>
            <div className="text-[11px] font-semibold text-[#C59326] uppercase">
              ACS • ACWA • VETASSESS • TRA • Engineers Australia • ANMAC • CPA/CA ANZ • AITSL
            </div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              <Award className="w-4 h-4 text-[#C59326]" /> Skills Assessment ({items.length})
            </h1>
          </div>
          <button type="button" onClick={openNew} className="bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New Assessment
          </button>
        </div>

        {/* Compact Status Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => { setStageFilter('ALL'); setPage(1); }}
            className={`px-3 py-1 rounded-md text-xs font-semibold border ${
              stageFilter === 'ALL' ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white border-[#DDDBDA]'
            }`}
          >
            All ({items.length})
          </button>
          {STATUS_CARDS.map((st) => {
            const count = items.filter((i) => i.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => { setStageFilter(stageFilter === st ? 'ALL' : st); setPage(1); }}
                className={`px-3 py-1 rounded-md text-xs font-semibold border ${
                  stageFilter === st ? 'bg-[#C59326] text-white border-[#C59326]' : 'bg-white border-[#DDDBDA]'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>

        <MonthFilterBar
          items={items}
          getDate={(s) => s.createdAt}
          selectedMonth={monthFilter}
          onSelectMonth={(m) => { setMonthFilter(m); setPage(1); }}
        />

        {/* Compact Migration-Style Cards + SalesPath */}
        <div className="space-y-2">
          {paginate(
            pinHighlightedFirst(sortCasesWorkingFirst(filtered, (s) => s.status, 'SKILLS'), highlightId),
            page,
            pageSize
          ).map((s) => {
            const done = isCompletedStage(s.status, 'SKILLS');
            const isHighlighted = highlightId === s.id;
            return (
            <div
              key={s.id}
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
                    {s.authority}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(s)}
                    title="Edit Assessment"
                    className="text-sm font-bold text-[#0F172A] hover:text-[#0176D3] hover:underline text-left cursor-pointer"
                  >
                    {s.firstName || s.student.firstName} {s.lastName || s.student.lastName}
                  </button>
                  <span className="text-xs text-slate-500">
                    — {s.occupation} {s.anzscoCode ? `(${s.anzscoCode})` : ''}
                  </span>
                </div>
                <div className="text-[11px] font-semibold flex items-center gap-2.5">
                  <span className="text-slate-600">
                    Ref: {s.referenceNo || '--'} • Officer: {s.assignedOfficer || '--'} • Outcome: {s.outcome}
                    {s.nextFollowUpDate ? ` • Follow-up: ${s.nextFollowUpDate}` : ''}
                  </span>
                  <SendInvoiceButtons module="SKILLS" caseId={s.id} />
                  <button type="button" onClick={() => openEdit(s)} title="Edit Assessment" className="text-[#0176D3] hover:bg-sky-50 p-1 rounded">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => deleteSkills(s.id)} title="Delete Assessment" className="text-red-600 hover:bg-red-50 p-1 rounded">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <SalesPath
                compact
                stages={SKILLS_PATH}
                currentStage={s.status}
                onSelectStage={(stage) => changeSkillsStage(s.id, stage)}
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

        {/* Full 10-Section New & Edit Form */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form onSubmit={saveSkills} className="bg-white rounded-xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex justify-between items-center border-b-2 border-[#C59326]">
                <h2 className="font-bold text-base">
                  {editingId ? 'Edit Skills Assessment (Full Profile)' : 'New Skills Assessment'}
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
                      ...(d.streetAddress ? { address: [d.streetAddress, d.suburb, d.state, d.postcode].filter(Boolean).join(', ') } : {}),
                      ...(d.occupation ? { occupation: d.occupation } : {}),
                      ...(d.anzscoCode ? { anzscoCode: d.anzscoCode } : {}),
                      ...(d.currentVisa ? { visaSubclass: d.currentVisa } : {}),
                      ...(d.visaExpiry ? { visaExpiry: d.visaExpiry } : {}),
                      ...(d.englishTestType ? { englishTestType: d.englishTestType } : {}),
                      ...(d.englishTestDate ? { englishTestDate: d.englishTestDate } : {}),
                      ...(d.overallScore ? { overallScore: d.overallScore } : {}),
                      ...(d.listeningScore ? { listeningScore: d.listeningScore } : {}),
                      ...(d.readingScore ? { readingScore: d.readingScore } : {}),
                      ...(d.writingScore ? { writingScore: d.writingScore } : {}),
                      ...(d.speakingScore ? { speakingScore: d.speakingScore } : {}),
                    }));
                  }}
                />
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">1. Personal Information</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">First Name *</label><input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Last Name</label><input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Date of Birth</label><input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Passport Number</label><input value={form.passportNumber} onChange={(e) => setForm({ ...form, passportNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Nationality</label><select value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Country of Residence</label><select value={form.countryOfResidence} onChange={(e) => setForm({ ...form, countryOfResidence: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></div>
                    <div className="md:col-span-2"><label className="font-semibold block mb-1">Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Assigned Case Officer</label><select value={form.assignedOfficer} onChange={(e) => setForm({ ...form, assignedOfficer: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{STAFF_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Assessment Stage</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{SKILLS_STAGES.map((s) => <option key={s}>{s}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Next Follow-up Date</label><input type="date" value={form.nextFollowUpDate} onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">2. Authority &amp; Application</h3>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {SKILLS_AUTHORITIES.map((auth) => (
                      <button key={auth} type="button" onClick={() => selectAuthority(auth)} className={`px-3 py-1.5 rounded-md font-bold border ${form.authority === auth ? 'bg-[#C59326] text-white border-[#C59326]' : 'bg-[#F8FAFC] border-[#DDDBDA]'}`}>
                        {auth}
                      </button>
                    ))}
                  </div>
                  {preset && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      <span className="text-slate-500 font-semibold self-center">Quick Occupations:</span>
                      {preset.occupations.map((occ) => (
                        <button key={occ.anzsco} type="button" onClick={() => setForm({ ...form, occupation: occ.title, anzscoCode: occ.anzsco })} className="px-2 py-1 rounded bg-[#FFFBEB] border border-[#D4A843]/50 text-[#92400E] font-semibold">
                          {occ.title} ({occ.anzsco})
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">Nominated Occupation *</label><input required value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">ANZSCO</label><input value={form.anzscoCode} onChange={(e) => setForm({ ...form, anzscoCode: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Pathway / Stream</label><select value={form.pathwayStream} onChange={(e) => setForm({ ...form, pathwayStream: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2"><option value="">-- Select --</option>{(preset?.pathways || []).map((p) => <option key={p}>{p}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Application Reference</label><input value={form.referenceNo} onChange={(e) => setForm({ ...form, referenceNo: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Date Lodged</label><input type="date" value={form.submittedDate} onChange={(e) => setForm({ ...form, submittedDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Outcome Date</label><input type="date" value={form.outcomeDate} onChange={(e) => setForm({ ...form, outcomeDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Outcome</label><select value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{SKILLS_OUTCOMES.map((o) => <option key={o}>{o}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Outcome Letter Ref</label><input value={form.outcomeLetterRef} onChange={(e) => setForm({ ...form, outcomeLetterRef: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Outcome Expiry</label><input type="date" value={form.outcomeExpiry} onChange={(e) => setForm({ ...form, outcomeExpiry: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="flex items-center gap-2 pt-4"><input type="checkbox" checked={form.priorityProcessing} onChange={(e) => setForm({ ...form, priorityProcessing: e.target.checked })} /><span className="font-semibold">Priority Processing</span></div>
                    <div><label className="font-semibold block mb-1">Priority Fee ($)</label><input type="number" value={form.priorityFee} onChange={(e) => setForm({ ...form, priorityFee: Number(e.target.value) })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">3. Credential Vault</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                    <input data-nocaps="true" placeholder="Authority Portal URL" value={form.portalUrl} onChange={(e) => setForm({ ...form, portalUrl: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input data-nocaps="true" placeholder="Username" value={form.portalUsername} onChange={(e) => setForm({ ...form, portalUsername: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input type="password" placeholder="Password" value={form.portalPassword} onChange={(e) => setForm({ ...form, portalPassword: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input placeholder="Security Question / Answer" value={form.securityQA} onChange={(e) => setForm({ ...form, securityQA: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input data-nocaps="true" placeholder="LinkedIn URL" value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center border-b border-[#D4A843]/40 pb-1 mb-3">
                    <h3 className="font-bold text-sm text-[#A67919]">4. Education Qualifications</h3>
                    <button type="button" onClick={() => setQualifications([...qualifications, { level: 'Bachelor Degree', courseTitle: '', institution: '', country: 'Australia', startDate: '', completionDate: '', gpa: '', cricos: '', notes: '' }])} className="bg-[#0F172A] text-white px-2.5 py-1 rounded font-semibold">+ Add Qualification</button>
                  </div>
                  <div className="space-y-2">
                    {qualifications.map((q, idx) => (
                      <div key={idx} className="p-2.5 bg-[#F8FAFC] border rounded grid grid-cols-2 md:grid-cols-4 gap-2">
                        <select value={q.level} onChange={(e) => { const n = [...qualifications]; n[idx].level = e.target.value; setQualifications(n); }} className="border rounded p-1.5 bg-white">{QUALIFICATIONS.map((lv) => <option key={lv}>{lv}</option>)}</select>
                        <input placeholder="Course Title" value={q.courseTitle} onChange={(e) => { const n = [...qualifications]; n[idx].courseTitle = e.target.value; setQualifications(n); }} className="border rounded p-1.5 bg-white" />
                        <input placeholder="Institution" value={q.institution} onChange={(e) => { const n = [...qualifications]; n[idx].institution = e.target.value; setQualifications(n); }} className="border rounded p-1.5 bg-white" />
                        <div className="flex gap-1">
                          <input placeholder="CRICOS / GPA" value={q.cricos} onChange={(e) => { const n = [...qualifications]; n[idx].cricos = e.target.value; setQualifications(n); }} className="flex-1 border rounded p-1.5 bg-white" />
                          {qualifications.length > 1 && <button type="button" onClick={() => setQualifications(qualifications.filter((_, i) => i !== idx))} className="text-red-600 px-1"><Trash2 className="w-3.5 h-3.5" /></button>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center border-b border-[#D4A843]/40 pb-1 mb-3">
                    <h3 className="font-bold text-sm text-[#A67919]">5. Work Experience</h3>
                    <button type="button" onClick={() => setWorkExperience([...workExperience, { employer: '', jobTitle: '', country: 'Australia', startDate: '', endDate: '', hoursPerWeek: '38', type: 'Full-time', duties: '', referee: '' }])} className="bg-[#0F172A] text-white px-2.5 py-1 rounded font-semibold">+ Add Employment</button>
                  </div>
                  <div className="space-y-2">
                    {workExperience.map((w, idx) => (
                      <div key={idx} className="p-2.5 bg-[#F8FAFC] border rounded grid grid-cols-2 md:grid-cols-4 gap-2">
                        <input placeholder="Employer *" value={w.employer} onChange={(e) => { const n = [...workExperience]; n[idx].employer = e.target.value; setWorkExperience(n); }} className="border rounded p-1.5 bg-white" />
                        <input placeholder="Job Title *" value={w.jobTitle} onChange={(e) => { const n = [...workExperience]; n[idx].jobTitle = e.target.value; setWorkExperience(n); }} className="border rounded p-1.5 bg-white" />
                        <select value={w.type} onChange={(e) => { const n = [...workExperience]; n[idx].type = e.target.value; setWorkExperience(n); }} className="border rounded p-1.5 bg-white">{EMPLOYMENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
                        <div className="flex gap-1">
                          <input placeholder="Referee Name / Contact" value={w.referee} onChange={(e) => { const n = [...workExperience]; n[idx].referee = e.target.value; setWorkExperience(n); }} className="flex-1 border rounded p-1.5 bg-white" />
                          {workExperience.length > 1 && <button type="button" onClick={() => setWorkExperience(workExperience.filter((_, i) => i !== idx))} className="text-red-600 px-1"><Trash2 className="w-3.5 h-3.5" /></button>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">6. Visa &amp; English</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <input placeholder="Visa Subclass" value={form.visaSubclass} onChange={(e) => setForm({ ...form, visaSubclass: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input type="date" title="Visa Expiry" value={form.visaExpiry} onChange={(e) => setForm({ ...form, visaExpiry: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <select value={form.englishTestType} onChange={(e) => setForm({ ...form, englishTestType: e.target.value })} className="border border-[#DDDBDA] rounded p-2">{ENGLISH_TEST_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
                    <input placeholder="TRF Number" value={form.trfNumber} onChange={(e) => setForm({ ...form, trfNumber: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input placeholder="Overall Score" value={form.overallScore} onChange={(e) => setForm({ ...form, overallScore: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input placeholder="L / R / W / S" value={form.listeningScore} onChange={(e) => setForm({ ...form, listeningScore: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">7. Fees &amp; Payment</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">Total Charges ($)</label><input type="number" value={form.totalCharges} onChange={(e) => setForm({ ...form, totalCharges: Number(e.target.value) })} className="w-full border rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Authority / Gov Fee ($)</label><input type="number" value={form.authorityFee} onChange={(e) => setForm({ ...form, authorityFee: Number(e.target.value) })} className="w-full border rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Paid ($)</label><input type="number" value={form.amountPaid} onChange={(e) => setForm({ ...form, amountPaid: Number(e.target.value) })} className="w-full border rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Balance (Auto)</label><div className="p-2 bg-[#FFFBEB] border border-[#D4A843] rounded font-bold text-[#A67919]">${balanceDue.toFixed(2)}</div></div>
                    <div><label className="font-semibold block mb-1">Payment Status</label><select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })} className="w-full border rounded p-2">{SERVICE_PAYMENT_STATUSES.map((p) => <option key={p}>{p}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Due Date</label><input type="date" value={form.paymentDueDate} onChange={(e) => setForm({ ...form, paymentDueDate: e.target.value })} className="w-full border rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Invoice Number</label><input value={form.invoiceNumber} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} className="w-full border rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <NotesStreamEditor
                    heading="8. File Notes"
                    value={form.notes}
                    onSave={(val) => setForm((f) => ({ ...f, notes: val }))}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between items-center border-b border-[#D4A843]/40 pb-1 mb-2">
                      <h3 className="font-bold text-sm text-[#A67919]">9a. Reminders (Syncs to Tasks)</h3>
                      <button type="button" onClick={() => setReminders([...reminders, { date: '', text: '' }])} className="bg-[#0F172A] text-white px-2 py-0.5 rounded">+ Add</button>
                    </div>
                    {reminders.map((r, i) => (
                      <div key={i} className="flex gap-1.5 mb-1.5">
                        <input type="date" value={r.date} onChange={(e) => { const n = [...reminders]; n[i].date = e.target.value; setReminders(n); }} className="border rounded p-1.5" />
                        <input placeholder="Reminder..." value={r.text} onChange={(e) => { const n = [...reminders]; n[i].text = e.target.value; setReminders(n); }} className="flex-1 border rounded p-1.5" />
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="flex justify-between items-center border-b border-[#D4A843]/40 pb-1 mb-2">
                      <h3 className="font-bold text-sm text-[#A67919]">9b. Follow-up Logs</h3>
                      <button type="button" onClick={() => setFollowUpLogs([...followUpLogs, { date: '', type: 'Phone', summary: '' }])} className="bg-[#0F172A] text-white px-2 py-0.5 rounded">+ Add</button>
                    </div>
                    {followUpLogs.map((f, i) => (
                      <div key={i} className="flex gap-1.5 mb-1.5">
                        <input type="date" value={f.date} onChange={(e) => { const n = [...followUpLogs]; n[i].date = e.target.value; setFollowUpLogs(n); }} className="border rounded p-1.5" />
                        <select value={f.type} onChange={(e) => { const n = [...followUpLogs]; n[i].type = e.target.value; setFollowUpLogs(n); }} className="border rounded p-1.5">
                          {['Phone', 'Email', 'WhatsApp', 'Meeting', 'SMS', 'Video'].map((t) => <option key={t}>{t}</option>)}
                        </select>
                        <input placeholder="Summary..." value={f.summary} onChange={(e) => { const n = [...followUpLogs]; n[i].summary = e.target.value; setFollowUpLogs(n); }} className="flex-1 border rounded p-1.5" />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center border-b border-[#D4A843]/40 pb-1 mb-2">
                    <h3 className="font-bold text-sm text-[#A67919]">10. Document Management ({readinessPct}% Ready)</h3>
                    <button type="button" onClick={() => setDocChecklist([...docChecklist, { name: 'Additional Document', status: 'Pending', expiry: '', link: '' }])} className="bg-[#0F172A] text-white px-2.5 py-1 rounded font-semibold">+ Add Document</button>
                  </div>
                  <div className="w-full bg-slate-200 h-2 rounded-full mb-3 overflow-hidden">
                    <div className="bg-[#2E844A] h-2 transition-all" style={{ width: `${readinessPct}%` }} />
                  </div>
                  <div className="space-y-1.5">
                    {docChecklist.map((doc, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-2 bg-[#F8FAFC] border rounded items-center">
                        <input value={doc.name} onChange={(e) => { const n = [...docChecklist]; n[idx].name = e.target.value; setDocChecklist(n); }} className="border rounded p-1.5 bg-white font-semibold" />
                        <select value={doc.status} onChange={(e) => { const n = [...docChecklist]; n[idx].status = e.target.value; setDocChecklist(n); }} className="border rounded p-1.5 bg-white">{SKILLS_DOC_STATUSES.map((st) => <option key={st}>{st}</option>)}</select>
                        <input type="date" value={doc.expiry} onChange={(e) => { const n = [...docChecklist]; n[idx].expiry = e.target.value; setDocChecklist(n); }} className="border rounded p-1.5 bg-white" />
                        <input placeholder="Notes / File Link" value={doc.link} onChange={(e) => { const n = [...docChecklist]; n[idx].link = e.target.value; setDocChecklist(n); }} className="border rounded p-1.5 bg-white" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-[#DDDBDA] flex justify-end gap-2 bg-[#F8FAFC]">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs border rounded-md bg-white">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs bg-[#C59326] hover:bg-[#A67919] text-white font-semibold rounded-md">Save Skills Assessment</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
