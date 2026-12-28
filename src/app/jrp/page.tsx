'use client';

import { LightningShell } from '@/components/LightningShell';
import { SendInvoiceButtons } from '@/components/SendInvoiceButtons';
import { QuickContactActions } from '@/components/QuickContactActions';
import { NotesStreamEditor } from '@/components/NotesStreamEditor';
import { MonthFilterBar, matchesMonth } from '@/components/MonthFilterBar';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import { AiDocAutoFill } from '@/components/AiDocAutoFill';
import { useEffect, useState } from 'react';
import { Briefcase, Plus, Pencil, Trash2, X } from 'lucide-react';
import { sortCasesWorkingFirst, isCompletedStage } from '@/lib/caseSort';
import { useHighlightId, pinHighlightedFirst } from '@/lib/useHighlight';
import {
  JRP_OCCUPATIONS,
  JRP_STAGE_STATUSES,
  SERVICE_PAYMENT_STATUSES,
  QUALIFICATIONS,
  ART_ENGLISH_TYPES,
  AU_STATES,
  COUNTRIES,
  STAFF_OPTIONS,
} from '@/lib/crmOptions';

interface JrpRow {
  id: string;
  traRef: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  dob: string | null;
  passportNumber: string | null;
  nationality: string | null;
  assignedStaff: string | null;
  candidateStatus: string;
  branchName: string;
  nextFollowUpDate: string | null;
  highestQualification?: string | null;
  englishTestType?: string | null;
  state?: string | null;
  traUsername: string | null;
  traPassword: string | null;
  currentVisa: string;
  visaExpiry: string | null;
  occupation: string;
  employer: string | null;
  employerAbn: string | null;
  employerAddress: string | null;
  jobStartDate: string | null;
  hoursPerWeek: string | null;
  supervisorInfo: string | null;
  currentStep: string;
  psaDate: string | null;
  psaStatus: string;
  evrDate: string | null;
  jreStatus: string;
  jrwaDate: string | null;
  jrwaStatus: string;
  fsaDate: string | null;
  jrfaStatus: string;
  jrwaAssessmentDate: string | null;
  assessorName: string | null;
  workplaceVisitNotes: string | null;
  totalCharges: number;
  amountPaid: number;
  paymentStatus: string;
  paymentDueDate: string | null;
  notes: string | null;
  createdAt: string;
  student: { firstName: string; lastName: string; studentCode: string; phone?: string };
}

const JRP_STEPS = [
  {
    key: 'PSA',
    num: 1,
    label: 'Step 1: PSA',
    subtitle: 'Skills check',
    dateField: 'psaDate' as const,
    statusField: 'psaStatus' as const,
    defaultStatus: 'Pending',
  },
  {
    key: 'EVR',
    num: 2,
    label: 'Step 2: EVR',
    subtitle: 'Employment verification',
    dateField: 'evrDate' as const,
    statusField: 'jreStatus' as const,
    defaultStatus: 'Not Submitted',
  },
  {
    key: 'JRWA',
    num: 3,
    label: 'Step 3: JRWA',
    subtitle: 'Workplace assessment',
    dateField: 'jrwaDate' as const,
    statusField: 'jrwaStatus' as const,
    defaultStatus: 'Not Submitted',
  },
  {
    key: 'FSA',
    num: 4,
    label: 'Step 4: FSA',
    subtitle: 'Final assessment',
    dateField: 'fsaDate' as const,
    statusField: 'jrfaStatus' as const,
    defaultStatus: 'Not Submitted',
  },
] as const;

function normalizeJrpStep(step?: string | null): string {
  if (step === 'JRE') return 'EVR';
  if (step === 'JRFA') return 'FSA';
  return step || 'PSA';
}

function isJrpCaseCompleted(c: JrpRow): boolean {
  if (c.currentStep === 'COMPLETED' || c.candidateStatus === 'Completed') return true;
  if (isCompletedStage(c.currentStep || 'PSA', 'JRP')) return true;
  return JRP_STEPS.every((s) => (c[s.statusField] || s.defaultStatus) === 'Approved');
}

function sortJrpPendingFirst(list: JrpRow[]): JrpRow[] {
  const working = sortCasesWorkingFirst(
    list.filter((c) => !isJrpCaseCompleted(c)),
    (c) => c.currentStep || 'PSA',
    'JRP'
  );
  const completed = list.filter((c) => isJrpCaseCompleted(c));
  return [...working, ...completed];
}

