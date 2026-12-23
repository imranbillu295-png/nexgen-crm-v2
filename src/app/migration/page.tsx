'use client';

import { LightningShell } from '@/components/LightningShell';
import { SalesPath } from '@/components/SalesPath';
import { SendInvoiceButtons } from '@/components/SendInvoiceButtons';
import { QuickContactActions } from '@/components/QuickContactActions';
import { NotesStreamEditor } from '@/components/NotesStreamEditor';
import { MonthFilterBar, matchesMonth, getCurrentMonthKey } from '@/components/MonthFilterBar';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import { DuplicateWarningBanner, DupMatch } from '@/components/DuplicateWarningBanner';
import { AiDocAutoFill } from '@/components/AiDocAutoFill';
import { useEffect, useState } from 'react';
import { Plane, Plus, X, Trash2, Pencil } from 'lucide-react';
import { sortCasesWorkingFirst, isCompletedStage } from '@/lib/caseSort';
import { useHighlightId, pinHighlightedFirst } from '@/lib/useHighlight';
import {
  VISA_SUBCLASSES,
  VISA_CATEGORIES,
  MIGRATION_VISA_STATUSES,
  GENDERS,
  MARITAL_STATUSES_MIGRATION,
  COUNTRIES,
  ID_TYPES,
  AU_STATES,
  EMPLOYMENT_TYPES,
  PAYMENT_MODES,
  MIGRATION_DOCUMENT_CHECKLIST,
} from '@/lib/crmOptions';

interface MigrationRow {
  id: string;
  caseNumber: string;
  visaSubclass: string;
  visaCategory: string | null;
  visaStatus: string;
  visaExpiryDate: string | null;
  visaGrantDate: string | null;
  visaRefusalDate: string | null;
  visaLodgementDate: string | null;
  trnNumber: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  dob?: string | null;
  gender?: string | null;
  maritalStatus?: string | null;
  nationality?: string | null;
  email: string | null;
  mobile: string | null;
  alternatePhone?: string | null;
  passportNumber?: string | null;
  passportCountry?: string | null;
  passportExpiryDate?: string | null;
  idType?: string | null;
  idNumber?: string | null;
  immiUsername?: string | null;
  immiPassword?: string | null;
  traPortalId?: string | null;
  traPassword?: string | null;
  abnNumber?: string | null;
  processedBy?: string | null;
  visaExpiryText?: string | null;
  decisionDate?: string | null;
  acknowledgement?: string | null;
  educationHistory?: string | null;
  highestQualification?: string | null;
  institution?: string | null;
  graduationYear?: string | null;
  travelHistory?: string | null;
  healthInsuranceApplicantName?: string | null;
  healthInsuranceType?: string | null;
  healthInsurerName?: string | null;
  invoiceSent?: boolean | null;
  invoiceDate?: string | null;
  invoiceNumber?: string | null;
  onshoreStatus: string;
  stage: string;
  paymentStatus: string;
  fullCharges: number;
  depositPaid: number;
  paymentMode: string | null;
  paymentDate?: string | null;
  paymentNotes?: string | null;
  addressHistory?: string | null;
  employmentHistory?: string | null;
  spouseDetails?: string | null;
  dependents?: string | null;
  documentChecklist?: string | null;
  caseNotes: string | null;
  caseOfficerName: string | null;
  createdAt: string;
  student: { id?: string; firstName: string; lastName: string; studentCode: string; email?: string | null; phone?: string };
  notes: { id: string; author: string; content: string }[];
}

interface Staff {
  id: string;
  name: string;
  role: string;
}

const MIG_STAGES = ['INTAKE', 'DOCS_COLLECTION', 'LODGED', 'RFI', 'GRANTED', 'REFUSED'];

const EMPTY_ADDRESS = () => ({
  residentialStatus: 'Current Address',
  streetAddress: '',
  suburbCity: '',
  stateProvince: 'VIC',
  postcode: '',
  country: 'Australia',
  fromDate: '',
  toDate: '',
  currentlyLivingHere: true,
});

const EMPTY_JOB = () => ({
  currentlyWorking: 'No (Past)',
  employerName: '',
  jobTitle: '',
  employmentType: 'Full-time',
  streetAddress: '',
  suburbCity: '',
  stateProvince: 'VIC',
  postcode: '',
  country: 'Australia',
  fromDate: '',
  toDate: '',
  currentlyEmployed: false,
});

const EMPTY_TRAVEL = () => ({
  applicantName: '',
  country: '',
  reason: '',
  dateFrom: '',
  dateTo: '',
});

const TRAVEL_REASONS = [
  'Tourism / Holiday',
  'Work / Business',
  'Study / Education',
  'Family Visit',
  'Transit',
  'Medical',
  'Other',
];

const EMPTY_DEPENDENT = () => ({
  type: 'Child',
  firstName: '',
  lastName: '',
  dob: '',
  nationality: 'India',
  passportNumber: '',
});

