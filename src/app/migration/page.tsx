'use client';

import { LightningShell } from '@/components/LightningShell';
import { SalesPath } from '@/components/SalesPath';
import { NotesStreamEditor } from '@/components/NotesStreamEditor';
import { MonthFilterBar, matchesMonth, getCurrentMonthKey } from '@/components/MonthFilterBar';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import { DuplicateWarningBanner, DupMatch } from '@/components/DuplicateWarningBanner';
import { useEffect, useState } from 'react';
import { Plane, Plus, X, Trash2, Pencil } from 'lucide-react';
import { sortCasesWorkingFirst, isCompletedStage } from '@/lib/caseSort';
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
  student: { firstName: string; lastName: string; studentCode: string; email?: string | null; phone?: string };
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
    caseOfficerName: '',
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
    fullCharges: 550,
    depositPaid: 0,
    paymentMode: 'Bank Transfer',
    paymentDate: '',
    paymentNotes: '',
    caseNotes: '',
  });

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

  const load = async () => {
    const [mRes, sRes] = await Promise.all([fetch('/api/migration'), fetch('/api/staff')]);
    if (mRes.ok) setCases(await mRes.json());
    if (sRes.ok) {
      const sData: Staff[] = await sRes.json();
      setStaff(sData);
      if (sData.length > 0 && !form.caseOfficerName) {
        setForm((f) => ({ ...f, caseOfficerName: sData[0].name }));
      }
    }
  };

  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get('month');
    if (m) setMonthFilter(m);
    load();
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
      caseOfficerName: c.caseOfficerName || staff[0]?.name || '',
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
      fullCharges: c.fullCharges ?? 550,
      depositPaid: c.depositPaid ?? 0,
      paymentMode: c.paymentMode || 'Bank Transfer',
      paymentDate: c.paymentDate || '',
      paymentNotes: c.paymentNotes || '',
      caseNotes: c.caseNotes || '',
    }));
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
            sortCasesWorkingFirst(
              cases.filter((c) => matchesMonth(c.createdAt, monthFilter)),
              (c) => c.stage,
              'MIGRATION'
            ),
            page,
            pageSize
          ).map((c) => {
            const done = isCompletedStage(c.stage, 'MIGRATION');
            return (
            <div
              key={c.id}
              className={`bg-white border rounded-lg px-3 py-2.5 shadow-sm space-y-2 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
                done ? 'opacity-70 border-slate-200 bg-slate-50/70' : 'border-[#DDDBDA]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono bg-[#FFFBEB] text-[#A67919] border border-[#D4A843]/40 px-1.5 py-0.5 rounded font-bold">
                    {c.caseNumber}
                  </span>
                  <span className="text-sm font-bold text-[#0F172A]">
                    {c.student.firstName} {c.student.lastName}
                  </span>
                  <span className="text-xs text-slate-500">
                    — {c.visaSubclass} ({c.visaStatus})
                  </span>
                </div>
                <div className="text-[11px] font-semibold flex items-center gap-2.5">
                  <span className="text-slate-600">
                    {c.onshoreStatus} • Officer: {c.caseOfficerName || '--'} •{' '}
                    <span className="text-[#0F172A]">
                      {c.paymentStatus} (${Number(c.depositPaid || 0).toFixed(0)}/${Number(c.fullCharges || 550).toFixed(0)})
                    </span>
                  </span>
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
                    <div><label className="font-semibold block mb-1">Visa Grant Date</label><input type="date" value={form.visaGrantDate} onChange={(e) => setForm({ ...form, visaGrantDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Visa Refusal Date</label><input type="date" value={form.visaRefusalDate} onChange={(e) => setForm({ ...form, visaRefusalDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Visa Lodgement Date</label><input type="date" value={form.visaLodgementDate} onChange={(e) => setForm({ ...form, visaLodgementDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">TRN Number</label><input value={form.trnNumber} onChange={(e) => setForm({ ...form, trnNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">ImmiAccount Username</label><input data-nocaps="true" value={form.immiUsername} onChange={(e) => setForm({ ...form, immiUsername: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">ImmiAccount Password</label><input type="password" value={form.immiPassword} onChange={(e) => setForm({ ...form, immiPassword: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div>
                      <label className="font-semibold block mb-1">Case Officer / Processing Staff *</label>
                      <select required value={form.caseOfficerName} onChange={(e) => setForm({ ...form, caseOfficerName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                        {staff.map((s) => <option key={s.id} value={s.name}>{s.name} ({s.role})</option>)}
                      </select>
                    </div>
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

                {/* 8. Financial Details (6) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    8. Financial Details (6)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    <div><label className="font-semibold block mb-1">Full Charges ($) *</label><input type="number" required value={form.fullCharges} onChange={(e) => setForm({ ...form, fullCharges: Number(e.target.value) })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Deposit Paid ($)</label><input type="number" value={form.depositPaid} onChange={(e) => setForm({ ...form, depositPaid: Number(e.target.value) })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Pending / Remaining</label><div className="p-2 bg-[#FFFBEB] border border-[#D4A843] rounded font-bold text-[#A67919]">${pendingAmount.toFixed(2)} Due</div></div>
                    <div><label className="font-semibold block mb-1">Payment Mode</label><select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{PAYMENT_MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Payment Date</label><input type="date" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Payment Notes</label><input value={form.paymentNotes} onChange={(e) => setForm({ ...form, paymentNotes: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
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