const EMPTY_JRP = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  dob: '',
  passportNumber: '',
  nationality: 'India',
  assignedStaff: 'ADMIN',
  candidateStatus: 'Active',
  branchName: 'Melbourne',
  nextFollowUpDate: '',
  highestQualification: 'Certificate III / IV',
  institution: '',
  yearCompleted: '',
  englishTestType: 'IELTS',
  englishScore: '',
  englishTestDate: '',
  traUsername: '',
  traPassword: '',
  streetAddress: '',
  suburb: '',
  state: 'VIC',
  postcode: '',
  country: 'Australia',
  currentVisa: '485',
  visaExpiry: '',
  occupation: JRP_OCCUPATIONS[0],
  employer: '',
  employerAbn: '',
  employerAddress: '',
  jobStartDate: '',
  hoursPerWeek: '38',
  supervisorInfo: '',
  psaDate: '',
  psaStatus: 'Pending',
  evrDate: '',
  jreStatus: 'Not Submitted',
  jrwaDate: '',
  jrwaStatus: 'Not Submitted',
  fsaDate: '',
  jrfaStatus: 'Not Submitted',
  jrwaAssessmentDate: '',
  assessorName: '',
  workplaceVisitNotes: '',
  totalCharges: '' as string | number,
  amountPaid: '' as string | number,
  paymentStatus: 'Unpaid',
  paymentDueDate: '',
  notes: '',
};