export default function MigrationPage() {
  const [cases, setCases] = useState<MigrationRow[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dupMatches, setDupMatches] = useState<DupMatch[]>([]);
  const [monthFilter, setMonthFilter] = useState(() => getCurrentMonthKey());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const { highlightId } = useHighlightId();

  const [form, setForm] = useState({
    visaSubclass: VISA_SUBCLASSES[0],
    visaCategory: 'Temporary',
    visaStatus: 'Working',
    visaExpiryDate: '',
    visaGrantDate: '',
    visaRefusalDate: '',
    visaLodgementDate: '',
    trnNumber: '',
    immiUsername: '',
    immiPassword: '',
    traPortalId: '',
    traPassword: '',
    caseOfficerName: '',
    processedBy: '',
    visaExpiryText: '',
    decisionDate: '',
    acknowledgement: '',
    abnNumber: '',
    firstName: '',
    middleName: '',
    lastName: '',
    dob: '',
    gender: 'Male',
    maritalStatus: 'Single',
    nationality: 'India',
    email: '',
    mobile: '',
    alternatePhone: '',
    passportNumber: '',
    passportCountry: 'India',
    passportExpiryDate: '',
    idType: 'Passport',
    idNumber: '',
    healthInsuranceApplicantName: '',
    healthInsuranceType: '',
    healthInsurerName: '',
    fullCharges: '',
    depositPaid: '',
    paymentMode: 'Bank Transfer',
    paymentDate: '',
    paymentNotes: '',
    invoiceSent: false,
    invoiceDate: '',
    invoiceNumber: '',
    caseNotes: '',
  });

  const [educationList, setEducationList] = useState<{ qualification: string; institution: string; graduationYear: string }[]>([
    { qualification: '', institution: '', graduationYear: '' },
  ]);
  const [travelledInternationally, setTravelledInternationally] = useState<'No' | 'Yes'>('No');
  const [travelRecords, setTravelRecords] = useState<ReturnType<typeof EMPTY_TRAVEL>[]>([]);

  const [addresses, setAddresses] = useState([EMPTY_ADDRESS()]);
  const [jobs, setJobs] = useState([EMPTY_JOB()]);
  const [spouse, setSpouse] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    nationality: 'India',
    passportNumber: '',
    email: '',
    mobile: '',
  });
  const [dependents, setDependents] = useState<ReturnType<typeof EMPTY_DEPENDENT>[]>([]);
  const [checklist, setChecklist] = useState(
    MIGRATION_DOCUMENT_CHECKLIST.map((label) => ({ label, checked: false, fileName: '' }))
  );

  const load = async (openId?: string | null) => {
    const [mRes, sRes] = await Promise.all([fetch('/api/migration'), fetch('/api/staff')]);
    let loadedCases: MigrationRow[] = [];
    if (mRes.ok) {
      loadedCases = await mRes.json();
      setCases(loadedCases);
    }
    if (sRes.ok) {
      const sData: Staff[] = await sRes.json();
      setStaff(sData);
      if (sData.length > 0 && !form.caseOfficerName) {
        setForm((f) => ({ ...f, caseOfficerName: sData[0].name }));
      }
    }
    if (openId && loadedCases.length > 0) {
      const found = loadedCases.find((c) => c.id === openId);
      if (found) openEdit(found);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const m = params.get('month');
    const openId = params.get('open');
    if (openId) setMonthFilter('ALL');
    else if (m) setMonthFilter(m);
    load(openId);
  }, []);

  const updateCase = async (id: string, payload: { stage?: string; caseNotes?: string }) => {
    await fetch('/api/migration', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...payload }),
    });
    load();
  };

  const deleteCase = async (id: string) => {
    if (!confirm('Delete this migration case?')) return;
    await fetch(`/api/migration?id=${id}`, { method: 'DELETE' });
    load();
  };

  const sendBackToAdmission = async (c: MigrationRow) => {
    if (!confirm(`Move ${c.firstName || c.student.firstName} ${c.lastName || c.student.lastName} back to Admission?`)) return;
    const res = await fetch('/api/transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction: 'TO_ADMISSION', migrationCaseId: c.id }),
    });
    if (res.ok) {
      alert('Moved back to Admission!');
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Could not move back to Admission.');
    }
  };

  const openEdit = (c: MigrationRow) => {
    const parseJson = <T,>(raw: string | null | undefined, fallback: T): T => {
      if (!raw) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    };
    setEditingId(c.id);
    setForm((f) => ({
      ...f,
      visaSubclass: c.visaSubclass || VISA_SUBCLASSES[0],
      visaCategory: c.visaCategory || 'Temporary',
      visaStatus: c.visaStatus || 'Working',
      visaExpiryDate: c.visaExpiryDate || '',
      visaGrantDate: c.visaGrantDate || '',
      visaRefusalDate: c.visaRefusalDate || '',
      visaLodgementDate: c.visaLodgementDate || '',
      trnNumber: c.trnNumber || '',
      immiUsername: c.immiUsername || '',
      immiPassword: c.immiPassword || '',
      traPortalId: c.traPortalId || '',
      traPassword: c.traPassword || '',
      caseOfficerName: c.caseOfficerName || staff[0]?.name || '',
      processedBy: c.processedBy || '',
      visaExpiryText: c.visaExpiryText || '',
      decisionDate: c.decisionDate || '',
      acknowledgement: c.acknowledgement || '',
      abnNumber: c.abnNumber || '',
      firstName: c.firstName || c.student.firstName || '',
      middleName: c.middleName || '',
      lastName: c.lastName || c.student.lastName || '',
      dob: c.dob || '',
      gender: c.gender || 'Male',
      maritalStatus: c.maritalStatus || 'Single',
      nationality: c.nationality || 'India',
      email: c.email || c.student.email || '',
      mobile: c.mobile || c.student.phone || '',
      alternatePhone: c.alternatePhone || '',
      passportNumber: c.passportNumber || '',
      passportCountry: c.passportCountry || 'India',
      passportExpiryDate: c.passportExpiryDate || '',
      idType: c.idType || 'Driver License',
      idNumber: c.idNumber || '',
      fullCharges: c.fullCharges != null ? String(c.fullCharges) : '',
      depositPaid: c.depositPaid != null ? String(c.depositPaid) : '',
      paymentMode: c.paymentMode || 'Bank Transfer',
      paymentDate: c.paymentDate || '',
      paymentNotes: c.paymentNotes || '',
      healthInsuranceApplicantName: c.healthInsuranceApplicantName || '',
      healthInsuranceType: c.healthInsuranceType || '',
      healthInsurerName: c.healthInsurerName || '',
      invoiceSent: Boolean(c.invoiceSent),
      invoiceDate: c.invoiceDate || '',
      invoiceNumber: c.invoiceNumber || '',
      caseNotes: c.caseNotes || '',
    }));
    const parsedEdu = parseJson<{ qualification: string; institution: string; graduationYear: string }[]>(c.educationHistory, []);
    setEducationList(
      parsedEdu.length > 0
        ? parsedEdu
        : [{ qualification: c.highestQualification || '', institution: c.institution || '', graduationYear: c.graduationYear || '' }]
    );
    const parsedTravel = parseJson<{ travelled?: boolean; records?: ReturnType<typeof EMPTY_TRAVEL>[] } | ReturnType<typeof EMPTY_TRAVEL>[]>(c.travelHistory, []);
    if (Array.isArray(parsedTravel)) {
      setTravelledInternationally(parsedTravel.length > 0 ? 'Yes' : 'No');
      setTravelRecords(parsedTravel);
    } else {
      const recs = Array.isArray(parsedTravel?.records) ? parsedTravel.records : [];
      setTravelledInternationally(parsedTravel?.travelled || recs.length > 0 ? 'Yes' : 'No');
      setTravelRecords(recs);
    }
    setAddresses(parseJson(c.addressHistory, [EMPTY_ADDRESS()]));
    setJobs(parseJson(c.employmentHistory, [EMPTY_JOB()]));
    setSpouse(
      parseJson(c.spouseDetails, {
        firstName: '',
        lastName: '',
        dob: '',
        nationality: 'India',
        passportNumber: '',
        email: '',
        mobile: '',
      })
    );
    setDependents(parseJson(c.dependents, []));
    setChecklist(
      parseJson(
        c.documentChecklist,
        MIGRATION_DOCUMENT_CHECKLIST.map((label) => ({ label, checked: false, fileName: '' }))
      )
    );
    setShowModal(true);
  };

  const saveMigration = async (forceCreate = false) => {
    const res = await fetch('/api/migration', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(editingId ? { id: editingId } : {}),
        ...form,
        forceCreate,
        addressHistory: addresses,
        employmentHistory: jobs,
        educationHistory: educationList,
        travelHistory: { travelled: travelledInternationally === 'Yes', records: travelledInternationally === 'Yes' ? travelRecords : [] },
        spouseDetails: spouse,
        dependents,
        documentChecklist: checklist,
      }),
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
      load();
    }
  };

  const submitMigration = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveMigration(false);
  };

  const pendingAmount = Math.max(0, Number(form.fullCharges || 0) - Number(form.depositPaid || 0));

  return (
    <LightningShell>
      <div className="space-y-2.5">
        <div className="bg-white border border-[#DDDBDA] rounded-lg px-4 py-3 shadow-sm flex flex-wrap justify-between items-center gap-2">
          <div>
            <div className="text-[11px] font-semibold text-[#C59326] uppercase">Migration &amp; Visas</div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              <Plane className="w-4 h-4 text-[#C59326]" /> Migration Cases ({cases.length})
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setDupMatches([]);
              setForm((f) => ({
                ...f,
                visaSubclass: VISA_SUBCLASSES[0],
                visaCategory: 'Temporary',
                visaStatus: 'Working',
                visaExpiryDate: '',
                visaGrantDate: '',
                visaRefusalDate: '',
                visaLodgementDate: '',
                trnNumber: '',
                immiUsername: '',
                immiPassword: '',
                traPortalId: '',
                traPassword: '',
                processedBy: '',
                visaExpiryText: '',
                decisionDate: '',
                acknowledgement: '',
                abnNumber: '',
                firstName: '',
                middleName: '',
                lastName: '',
                dob: '',
                email: '',
                mobile: '',
                alternatePhone: '',
                passportNumber: '',
                passportExpiryDate: '',
                idNumber: '',
                healthInsuranceApplicantName: '',
                healthInsuranceType: '',
                healthInsurerName: '',
                fullCharges: '',
                depositPaid: '',
                paymentDate: '',
                paymentNotes: '',
                invoiceSent: false,
                invoiceDate: '',
                invoiceNumber: '',
                caseNotes: '',
              }));
              setEducationList([{ qualification: '', institution: '', graduationYear: '' }]);
              setTravelledInternationally('No');
              setTravelRecords([]);
              setAddresses([EMPTY_ADDRESS()]);
              setJobs([EMPTY_JOB()]);
              setDependents([]);
              setShowModal(true);
            }}
            className="bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> New Migration Application
          </button>
        </div>

        <MonthFilterBar
          items={cases}
          getDate={(c) => c.createdAt}
          selectedMonth={monthFilter}
          onSelectMonth={(m) => {
            setMonthFilter(m);
            setPage(1);
          }}
        />

        <div className="space-y-2">
          {paginate(
            pinHighlightedFirst(
              sortCasesWorkingFirst(
                cases.filter((c) => matchesMonth(c.createdAt, monthFilter)),
                (c) => c.stage,
                'MIGRATION'
              ),
              highlightId
            ),
            page,
            pageSize
          ).map((c) => {
            const done = isCompletedStage(c.stage, 'MIGRATION');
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
                    {c.caseNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    title="Edit Migration Case"
                    className="text-sm font-bold text-[#0F172A] hover:text-[#0176D3] hover:underline text-left cursor-pointer"
                  >
                    {c.student.firstName} {c.student.lastName}
                  </button>
                  <span className="text-xs text-slate-500">
                    — {c.visaSubclass} ({c.visaStatus})
                  </span>
                </div>
                <div className="text-[11px] font-semibold flex items-center gap-2.5">
                  <span className="text-slate-600">
                    {c.onshoreStatus} • Officer: {c.caseOfficerName || '--'} •{' '}
                    <span className="text-[#0F172A]">
                      {c.paymentStatus} (${Number(c.depositPaid || 0).toFixed(0)}/${Number(c.fullCharges || 0).toFixed(0)})
                    </span>
                  </span>
                  <SendInvoiceButtons module="MIGRATION" caseId={c.id} />
                  <QuickContactActions phone={c.mobile || c.student.phone} clientName={`${c.firstName || c.student.firstName} ${c.lastName || c.student.lastName}`} studentId={c.student.id} />
                  <button
                    type="button"
                    onClick={() => sendBackToAdmission(c)}
                    title="Move back to Admission"
                    className="px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-[10px] font-semibold"
                  >
                    ← Admission
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    title="Edit Migration Case"
                    className="text-[#0176D3] hover:bg-sky-50 p-1 rounded"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCase(c.id)}
                    title="Delete Migration Case"
                    className="text-red-600 hover:bg-red-50 p-1 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <SalesPath
                compact
                stages={MIG_STAGES}
                currentStage={c.stage}
                onSelectStage={(stage) => updateCase(c.id, { stage })}
              />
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

        {/* ~70-Field New Migration Application Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form
              onSubmit={submitMigration}
              className="bg-white rounded-xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-[#C59326]">
                <h2 className="text-base font-bold">
                  {editingId ? 'Edit Migration Application' : 'New Migration Application (~70 Fields)'}
                </h2>
                <button type="button" onClick={() => setShowModal(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <DuplicateWarningBanner
                matches={dupMatches}
                onForceSave={() => saveMigration(true)}
                onDismiss={() => setDupMatches([])}
              />

              <div className="p-5 overflow-y-auto space-y-6 text-xs">
                <AiDocAutoFill
                  onExtracted={(d) => {
                    setForm((f) => ({
                      ...f,
                      ...(d.firstName ? { firstName: d.firstName } : {}),
                      ...(d.lastName ? { lastName: d.lastName } : {}),
                      ...(d.dob ? { dob: d.dob } : {}),
                      ...(d.gender ? { gender: d.gender } : {}),
                      ...(d.nationality ? { nationality: d.nationality } : {}),
                      ...(d.passportNumber ? { passportNumber: d.passportNumber } : {}),
                      ...(d.passportExpiry ? { passportExpiryDate: d.passportExpiry } : {}),
                      ...(d.email ? { email: d.email } : {}),
                      ...(d.phone ? { mobile: d.phone } : {}),
                      ...(d.visaGrantDate ? { visaGrantDate: d.visaGrantDate } : {}),
                      ...(d.visaExpiry ? { visaExpiryDate: d.visaExpiry } : {}),
                    }));
                    if (d.highestQualification || d.institution || d.graduationYear) {
                      setEducationList((prev) => {
                        const first = prev[0] || { qualification: '', institution: '', graduationYear: '' };
                        return [
                          {
                            qualification: d.highestQualification || first.qualification,
                            institution: d.institution || first.institution,
                            graduationYear: d.graduationYear || first.graduationYear,
                          },
                          ...prev.slice(1),
                        ];
                      });
                    }
                  }}
                />
                {/* 1. Visa Details (11) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    1. Visa Details (11)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="md:col-span-2">
                      <label className="font-semibold block mb-1">Visa Subclass Type *</label>
                      <select required value={form.visaSubclass} onChange={(e) => setForm({ ...form, visaSubclass: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                        {VISA_SUBCLASSES.map((v) => <option key={v}>{v}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Visa Category</label>
                      <select value={form.visaCategory} onChange={(e) => setForm({ ...form, visaCategory: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                        {VISA_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Visa Status</label>
                      <select value={form.visaStatus} onChange={(e) => setForm({ ...form, visaStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                        {MIGRATION_VISA_STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div><label className="font-semibold block mb-1">Visa Expiry Date</label><input type="date" value={form.visaExpiryDate} onChange={(e) => setForm({ ...form, visaExpiryDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Expiry Note / Offshore Status</label><input placeholder="e.g. Offshore Case / Documents Received" value={form.visaExpiryText} onChange={(e) => setForm({ ...form, visaExpiryText: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Visa Grant Date</label><input type="date" value={form.visaGrantDate} onChange={(e) => setForm({ ...form, visaGrantDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Visa Refusal Date</label><input type="date" value={form.visaRefusalDate} onChange={(e) => setForm({ ...form, visaRefusalDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Visa Lodgement Date</label><input type="date" value={form.visaLodgementDate} onChange={(e) => setForm({ ...form, visaLodgementDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Decision Date</label><input type="date" value={form.decisionDate} onChange={(e) => setForm({ ...form, decisionDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">TRN Number</label><input value={form.trnNumber} onChange={(e) => setForm({ ...form, trnNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">ImmiAccount Username</label><input data-nocaps="true" value={form.immiUsername} onChange={(e) => setForm({ ...form, immiUsername: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">ImmiAccount Password</label><input type="password" value={form.immiPassword} onChange={(e) => setForm({ ...form, immiPassword: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">TRA / Portal Login ID</label><input data-nocaps="true" autoComplete="off" placeholder="TRA / Portal Login ID" value={form.traPortalId} onChange={(e) => setForm({ ...form, traPortalId: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Portal Password</label><input type="password" autoComplete="new-password" placeholder="Portal Password" value={form.traPassword} onChange={(e) => setForm({ ...form, traPassword: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div>
                      <label className="font-semibold block mb-1">Case Officer / Processing Staff *</label>
                      <select required value={form.caseOfficerName} onChange={(e) => setForm({ ...form, caseOfficerName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                        {staff.map((s) => <option key={s.id} value={s.name}>{s.name} ({s.role})</option>)}
                      </select>
                    </div>
                    <div><label className="font-semibold block mb-1">Processing Staff / Officer</label><input placeholder="Staff name" value={form.processedBy} onChange={(e) => setForm({ ...form, processedBy: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="md:col-span-2"><label className="font-semibold block mb-1">Case Officer Acknowledgement</label><input placeholder="e.g. Case Officer Assigned / Acknowledge Sent" value={form.acknowledgement} onChange={(e) => setForm({ ...form, acknowledgement: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* 2. Personal Details (10) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    2. Personal Details (10)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">First Name *</label><input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Middle Name</label><input value={form.middleName} onChange={(e) => setForm({ ...form, middleName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Last Name *</label><input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Date of Birth</label><input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Gender</label><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Marital Status</label><select value={form.maritalStatus} onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{MARITAL_STATUSES_MIGRATION.map((m) => <option key={m}>{m}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Nationality</label><select value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Email Address *</label><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Mobile Number</label><input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Alternate Phone</label><input value={form.alternatePhone} onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">ABN Number (ABN No)</label><input placeholder="e.g. 51 824 753 556" value={form.abnNumber} onChange={(e) => setForm({ ...form, abnNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* 2b. Educational Information & Background */}
                <div>
                  <div className="flex items-center justify-between border-b border-[#D4A843]/40 pb-1 mb-3">
                    <h3 className="font-bold text-sm text-[#A67919]">2b. Educational Information &amp; Background</h3>
                    <button
                      type="button"
                      onClick={() => setEducationList((prev) => [...prev, { qualification: '', institution: '', graduationYear: '' }])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#FEF3C7] text-[#92400E] border border-[#D4A843]/50 rounded-md hover:bg-[#FDE68A]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Education
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {educationList.map((edu, idx) => (
                      <div key={idx} className="p-3 bg-[#F8FAFC] border border-[#DDDBDA] rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-bold text-[11px] text-[#0F172A]">Education {idx + 1}</span>
                          {educationList.length > 1 && (
                            <button type="button" onClick={() => setEducationList((prev) => prev.filter((_, i) => i !== idx))} className="text-[11px] text-red-600 hover:underline font-semibold">
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div><label className="font-semibold block mb-1">Highest Qualification</label><input placeholder="e.g. Bachelor's / Master's / Diploma / Custom" value={edu.qualification} onChange={(e) => { const v = e.target.value; setEducationList((prev) => prev.map((it, i) => (i === idx ? { ...it, qualification: v } : it))); }} className="w-full border border-[#DDDBDA] rounded p-2 bg-white" /></div>
                          <div><label className="font-semibold block mb-1">Institution</label><input placeholder="University / College" value={edu.institution} onChange={(e) => { const v = e.target.value; setEducationList((prev) => prev.map((it, i) => (i === idx ? { ...it, institution: v } : it))); }} className="w-full border border-[#DDDBDA] rounded p-2 bg-white" /></div>
                          <div><label className="font-semibold block mb-1">Graduation Year</label><input placeholder="e.g. 2024" value={edu.graduationYear} onChange={(e) => { const v = e.target.value; setEducationList((prev) => prev.map((it, i) => (i === idx ? { ...it, graduationYear: v } : it))); }} className="w-full border border-[#DDDBDA] rounded p-2 bg-white" /></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Identity Documents (5) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    3. Identity Documents (5)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                    <div><label className="font-semibold block mb-1">Passport Number</label><input value={form.passportNumber} onChange={(e) => setForm({ ...form, passportNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Passport Country</label><select value={form.passportCountry} onChange={(e) => setForm({ ...form, passportCountry: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Passport Expiry Date</label><input type="date" value={form.passportExpiryDate} onChange={(e) => setForm({ ...form, passportExpiryDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">ID Type</label><select value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ID_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">ID Number</label><input value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* 4. Address History — past 10 years (repeatable) */}
                <div>
                  <div className="flex items-center justify-between border-b border-[#D4A843]/40 pb-1 mb-3">
                    <h3 className="font-bold text-sm text-[#A67919]">4. Address History — Past 10 Years</h3>
                    <button type="button" onClick={() => setAddresses([...addresses, EMPTY_ADDRESS()])} className="text-xs bg-[#0F172A] text-white px-2.5 py-1 rounded font-semibold">
                      + Add Another Address
                    </button>
                  </div>
                  <div className="space-y-3">
                    {addresses.map((addr, idx) => (
                      <div key={idx} className="p-3 bg-[#F8FAFC] border border-[#DDDBDA] rounded-lg grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                        <select value={addr.residentialStatus} onChange={(e) => { const n = [...addresses]; n[idx].residentialStatus = e.target.value; setAddresses(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white">
                          <option>Current Address</option>
                          <option>Previous Address</option>
                        </select>
                        <input placeholder="Street Address" value={addr.streetAddress} onChange={(e) => { const n = [...addresses]; n[idx].streetAddress = e.target.value; setAddresses(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <input placeholder="Suburb / City" value={addr.suburbCity} onChange={(e) => { const n = [...addresses]; n[idx].suburbCity = e.target.value; setAddresses(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <select value={addr.stateProvince} onChange={(e) => { const n = [...addresses]; n[idx].stateProvince = e.target.value; setAddresses(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white">
                          {AU_STATES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                        <input placeholder="Postcode" value={addr.postcode} onChange={(e) => { const n = [...addresses]; n[idx].postcode = e.target.value; setAddresses(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <select value={addr.country} onChange={(e) => { const n = [...addresses]; n[idx].country = e.target.value; setAddresses(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white">
                          {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
                        </select>
                        <input type="date" title="From Date" value={addr.fromDate} onChange={(e) => { const n = [...addresses]; n[idx].fromDate = e.target.value; setAddresses(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-1.5 font-semibold">
                            <input type="checkbox" checked={addr.currentlyLivingHere} onChange={(e) => { const n = [...addresses]; n[idx].currentlyLivingHere = e.target.checked; setAddresses(n); }} />
                            Currently Living Here?
                          </label>
                          {addresses.length > 1 && (
                            <button type="button" onClick={() => setAddresses(addresses.filter((_, i) => i !== idx))} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5. Employment History — past 10 years (repeatable) */}
                <div>
                  <div className="flex items-center justify-between border-b border-[#D4A843]/40 pb-1 mb-3">
                    <h3 className="font-bold text-sm text-[#A67919]">5. Employment History — Past 10 Years</h3>
                    <button type="button" onClick={() => setJobs([...jobs, EMPTY_JOB()])} className="text-xs bg-[#0F172A] text-white px-2.5 py-1 rounded font-semibold">
                      + Add Another Employment
                    </button>
                  </div>
                  <div className="space-y-3">
                    {jobs.map((job, idx) => (
                      <div key={idx} className="p-3 bg-[#F8FAFC] border border-[#DDDBDA] rounded-lg grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                        <select value={job.currentlyWorking} onChange={(e) => { const n = [...jobs]; n[idx].currentlyWorking = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white">
                          <option>No (Past)</option>
                          <option>Yes (Current)</option>
                        </select>
                        <input placeholder="Employer Name" value={job.employerName} onChange={(e) => { const n = [...jobs]; n[idx].employerName = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <input placeholder="Job Title / Position" value={job.jobTitle} onChange={(e) => { const n = [...jobs]; n[idx].jobTitle = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <select value={job.employmentType} onChange={(e) => { const n = [...jobs]; n[idx].employmentType = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white">
                          {EMPLOYMENT_TYPES.map((t) => <option key={t}>{t}</option>)}
                        </select>
                        <input placeholder="Street Address" value={job.streetAddress} onChange={(e) => { const n = [...jobs]; n[idx].streetAddress = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <input placeholder="Suburb / City" value={job.suburbCity} onChange={(e) => { const n = [...jobs]; n[idx].suburbCity = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <select value={job.stateProvince} onChange={(e) => { const n = [...jobs]; n[idx].stateProvince = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white">
                          {AU_STATES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                        <input placeholder="Postcode" value={job.postcode} onChange={(e) => { const n = [...jobs]; n[idx].postcode = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <select value={job.country} onChange={(e) => { const n = [...jobs]; n[idx].country = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white">
                          {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
                        </select>
                        <input type="date" value={job.fromDate} onChange={(e) => { const n = [...jobs]; n[idx].fromDate = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <input type="date" value={job.toDate} onChange={(e) => { const n = [...jobs]; n[idx].toDate = e.target.value; setJobs(n); }} className="border border-[#DDDBDA] rounded p-2 bg-white" />
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-1.5 font-semibold">
                            <input type="checkbox" checked={job.currentlyEmployed} onChange={(e) => { const n = [...jobs]; n[idx].currentlyEmployed = e.target.checked; setJobs(n); }} />
                            Currently Employed?
                          </label>
                          {jobs.length > 1 && (
                            <button type="button" onClick={() => setJobs(jobs.filter((_, i) => i !== idx))} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5b. Travel History Details */}
                <div>
                  <div className="flex items-center justify-between border-b border-[#D4A843]/40 pb-1 mb-3">
                    <div>
                      <h3 className="font-bold text-sm text-[#A67919]">5b. Travel History Details</h3>
                      <p className="text-[11px] text-slate-500">International and overseas travel history records (past 10 years since turning 16)</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTravelledInternationally('Yes');
                        setTravelRecords((prev) => [...prev, EMPTY_TRAVEL()]);
                      }}
                      className="inline-flex items-center gap-1 text-xs bg-[#0F172A] text-white px-2.5 py-1 rounded font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Travel Entry
                    </button>
                  </div>

                  <div className="p-3 bg-[#F8FAFC] border border-[#DDDBDA] rounded-lg flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <div className="font-semibold text-[#0F172A]">
                        In the last 10 years, has the applicant visited any countries outside their usual country of residence since turning 16?
                      </div>
                      <div className="text-[11px] text-slate-500">Have you travelled internationally?</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTravelledInternationally('Yes');
                          if (travelRecords.length === 0) setTravelRecords([EMPTY_TRAVEL()]);
                        }}
                        className={`px-3 py-1 rounded text-xs font-semibold border ${travelledInternationally === 'Yes' ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white text-slate-700 border-[#DDDBDA]'}`}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setTravelledInternationally('No')}
                        className={`px-3 py-1 rounded text-xs font-semibold border ${travelledInternationally === 'No' ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white text-slate-700 border-[#DDDBDA]'}`}
                      >
                        No
                      </button>
                    </div>
                  </div>

                  {travelledInternationally === 'Yes' && (
                    <div className="space-y-3">
                      {travelRecords.map((tr, idx) => (
                        <div key={idx} className="p-3 bg-[#F8FAFC] border border-[#DDDBDA] rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-[11px] text-[#0F172A]">Travel Record #{idx + 1}</span>
                            <button
                              type="button"
                              onClick={() => setTravelRecords((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-[11px] text-red-600 hover:underline font-semibold"
                            >
                              Remove
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
                            <div>
                              <label className="font-semibold block mb-1">Applicant Name</label>
                              <input placeholder="e.g. Primary Applicant / Dependent" value={tr.applicantName} onChange={(e) => { const n = [...travelRecords]; n[idx].applicantName = e.target.value; setTravelRecords(n); }} className="w-full border border-[#DDDBDA] rounded p-2 bg-white" />
                            </div>
                            <div>
                              <label className="font-semibold block mb-1">Country</label>
                              <input placeholder="e.g. Australia, India, United Kingdom, UAE" value={tr.country} onChange={(e) => { const n = [...travelRecords]; n[idx].country = e.target.value; setTravelRecords(n); }} className="w-full border border-[#DDDBDA] rounded p-2 bg-white" />
                            </div>
                            <div>
                              <label className="font-semibold block mb-1">Reason for Visit</label>
                              <select value={tr.reason} onChange={(e) => { const n = [...travelRecords]; n[idx].reason = e.target.value; setTravelRecords(n); }} className="w-full border border-[#DDDBDA] rounded p-2 bg-white">
                                <option value="">— Select Reason for Visit —</option>
                                {TRAVEL_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                              </select>
                            </div>
                            <div>
                              <label className="font-semibold block mb-1">Date From</label>
                              <input type="date" value={tr.dateFrom} onChange={(e) => { const n = [...travelRecords]; n[idx].dateFrom = e.target.value; setTravelRecords(n); }} className="w-full border border-[#DDDBDA] rounded p-2 bg-white" />
                            </div>
                            <div>
                              <label className="font-semibold block mb-1">Date To</label>
                              <input type="date" value={tr.dateTo} onChange={(e) => { const n = [...travelRecords]; n[idx].dateTo = e.target.value; setTravelRecords(n); }} className="w-full border border-[#DDDBDA] rounded p-2 bg-white" />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 6. Spouse / Partner Details (7) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    6. Spouse / Partner Details (7)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <input placeholder="Spouse First Name" value={spouse.firstName} onChange={(e) => setSpouse({ ...spouse, firstName: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input placeholder="Spouse Last Name" value={spouse.lastName} onChange={(e) => setSpouse({ ...spouse, lastName: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input type="date" value={spouse.dob} onChange={(e) => setSpouse({ ...spouse, dob: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <select value={spouse.nationality} onChange={(e) => setSpouse({ ...spouse, nationality: e.target.value })} className="border border-[#DDDBDA] rounded p-2">{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select>
                    <input placeholder="Spouse Passport Number" value={spouse.passportNumber} onChange={(e) => setSpouse({ ...spouse, passportNumber: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input type="email" placeholder="Spouse Email" value={spouse.email} onChange={(e) => setSpouse({ ...spouse, email: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                    <input placeholder="Spouse Mobile" value={spouse.mobile} onChange={(e) => setSpouse({ ...spouse, mobile: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                  </div>
                </div>

                {/* 7. Children / Dependents */}
                <div>
                  <div className="flex items-center justify-between border-b border-[#D4A843]/40 pb-1 mb-3">
                    <h3 className="font-bold text-sm text-[#A67919]">7. Children / Dependents</h3>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setDependents([...dependents, { ...EMPTY_DEPENDENT(), type: 'Child' }])} className="text-xs bg-[#0F172A] text-white px-2.5 py-1 rounded font-semibold">+ Add Child</button>
                      <button type="button" onClick={() => setDependents([...dependents, { ...EMPTY_DEPENDENT(), type: 'Dependent' }])} className="text-xs bg-[#C59326] text-white px-2.5 py-1 rounded font-semibold">+ Add Dependent</button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {dependents.map((dep, idx) => (
                      <div key={idx} className="p-2.5 bg-[#F8FAFC] border border-[#DDDBDA] rounded grid grid-cols-2 md:grid-cols-6 gap-2 items-center">
                        <span className="font-bold text-[#0F172A]">{dep.type}</span>
                        <input placeholder="First Name" value={dep.firstName} onChange={(e) => { const n = [...dependents]; n[idx].firstName = e.target.value; setDependents(n); }} className="border border-[#DDDBDA] rounded p-1.5 bg-white" />
                        <input placeholder="Last Name" value={dep.lastName} onChange={(e) => { const n = [...dependents]; n[idx].lastName = e.target.value; setDependents(n); }} className="border border-[#DDDBDA] rounded p-1.5 bg-white" />
                        <input type="date" value={dep.dob} onChange={(e) => { const n = [...dependents]; n[idx].dob = e.target.value; setDependents(n); }} className="border border-[#DDDBDA] rounded p-1.5 bg-white" />
                        <input placeholder="Passport #" value={dep.passportNumber} onChange={(e) => { const n = [...dependents]; n[idx].passportNumber = e.target.value; setDependents(n); }} className="border border-[#DDDBDA] rounded p-1.5 bg-white" />
                        <button type="button" onClick={() => setDependents(dependents.filter((_, i) => i !== idx))} className="text-red-600 justify-self-end"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 7b. Health Insurance Details */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    7b. Health Insurance Details
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div><label className="font-semibold block mb-1">Applicant Name</label><input placeholder="Applicant name" value={form.healthInsuranceApplicantName} onChange={(e) => setForm({ ...form, healthInsuranceApplicantName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Type of Health Insurance Cover</label><input placeholder="e.g. Single, Couple, Family, OSHC" value={form.healthInsuranceType} onChange={(e) => setForm({ ...form, healthInsuranceType: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Name of Health Insurer</label><input placeholder="e.g. Bupa, Allianz Care, Medibank" value={form.healthInsurerName} onChange={(e) => setForm({ ...form, healthInsurerName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* 8. Service Charges, Initial Deposit & Live Balance */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    8. Service Charges, Initial Deposit &amp; Live Balance
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    <div><label className="font-semibold block mb-1">Full Charges ($)</label><input type="number" placeholder="0.00" value={form.fullCharges} onChange={(e) => setForm({ ...form, fullCharges: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Deposit Paid ($)</label><input type="number" placeholder="0.00" value={form.depositPaid} onChange={(e) => setForm({ ...form, depositPaid: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Pending / Remaining</label><div className="p-2 bg-[#FFFBEB] border border-[#D4A843] rounded font-bold text-[#A67919]">${pendingAmount.toFixed(2)} Due</div></div>
                    <div><label className="font-semibold block mb-1">Payment Mode</label><select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{PAYMENT_MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Payment Date</label><input type="date" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Payment Notes</label><input value={form.paymentNotes} onChange={(e) => setForm({ ...form, paymentNotes: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="flex items-center gap-2 pt-5">
                      <label className="flex items-center gap-2 font-semibold cursor-pointer">
                        <input type="checkbox" checked={form.invoiceSent} onChange={(e) => setForm({ ...form, invoiceSent: e.target.checked })} />
                        Invoice Sent (Mark as Sent)
                      </label>
                    </div>
                    <div><label className="font-semibold block mb-1">Invoice Date</label><input type="date" value={form.invoiceDate} onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Invoice Number</label><input placeholder="e.g. INV-2026-001" value={form.invoiceNumber} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* 9. Notes & Additional Information */}
                <div>
                  <NotesStreamEditor
                    heading="Notes & Additional Information"
                    value={form.caseNotes}
                    onSave={(val) => setForm((f) => ({ ...f, caseNotes: val }))}
                  />
                </div>

                {/* 10. Documents Checklist (27 items, each with checkbox + Upload) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    10. Documents Checklist (27 Items)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {checklist.map((item, idx) => (
                      <div key={item.label} className="flex items-center justify-between gap-2 p-2 border border-[#DDDBDA] rounded bg-[#F8FAFC]">
                        <label className="flex items-center gap-2 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) => {
                              const n = [...checklist];
                              n[idx].checked = e.target.checked;
                              setChecklist(n);
                            }}
                          />
                          <span>{idx + 1}. {item.label}</span>
                        </label>
                        <input
                          type="file"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const n = [...checklist];
                              n[idx].checked = true;
                              n[idx].fileName = f.name;
                              setChecklist(n);
                            }
                          }}
                          className="text-[10px] max-w-[150px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-[#DDDBDA] flex justify-end gap-2 bg-[#F8FAFC]">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs border border-[#DDDBDA] rounded-md bg-white">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs bg-[#C59326] hover:bg-[#A67919] text-white font-semibold rounded-md">
                  Save Migration Application
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