export default function JrpPage() {
  const [cases, setCases] = useState<JrpRow[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const { highlightId, clearHighlight } = useHighlightId();
  const [scannedDocs, setScannedDocs] = useState<Array<{ fileName: string; fileUrl: string; fileSize: number; category: string }>>([]);
  const [form, setForm] = useState(EMPTY_JRP);

  const load = async () => {
    const res = await fetch('/api/jrp');
    if (res.ok) {
      const data: JrpRow[] = await res.json();
      setCases(sortJrpPendingFirst(data));
    }
  };

  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get('month');
    if (m) setMonthFilter(m);
    load();
  }, []);

  const inlinePatch = async (id: string, patch: Record<string, unknown>) => {
    setCases((prev) => {
      const updatedList = prev.map((item) => (item.id === id ? { ...item, ...patch } : item));
      const target = updatedList.find((item) => item.id === id);
      const wasCompleted = prev.find((item) => item.id === id);
      if (target && wasCompleted && isJrpCaseCompleted(target) !== isJrpCaseCompleted(wasCompleted)) {
        return sortJrpPendingFirst(updatedList);
      }
      return updatedList;
    });
    const res = await fetch('/api/jrp', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      const updated: JrpRow = await res.json();
      setCases((prev) => {
        const next = prev.map((item) => (item.id === id ? updated : item));
        const prevItem = prev.find((item) => item.id === id);
        if (prevItem && isJrpCaseCompleted(updated) !== isJrpCaseCompleted(prevItem)) {
          return sortJrpPendingFirst(next);
        }
        return next;
      });
    } else {
      load();
    }
  };

  const openEdit = (c: JrpRow) => {
    setEditingId(c.id);
    setForm({
      ...EMPTY_JRP,
      firstName: c.firstName || c.student.firstName || '',
      lastName: c.lastName || c.student.lastName || '',
      phone: c.phone || '',
      email: c.email || '',
      dob: c.dob || '',
      passportNumber: c.passportNumber || '',
      nationality: c.nationality || 'India',
      assignedStaff: c.assignedStaff || 'ADMIN',
      candidateStatus: c.candidateStatus || 'Active',
      branchName: c.branchName || 'Melbourne',
      nextFollowUpDate: c.nextFollowUpDate || '',
      highestQualification: c.highestQualification || QUALIFICATIONS[0],
      englishTestType: c.englishTestType || ART_ENGLISH_TYPES[0],
      state: c.state || AU_STATES[0],
      traUsername: c.traUsername || '',
      traPassword: c.traPassword || '',
      currentVisa: c.currentVisa || '485',
      visaExpiry: c.visaExpiry || '',
      occupation: c.occupation || JRP_OCCUPATIONS[0],
      employer: c.employer || '',
      employerAbn: c.employerAbn || '',
      employerAddress: c.employerAddress || '',
      jobStartDate: c.jobStartDate || '',
      hoursPerWeek: c.hoursPerWeek || '38',
      supervisorInfo: c.supervisorInfo || '',
      psaDate: c.psaDate || '',
      psaStatus: c.psaStatus || 'Pending',
      evrDate: c.evrDate || '',
      jreStatus: c.jreStatus || 'Not Submitted',
      jrwaDate: c.jrwaDate || '',
      jrwaStatus: c.jrwaStatus || 'Not Submitted',
      fsaDate: c.fsaDate || '',
      jrfaStatus: c.jrfaStatus || 'Not Submitted',
      jrwaAssessmentDate: c.jrwaAssessmentDate || '',
      assessorName: c.assessorName || '',
      workplaceVisitNotes: c.workplaceVisitNotes || '',
      totalCharges: c.totalCharges != null ? String(c.totalCharges) : '',
      amountPaid: c.amountPaid != null ? String(c.amountPaid) : '',
      paymentStatus: c.paymentStatus || 'Unpaid',
      paymentDueDate: c.paymentDueDate || '',
      notes: c.notes || '',
    });
    setShowModal(true);
  };

  const saveJrp = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/jrp', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingId ? { id: editingId, ...form } : { ...form, scannedDocs }),
    });
    if (res.ok) {
      setShowModal(false);
      setEditingId(null);
      setScannedDocs([]);
      load();
    }
  };

  const deleteJrp = async (id: string) => {
    if (!confirm('Delete this JRP student?')) return;
    await fetch(`/api/jrp?id=${id}`, { method: 'DELETE' });
    load();
  };

  const balanceDue = Math.max(0, Number(form.totalCharges || 0) - Number(form.amountPaid || 0));

  return (
    <LightningShell>
      <div className="space-y-2.5">
        <div className="bg-white border border-[#DDDBDA] rounded-lg px-4 py-3 shadow-sm flex flex-wrap justify-between items-center gap-2">
          <div>
            <div className="text-[11px] font-semibold text-[#DC2626] uppercase">TRA Job Ready Program</div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#DC2626]" /> JRP Students ({cases.length})
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(EMPTY_JRP);
              setShowModal(true);
            }}
            className="bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] border border-[#FCA5A5] px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> New JRP Student
          </button>
        </div>

        <MonthFilterBar
          items={cases}
          getDate={(c) => c.createdAt}
          selectedMonth={monthFilter}
          allFirst
          onSelectMonth={(m) => {
            setMonthFilter(m);
            setPage(1);
          }}
        />

        {/* Compact Migration-Style Cards + 4-Step Milestones */}
        {highlightId && (
          <div className="bg-[#FFFBEB] border border-[#C59326] rounded-lg px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-[#92400E]">Showing highlighted search match at top</span>
            <button type="button" onClick={clearHighlight} className="text-[#0F172A] font-bold underline">
              Clear highlight
            </button>
          </div>
        )}
        <div className="space-y-2">
          {paginate(
            pinHighlightedFirst(
              cases.filter((c) => matchesMonth(c.createdAt, monthFilter)),
              highlightId
            ),
            page,
            pageSize
          ).map((c) => {
            const done = isJrpCaseCompleted(c);
            const isHighlighted = highlightId === c.id;
            return (
            <div
              key={c.id}
              className={`bg-white border rounded-lg px-3 py-2 shadow-sm space-y-2 transition-all duration-200 hover:shadow-md ${
                isHighlighted
                  ? 'border-[#C59326] ring-2 ring-[#C59326] bg-[#FFFBEB]/60 shadow-lg'
                  : done
                  ? 'opacity-70 border-slate-200 bg-slate-50/70'
                  : 'border-[#DDDBDA]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono bg-amber-50 text-amber-800 border border-amber-300 px-1.5 py-0.5 rounded font-bold">
                    {c.traRef}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    title="Edit JRP Student"
                    className="text-sm font-bold text-[#0F172A] hover:text-[#B91C1C] hover:underline text-left cursor-pointer"
                  >
                    {c.firstName || c.student.firstName} {c.lastName || c.student.lastName}
                  </button>
                  <span className="text-xs text-slate-500">
                    — {c.occupation} ({c.candidateStatus})
                  </span>
                </div>
                <div className="text-[11px] font-semibold flex items-center gap-2.5">
                  <span className="text-slate-600">
                    Employer: {c.employer || '--'}
                    {c.nextFollowUpDate ? ` • Follow-up: ${c.nextFollowUpDate}` : ''}
                  </span>
                  <select
                    value={c.assignedStaff || 'ADMIN'}
                    onChange={(e) => inlinePatch(c.id, { assignedStaff: e.target.value })}
                    className="border border-[#DDDBDA] rounded px-1.5 py-0.5 text-[11px] bg-white"
                  >
                    {STAFF_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <SendInvoiceButtons module="JRP" caseId={c.id} />
                  <QuickContactActions phone={c.phone || c.student?.phone} clientName={`${c.firstName || c.student.firstName} ${c.lastName || c.student.lastName}`} />
                  <button type="button" onClick={() => openEdit(c)} title="Edit JRP Student" className="text-[#0176D3] hover:bg-sky-50 p-1 rounded">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => deleteJrp(c.id)} title="Delete JRP Student" className="text-red-600 hover:bg-red-50 p-1 rounded">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {(() => {
                const activeStep = normalizeJrpStep(c.currentStep);
                const selectStepBox = (clickedIdx: number) => {
                  const clickedStep = JRP_STEPS[clickedIdx];
                  const patch: Record<string, unknown> = { currentStep: clickedStep.key };
                  JRP_STEPS.forEach((s, idx) => {
                    const currentVal = (c[s.statusField] as string) || s.defaultStatus;
                    if (idx < clickedIdx) {
                      patch[s.statusField] = 'Approved';
                    } else if (idx === clickedIdx) {
                      patch[s.statusField] =
                        currentVal === 'Approved' || currentVal === 'Not Submitted'
                          ? 'Pending'
                          : currentVal;
                    } else if (currentVal === 'Approved') {
                      patch[s.statusField] = 'Not Submitted';
                    }
                  });
                  inlinePatch(c.id, patch);
                };

                return (
                  <div>
                    <div className="font-bold text-xs text-[#0F172A] border-b border-[#DDDBDA] pb-1 mb-1.5">
                      TRA JRP Pathway &amp; Milestones
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                      {JRP_STEPS.map((step, idx) => {
                        const stepDate = (c[step.dateField] as string | null) || '';
                        const stepStatus = (c[step.statusField] as string) || step.defaultStatus;
                        const isApproved = stepStatus === 'Approved';
                        const isCurrent = activeStep === step.key;

                        return (
                          <div
                            key={`${c.id}-${step.key}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => selectStepBox(idx)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                selectStepBox(idx);
                              }
                            }}
                            className={`px-2.5 py-2 border rounded-md space-y-1.5 cursor-pointer transition-colors ${
                              isApproved
                                ? 'bg-emerald-50/70 border-emerald-300'
                                : isCurrent
                                ? 'bg-[#FEF2F2]/80 border-[#DC2626] ring-1 ring-[#FCA5A5]/60'
                                : 'bg-[#F8FAFC] border-[#DDDBDA] hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-bold text-[11px] text-[#0F172A] truncate">
                                {step.label}
                              </span>
                              <span
                                className={`text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                                  isApproved
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : isCurrent
                                    ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                    : 'bg-slate-200/70 text-slate-600'
                                }`}
                              >
                                {isApproved ? 'Approved' : isCurrent ? 'Current' : 'Upcoming'}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="date"
                                value={stepDate}
                                onChange={(e) =>
                                  inlinePatch(c.id, { [step.dateField]: e.target.value })
                                }
                                className="w-full border border-[#DDDBDA] rounded px-1.5 py-1 bg-white text-[11px]"
                              />
                              <select
                                value={stepStatus}
                                onChange={(e) => {
                                  const nextStatus = e.target.value;
                                  const today = new Date().toISOString().slice(0, 10);
                                  inlinePatch(c.id, {
                                    [step.statusField]: nextStatus,
                                    ...(nextStatus === 'Approved' && !stepDate
                                      ? { [step.dateField]: today }
                                      : {}),
                                  });
                                }}
                                className="w-full border border-[#DDDBDA] rounded px-1.5 py-1 bg-white text-[11px]"
                              >
                                {JRP_STAGE_STATUSES.map((s) => (
                                  <option key={s}>{s}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
            );
          })}
        </div>

        <PaginationBar
          total={cases.filter((c) => matchesMonth(c.createdAt, monthFilter)).length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />

        {/* Full 5-Section JRP Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form onSubmit={saveJrp} className="bg-white rounded-xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex justify-between items-center border-b-2 border-[#FCA5A5]">
                <h2 className="font-bold text-base">
                  {editingId ? 'Edit JRP Student' : 'New JRP Student (First Name Required)'}
                </h2>
                <button type="button" onClick={() => setShowModal(false)}><X className="w-4 h-4" /></button>
              </div>

              <div className="p-5 overflow-y-auto space-y-6 text-xs">
                <AiDocAutoFill
                  onExtracted={(d, docs) => {
                    if (docs && docs.length > 0) setScannedDocs((prev) => [...prev, ...docs]);
                    setForm((f) => ({
                      ...f,
                      ...(d.firstName ? { firstName: d.firstName } : {}),
                      ...(d.lastName ? { lastName: d.lastName } : {}),
                      ...(d.phone ? { phone: d.phone } : {}),
                      ...(d.email ? { email: d.email } : {}),
                      ...(d.dob ? { dob: d.dob } : {}),
                      ...(d.passportNumber ? { passportNumber: d.passportNumber } : {}),
                      ...(d.nationality ? { nationality: d.nationality } : {}),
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
                      ...(d.visaExpiry ? { visaExpiry: d.visaExpiry } : {}),
                      ...(d.employer ? { employer: d.employer } : {}),
                    }));
                  }}
                />
                <div>
                  <h3 className="font-bold text-sm text-[#B91C1C] border-b border-[#FCA5A5]/60 pb-1 mb-3">1. Personal Information, TRA Portal &amp; Address</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">First Name *</label><input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Last Name</label><input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Date of Birth</label><input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Passport Number</label><input value={form.passportNumber} onChange={(e) => setForm({ ...form, passportNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Nationality</label><select value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Assigned Counsellor</label><select value={form.assignedStaff} onChange={(e) => setForm({ ...form, assignedStaff: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{STAFF_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Candidate Status</label><select value={form.candidateStatus} onChange={(e) => setForm({ ...form, candidateStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2"><option>Active</option><option>Completed</option><option>On Hold</option></select></div>
                    <div><label className="font-semibold block mb-1">Branch</label><select value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2"><option>Melbourne</option><option>Hyderabad</option></select></div>
                    <div><label className="font-semibold block mb-1">Highest Qualification</label><select value={form.highestQualification} onChange={(e) => setForm({ ...form, highestQualification: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{QUALIFICATIONS.map((q) => <option key={q}>{q}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">English Test Type</label><select value={form.englishTestType} onChange={(e) => setForm({ ...form, englishTestType: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ART_ENGLISH_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">TRA Portal Username</label><input name="jrp-tra-username" autoComplete="off" data-nocaps="true" placeholder="TRA Portal Login ID" value={form.traUsername} onChange={(e) => setForm({ ...form, traUsername: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">TRA Portal Password</label><input name="jrp-tra-password" type="password" autoComplete="new-password" placeholder="TRA Portal Password" value={form.traPassword} onChange={(e) => setForm({ ...form, traPassword: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">State</label><select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{AU_STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Next Follow-up Date</label><input type="date" value={form.nextFollowUpDate} onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#B91C1C] border-b border-[#FCA5A5]/60 pb-1 mb-3">2. Visa &amp; Trade Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">Current Visa Subclass</label><input value={form.currentVisa} onChange={(e) => setForm({ ...form, currentVisa: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Visa Expiry</label><input type="date" value={form.visaExpiry} onChange={(e) => setForm({ ...form, visaExpiry: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="md:col-span-2"><label className="font-semibold block mb-1">Trade Occupation</label><select value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{JRP_OCCUPATIONS.map((o) => <option key={o}>{o}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Employer Name</label><input value={form.employer} onChange={(e) => setForm({ ...form, employer: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Employer ABN</label><input value={form.employerAbn} onChange={(e) => setForm({ ...form, employerAbn: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="md:col-span-2"><label className="font-semibold block mb-1">Employer Address</label><input value={form.employerAddress} onChange={(e) => setForm({ ...form, employerAddress: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Job Start Date</label><input type="date" value={form.jobStartDate} onChange={(e) => setForm({ ...form, jobStartDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Hours Per Week</label><input value={form.hoursPerWeek} onChange={(e) => setForm({ ...form, hoursPerWeek: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="md:col-span-2"><label className="font-semibold block mb-1">Supervisor Name &amp; Contact</label><input value={form.supervisorInfo} onChange={(e) => setForm({ ...form, supervisorInfo: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#B91C1C] border-b border-[#FCA5A5]/60 pb-1 mb-3">3. TRA JRP Pathway &amp; Milestones</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="p-2.5 bg-[#F8FAFC] border rounded space-y-1.5">
                      <div className="font-bold">Step 1: PSA</div>
                      <input type="date" value={form.psaDate} onChange={(e) => setForm({ ...form, psaDate: e.target.value })} className="w-full border rounded p-1.5 bg-white" />
                      <select value={form.psaStatus} onChange={(e) => setForm({ ...form, psaStatus: e.target.value })} className="w-full border rounded p-1.5 bg-white">{JRP_STAGE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
                    </div>
                    <div className="p-2.5 bg-[#F8FAFC] border rounded space-y-1.5">
                      <div className="font-bold">Step 2: EVR</div>
                      <input type="date" value={form.evrDate} onChange={(e) => setForm({ ...form, evrDate: e.target.value })} className="w-full border rounded p-1.5 bg-white" />
                      <select value={form.jreStatus} onChange={(e) => setForm({ ...form, jreStatus: e.target.value })} className="w-full border rounded p-1.5 bg-white">{JRP_STAGE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
                    </div>
                    <div className="p-2.5 bg-[#F8FAFC] border rounded space-y-1.5">
                      <div className="font-bold">Step 3: JRWA</div>
                      <input type="date" value={form.jrwaDate} onChange={(e) => setForm({ ...form, jrwaDate: e.target.value })} className="w-full border rounded p-1.5 bg-white" />
                      <select value={form.jrwaStatus} onChange={(e) => setForm({ ...form, jrwaStatus: e.target.value })} className="w-full border rounded p-1.5 bg-white">{JRP_STAGE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
                    </div>
                    <div className="p-2.5 bg-[#F8FAFC] border rounded space-y-1.5">
                      <div className="font-bold">Step 4: FSA</div>
                      <input type="date" value={form.fsaDate} onChange={(e) => setForm({ ...form, fsaDate: e.target.value })} className="w-full border rounded p-1.5 bg-white" />
                      <select value={form.jrfaStatus} onChange={(e) => setForm({ ...form, jrfaStatus: e.target.value })} className="w-full border rounded p-1.5 bg-white">{JRP_STAGE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
                    </div>
                    <div><label className="font-semibold block mb-1">JRWA Assessment Date</label><input type="date" value={form.jrwaAssessmentDate} onChange={(e) => setForm({ ...form, jrwaAssessmentDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Assessor Name</label><input value={form.assessorName} onChange={(e) => setForm({ ...form, assessorName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="md:col-span-2"><label className="font-semibold block mb-1">Workplace Visit Notes</label><input value={form.workplaceVisitNotes} onChange={(e) => setForm({ ...form, workplaceVisitNotes: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-[#B91C1C] border-b border-[#FCA5A5]/60 pb-1 mb-3">4. Service Charges &amp; Payment</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                    <div><label className="font-semibold block mb-1">Total Charges ($)</label><input type="number" placeholder="0.00" value={form.totalCharges} onChange={(e) => setForm({ ...form, totalCharges: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Paid ($)</label><input type="number" placeholder="0.00" value={form.amountPaid} onChange={(e) => setForm({ ...form, amountPaid: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Balance Due</label><div className="p-2 bg-[#FEF2F2] border border-[#FCA5A5] rounded font-bold text-[#B91C1C]">${balanceDue.toFixed(2)}</div></div>
                    <div><label className="font-semibold block mb-1">Payment Status</label><select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{SERVICE_PAYMENT_STATUSES.map((p) => <option key={p}>{p}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Due Date</label><input type="date" value={form.paymentDueDate} onChange={(e) => setForm({ ...form, paymentDueDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                <div>
                  <NotesStreamEditor
                    heading="5. File Notes"
                    value={form.notes}
                    onSave={(val) => setForm((f) => ({ ...f, notes: val }))}
                  />
                </div>
              </div>

              <div className="p-4 border-t border-[#DDDBDA] flex justify-end gap-2 bg-[#F8FAFC]">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs border rounded-md bg-white">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] border border-[#FCA5A5] font-semibold rounded-md">Save JRP Student</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
