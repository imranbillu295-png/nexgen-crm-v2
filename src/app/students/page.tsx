'use client';

import { LightningShell } from '@/components/LightningShell';
import { NotesStreamEditor } from '@/components/NotesStreamEditor';
import { MonthFilterBar, matchesMonth, getCurrentMonthKey } from '@/components/MonthFilterBar';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import { DuplicateWarningBanner, DupMatch } from '@/components/DuplicateWarningBanner';
import { AiDocAutoFill } from '@/components/AiDocAutoFill';
import { QuickContactActions } from '@/components/QuickContactActions';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GraduationCap, Download, Plus, X, Trash2, Pencil, Plane } from 'lucide-react';
import {
  ADMISSION_TABS,
  GENDERS,
  MARITAL_STATUSES_ADMISSION,
  BROUGHT_IN_BY_OPTIONS,
  ENGLISH_TEST_TYPES,
  OFFER_STATUSES,
  COE_STATUSES,
  PAYMENT_OPTIONS,
  STAFF_OPTIONS,
} from '@/lib/crmOptions';

interface StudentRow {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  dob: string | null;
  gender: string | null;
  maritalStatus: string | null;
  nationality: string | null;
  passportNumber: string | null;
  email: string | null;
  phone: string;
  whatsapp?: string | null;
  abnNumber?: string | null;
  usiNumber?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
  currentVisa?: string | null;
  visaGrantDate?: string | null;
  visaExpiry?: string | null;
  driveLink?: string | null;
  voeStatus?: string | null;
  paymentMethod?: string | null;
  paymentDate?: string | null;
  invoiceNumber?: string | null;
  streetAddress: string | null;
  city: string | null;
  state: string | null;
  postcode: string | null;
  broughtInBy: string | null;
  highestQualification: string | null;
  previousInstitution: string | null;
  graduationYear: string | null;
  educationHistory?: string | null;
  gpaPercentage: string | null;
  englishTestType: string | null;
  overallScore: string | null;
  listeningScore: string | null;
  readingScore: string | null;
  writingScore: string | null;
  speakingScore: string | null;
  englishTestDate: string | null;
  collegeProvider: string | null;
  courseName: string | null;
  campusLocation: string | null;
  intakeLabel: string | null;
  courseStartDate: string | null;
  courseEndDate: string | null;
  tuitionFee: number | null;
  initialDeposit: number | null;
  scholarship: number | null;
  offerStatus: string | null;
  offerDate: string | null;
  coeNumber: string | null;
  coeStatus: string;
  coeDate: string | null;
  paymentStatus: string;
  applicationSentTo: string | null;
  applicationReceivedFrom: string | null;
  processedBy: string | null;
  admissionNotes: string | null;
  admissionStatus: string;
  createdAt: string;
  branch: { code: string };
  counsellor: { name: string } | null;
}

const EMPTY_ADMISSION = {
  // Basic Information (11)
  firstName: '',
  lastName: '',
  dob: '',
  gender: 'Male',
  maritalStatus: 'Single',
  nationality: '',
  passportNumber: '',
  email: '',
  phone: '',
  whatsapp: '',
  abnNumber: '',
  usiNumber: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
  currentVisa: '',
  visaGrantDate: '',
  visaExpiry: '',
  driveLink: '',
  voeStatus: '',
  paymentMethod: '',
  paymentDate: '',
  invoiceNumber: '',
  streetAddress: '',
  city: '',
  state: '',
  postcode: '',
  broughtInBy: '',
  // Academic Background & English Proficiency (11)
  highestQualification: 'Bachelor Degree',
  previousInstitution: '',
  graduationYear: '',
  gpaPercentage: '',
  englishTestType: 'IELTS',
  overallScore: '',
  listeningScore: '',
  readingScore: '',
  writingScore: '',
  speakingScore: '',
  englishTestDate: '',
  // Course & Provider Details (14)
  collegeProvider: '',
  courseName: '',
  campusLocation: '',
  intakeLabel: '',
  courseStartDate: '',
  courseEndDate: '',
  tuitionFee: '',
  initialDeposit: '',
  scholarship: '',
  offerStatus: 'Conditional Offer',
  offerDate: '',
  coeNumber: '',
  coeStatus: 'Pending',
  coeDate: '',
  // Application & Processing Details (5)
  paymentStatus: 'Pending',
  applicationSentTo: '',
  applicationReceivedFrom: '',
  processedBy: '',
  admissionNotes: '',
};

export default function StudentsAdmissionPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [activeTab, setActiveTab] = useState('All Students');
  const [monthFilter, setMonthFilter] = useState(() => getCurrentMonthKey());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [scannedDocs, setScannedDocs] = useState<Array<{ fileName: string; fileUrl: string; fileSize: number; category: string }>>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dupMatches, setDupMatches] = useState<DupMatch[]>([]);
  const [form, setForm] = useState(EMPTY_ADMISSION);
  const [educationList, setEducationList] = useState<{ qualification: string; institution: string; graduationYear: string }[]>([
    { qualification: '', institution: '', graduationYear: '' },
  ]);

  const load = async (tab = activeTab) => {
    const q = new URLSearchParams(window.location.search).get('q') || '';
    const params = new URLSearchParams();
    if (tab !== 'All Students') params.set('tab', tab);
    if (q) params.set('q', q);
    const res = await fetch(`/api/students?${params.toString()}`);
    if (res.ok) setStudents(await res.json());
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q') || '';
    const m = params.get('month');
    if (q) setMonthFilter('ALL');
    else if (m) setMonthFilter(m);
    load(activeTab);
  }, [activeTab]);

  const openCreate = () => {
    setEditingId(null);
    setDupMatches([]);
    setForm(EMPTY_ADMISSION);
    setEducationList([{ qualification: '', institution: '', graduationYear: '' }]);
    setShowModal(true);
  };

  const openEdit = (s: StudentRow) => {
    setEditingId(s.id);
    setDupMatches([]);
    setForm({
      firstName: s.firstName || '',
      lastName: s.lastName || '',
      dob: s.dob || '',
      gender: s.gender || 'Male',
      maritalStatus: s.maritalStatus || 'Single',
      nationality: s.nationality || '',
      passportNumber: s.passportNumber || '',
      email: s.email || '',
      phone: s.phone || '',
      whatsapp: s.whatsapp || '',
      abnNumber: s.abnNumber || '',
      usiNumber: s.usiNumber || '',
      emergencyContactName: s.emergencyContactName || '',
      emergencyContactPhone: s.emergencyContactPhone || '',
      emergencyContactRelation: s.emergencyContactRelation || '',
      currentVisa: s.currentVisa || '',
      visaGrantDate: s.visaGrantDate || '',
      visaExpiry: s.visaExpiry || '',
      driveLink: s.driveLink || '',
      voeStatus: s.voeStatus || '',
      paymentMethod: s.paymentMethod || '',
      paymentDate: s.paymentDate || '',
      invoiceNumber: s.invoiceNumber || '',
      streetAddress: s.streetAddress || '',
      city: s.city || '',
      state: s.state || '',
      postcode: s.postcode || '',
      broughtInBy: s.broughtInBy || '',
      highestQualification: s.highestQualification || 'Bachelor Degree',
      previousInstitution: s.previousInstitution || '',
      graduationYear: s.graduationYear || '',
      gpaPercentage: s.gpaPercentage || '',
      englishTestType: s.englishTestType || 'IELTS',
      overallScore: s.overallScore || '',
      listeningScore: s.listeningScore || '',
      readingScore: s.readingScore || '',
      writingScore: s.writingScore || '',
      speakingScore: s.speakingScore || '',
      englishTestDate: s.englishTestDate || '',
      collegeProvider: s.collegeProvider || '',
      courseName: s.courseName || '',
      campusLocation: s.campusLocation || '',
      intakeLabel: s.intakeLabel || '',
      courseStartDate: s.courseStartDate || '',
      courseEndDate: s.courseEndDate || '',
      tuitionFee: s.tuitionFee != null ? String(s.tuitionFee) : '',
      initialDeposit: s.initialDeposit != null ? String(s.initialDeposit) : '',
      scholarship: s.scholarship != null ? String(s.scholarship) : '',
      offerStatus: s.offerStatus || 'Conditional Offer',
      offerDate: s.offerDate || '',
      coeNumber: s.coeNumber || '',
      coeStatus: s.coeStatus
        ? s.coeStatus.toUpperCase() === 'NA'
          ? 'NA'
          : s.coeStatus.charAt(0).toUpperCase() + s.coeStatus.slice(1).toLowerCase()
        : 'Pending',
      coeDate: s.coeDate || '',
      paymentStatus: s.paymentStatus
        ? s.paymentStatus.charAt(0).toUpperCase() + s.paymentStatus.slice(1).toLowerCase()
        : 'Pending',
      applicationSentTo: s.applicationSentTo || '',
      applicationReceivedFrom: s.applicationReceivedFrom || '',
      processedBy: s.processedBy || '',
      admissionNotes: s.admissionNotes || '',
    });
    let parsedEdu: { qualification: string; institution: string; graduationYear: string }[] = [];
    if (s.educationHistory) {
      try {
        const arr = JSON.parse(s.educationHistory);
        if (Array.isArray(arr) && arr.length > 0) parsedEdu = arr;
      } catch {}
    }
    if (parsedEdu.length === 0) {
      parsedEdu = [{
        qualification: s.highestQualification || '',
        institution: s.previousInstitution || '',
        graduationYear: s.graduationYear || '',
      }];
    }
    setEducationList(parsedEdu);
    setShowModal(true);
  };

  const sendToMigration = async (s: StudentRow) => {
    if (!confirm(`Send ${s.firstName} ${s.lastName} to Migration?`)) return;
    const res = await fetch('/api/transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction: 'TO_MIGRATION', studentId: s.id }),
    });
    if (res.ok) {
      const d = await res.json();
      alert(`${s.firstName} ${s.lastName} sent to Migration (${d.migrationCase?.caseNumber || 'Created'})!`);
      load(activeTab);
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Could not send to Migration.');
    }
  };

  const saveAdmission = async (forceCreate = false) => {
    const primaryEdu = educationList[0] || { qualification: '', institution: '', graduationYear: '' };
    const payload = {
      ...form,
      highestQualification: primaryEdu.qualification || form.highestQualification,
      previousInstitution: primaryEdu.institution || form.previousInstitution,
      graduationYear: primaryEdu.graduationYear || form.graduationYear,
      educationHistory: educationList,
      scannedDocs,
      forceCreate,
    };
    const res = await fetch(editingId ? `/api/students/${editingId}` : '/api/students', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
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
      setForm(EMPTY_ADMISSION);
      load(activeTab);
    }
  };

  const submitAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAdmission(false);
  };

  const deleteStudent = async (id: string) => {
    if (!confirm('Delete this student record?')) return;
    await fetch(`/api/students/${id}`, { method: 'DELETE' });
    load(activeTab);
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#C59326] uppercase">Admissions &amp; Student Profiles</div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#C59326]" /> Admission ({students.length})
            </h1>
          </div>
          <div className="flex gap-2">
            <a
              href="/api/export?type=students"
              className="border border-[#DDDBDA] bg-white hover:bg-[#F3F3F3] px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export Excel
            </a>
            <button
              type="button"
              onClick={openCreate}
              className="bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> New Student Admission
            </button>
          </div>
        </div>

        {/* 7 Admission Tabs from PDF */}
        <div className="flex flex-wrap gap-1.5">
          {ADMISSION_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition ${
                activeTab === tab
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-[#334155] border-[#DDDBDA] hover:bg-[#F8FAFC]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <MonthFilterBar
          items={students}
          getDate={(s) => s.createdAt}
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
                <th className="p-3">Student Code</th>
                <th className="p-3">Full Name</th>
                <th className="p-3">Provider / Course</th>
                <th className="p-3">Stage</th>
                <th className="p-3">CoE</th>
                <th className="p-3">Payment</th>
                <th className="p-3">Branch</th>
                <th className="p-3">Counsellor</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {paginate(
                students.filter((s) => matchesMonth(s.createdAt, monthFilter)),
                page,
                pageSize
              ).map((s) => (
                <tr key={s.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3 font-mono font-semibold text-[#A67919]">
                    <Link href={`/students/${s.id}`} className="hover:underline">
                      {s.studentCode}
                    </Link>
                  </td>
                  <td className="p-3 font-bold text-[#0F172A]">
                    <Link href={`/students/${s.id}`} className="hover:underline">
                      {s.firstName} {s.lastName}
                    </Link>
                    <div className="text-[11px] font-normal text-slate-500 mt-0.5 flex items-center">
                      <span>{s.phone}</span>
                      <QuickContactActions phone={s.phone} clientName={`${s.firstName} ${s.lastName}`} studentId={s.id} />
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold">{s.courseName || '--'}</div>
                    <div className="text-slate-400">{s.collegeProvider || '--'}</div>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-[10px]">
                      {s.admissionStatus}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                      {s.coeStatus}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      {s.paymentStatus}
                    </span>
                  </td>
                  <td className="p-3">{s.branch.code}</td>
                  <td className="p-3">{s.counsellor?.name || '--'}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => sendToMigration(s)}
                        title="1-Click Send to Migration"
                        className="text-[#5867E8] hover:bg-indigo-50 px-1.5 py-1 rounded text-[10px] font-semibold inline-flex items-center gap-1 border border-indigo-200"
                      >
                        <Plane className="w-3 h-3" /> Migration
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        title="Edit Student"
                        className="text-[#0176D3] hover:bg-sky-50 p-1.5 rounded"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStudent(s.id)}
                        title="Delete Student"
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
          total={students.filter((s) => matchesMonth(s.createdAt, monthFilter)).length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />

        {/* 41-Field New Student Admission Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form
              onSubmit={submitAdmission}
              className="bg-white rounded-xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-[#C59326]">
                <h2 className="text-base font-bold">
                  {editingId ? 'Edit Student Admission' : 'New Student Admission Form (41 Fields — Only First & Last Name Required)'}
                </h2>
                <button type="button" onClick={() => setShowModal(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <DuplicateWarningBanner
                matches={dupMatches}
                onForceSave={() => saveAdmission(true)}
                onDismiss={() => setDupMatches([])}
              />

              <div className="p-5 overflow-y-auto space-y-6 text-xs">
                <AiDocAutoFill
                  onExtracted={(d, docs) => {
                    if (docs && docs.length > 0) setScannedDocs((prev) => [...prev, ...docs]);
                    setForm((f) => ({
                      ...f,
                      ...(d.firstName ? { firstName: d.firstName } : {}),
                      ...(d.lastName ? { lastName: d.lastName } : {}),
                      ...(d.dob ? { dob: d.dob } : {}),
                      ...(d.gender ? { gender: d.gender } : {}),
                      ...(d.nationality ? { nationality: d.nationality } : {}),
                      ...(d.passportNumber ? { passportNumber: d.passportNumber } : {}),
                      ...(d.abnNumber ? { abnNumber: d.abnNumber } : {}),
                      ...(d.usiNumber ? { usiNumber: d.usiNumber } : {}),
                      ...(d.email ? { email: d.email } : {}),
                      ...(d.phone ? { phone: d.phone } : {}),
                      ...(d.streetAddress ? { streetAddress: d.streetAddress } : {}),
                      ...(d.suburb ? { city: d.suburb } : {}),
                      ...(d.state ? { state: d.state } : {}),
                      ...(d.postcode ? { postcode: d.postcode } : {}),
                      ...(d.currentVisa ? { currentVisa: d.currentVisa } : {}),
                      ...(d.visaGrantDate ? { visaGrantDate: d.visaGrantDate } : {}),
                      ...(d.visaExpiry ? { visaExpiry: d.visaExpiry } : {}),
                      ...(d.englishTestType ? { englishTestType: d.englishTestType } : {}),
                      ...(d.overallScore ? { overallScore: d.overallScore } : {}),
                      ...(d.listeningScore ? { listeningScore: d.listeningScore } : {}),
                      ...(d.readingScore ? { readingScore: d.readingScore } : {}),
                      ...(d.writingScore ? { writingScore: d.writingScore } : {}),
                      ...(d.speakingScore ? { speakingScore: d.speakingScore } : {}),
                      ...(d.englishTestDate ? { englishTestDate: d.englishTestDate } : {}),
                      ...(d.collegeProvider ? { collegeProvider: d.collegeProvider } : {}),
                      ...(d.courseName ? { courseName: d.courseName } : {}),
                      ...(d.campusLocation ? { campusLocation: d.campusLocation } : {}),
                      ...(d.intakeLabel ? { intakeLabel: d.intakeLabel } : {}),
                      ...(d.courseStartDate ? { courseStartDate: d.courseStartDate } : {}),
                      ...(d.courseEndDate ? { courseEndDate: d.courseEndDate } : {}),
                      ...(d.coeNumber ? { coeNumber: d.coeNumber, coeStatus: 'Received' } : {}),
                      ...(d.coeDate ? { coeDate: d.coeDate } : {}),
                      ...(d.tuitionFee ? { tuitionFee: d.tuitionFee } : {}),
                      ...(d.initialDeposit ? { initialDeposit: d.initialDeposit } : {}),
                    }));
                    if (Array.isArray(d.educations) && d.educations.length > 0) {
                      setEducationList(
                        d.educations.map((ed) => ({
                          qualification: ed.qualification || '',
                          institution: ed.institution || '',
                          graduationYear: ed.graduationYear || '',
                        }))
                      );
                    } else if (d.highestQualification || d.institution || d.graduationYear) {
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
                {/* Section 1: Basic Information (11) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    1. Basic Information (11)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">First Name *</label><input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Last Name *</label><input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Date of Birth</label><input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Gender</label><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Marital Status</label><select value={form.maritalStatus} onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{MARITAL_STATUSES_ADMISSION.map((m) => <option key={m}>{m}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Nationality</label><input value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Passport Number</label><input value={form.passportNumber} onChange={(e) => setForm({ ...form, passportNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Email Address</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Mobile Number</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">WhatsApp Number</label><input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    {!editingId && (
                      <div><label className="font-semibold block mb-1">ABN Number (ABN No)</label><input placeholder="e.g. 51 824 753 556" value={form.abnNumber} onChange={(e) => setForm({ ...form, abnNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    )}
                    <div><label className="font-semibold block mb-1">USI Number</label><input value={form.usiNumber} onChange={(e) => setForm({ ...form, usiNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Emergency Contact Name</label><input value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Emergency Contact Phone</label><input value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Emergency Contact Relation</label><input value={form.emergencyContactRelation} onChange={(e) => setForm({ ...form, emergencyContactRelation: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Brought In By (Optional)</label><select value={form.broughtInBy} onChange={(e) => setForm({ ...form, broughtInBy: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2"><option value="">-- Select --</option>{BROUGHT_IN_BY_OPTIONS.map((b) => <option key={b}>{b}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Street Address</label><input value={form.streetAddress} onChange={(e) => setForm({ ...form, streetAddress: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">City</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">State</label><input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Postcode</label><input value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* Section 2: Academic Background & English Proficiency (11) */}
                <div>
                  <div className="flex items-center justify-between border-b border-[#D4A843]/40 pb-1 mb-3">
                    <h3 className="font-bold text-sm text-[#A67919]">
                      2. Educational Information &amp; English Proficiency
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEducationList((prev) => [...prev, { qualification: '', institution: '', graduationYear: '' }])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#FEF3C7] text-[#92400E] border border-[#D4A843]/50 rounded-md hover:bg-[#FDE68A]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Education
                    </button>
                  </div>

                  <div className="space-y-3 mb-4">
                    {educationList.map((edu, idx) => (
                      <div key={idx} className="p-3 rounded-lg border border-[#DDDBDA] bg-[#F8FAFC]">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-bold text-[11px] text-[#0F172A]">Education {idx + 1}</span>
                          {educationList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setEducationList((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-[11px] text-red-600 hover:underline font-semibold"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="font-semibold block mb-1">Highest Qualification</label>
                            <input
                              placeholder="e.g. Bachelor's / Master's / Diploma / Custom"
                              value={edu.qualification}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEducationList((prev) => prev.map((item, i) => (i === idx ? { ...item, qualification: val } : item)));
                              }}
                              className="w-full border border-[#DDDBDA] rounded p-2 bg-white"
                            />
                          </div>
                          <div>
                            <label className="font-semibold block mb-1">Institution</label>
                            <input
                              placeholder="University / College"
                              value={edu.institution}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEducationList((prev) => prev.map((item, i) => (i === idx ? { ...item, institution: val } : item)));
                              }}
                              className="w-full border border-[#DDDBDA] rounded p-2 bg-white"
                            />
                          </div>
                          <div>
                            <label className="font-semibold block mb-1">Graduation Year</label>
                            <input
                              placeholder="e.g. 2024"
                              value={edu.graduationYear}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEducationList((prev) => prev.map((item, i) => (i === idx ? { ...item, graduationYear: val } : item)));
                              }}
                              className="w-full border border-[#DDDBDA] rounded p-2 bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">GPA / Percentage</label><input value={form.gpaPercentage} onChange={(e) => setForm({ ...form, gpaPercentage: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">English Test Type</label><select value={form.englishTestType} onChange={(e) => setForm({ ...form, englishTestType: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{ENGLISH_TEST_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Overall Score</label><input value={form.overallScore} onChange={(e) => setForm({ ...form, overallScore: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Listening</label><input value={form.listeningScore} onChange={(e) => setForm({ ...form, listeningScore: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Reading</label><input value={form.readingScore} onChange={(e) => setForm({ ...form, readingScore: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Writing</label><input value={form.writingScore} onChange={(e) => setForm({ ...form, writingScore: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Speaking</label><input value={form.speakingScore} onChange={(e) => setForm({ ...form, speakingScore: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Test Date</label><input type="date" value={form.englishTestDate} onChange={(e) => setForm({ ...form, englishTestDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* Section 2b: Visa & Compliance Information */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    Visa &amp; Compliance Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div><label className="font-semibold block mb-1">Visa Subclass / Type</label><input placeholder="e.g. 500, 485, 600" value={form.currentVisa} onChange={(e) => setForm({ ...form, currentVisa: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Visa Granted Date</label><input type="date" value={form.visaGrantDate} onChange={(e) => setForm({ ...form, visaGrantDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Visa Expiry Date</label><input type="date" value={form.visaExpiry} onChange={(e) => setForm({ ...form, visaExpiry: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* Section 3: Course & Provider Details (14) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    3. Course &amp; Provider Details (14)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">College / Provider</label><input value={form.collegeProvider} onChange={(e) => setForm({ ...form, collegeProvider: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Course</label><input value={form.courseName} onChange={(e) => setForm({ ...form, courseName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Campus Location</label><input value={form.campusLocation} onChange={(e) => setForm({ ...form, campusLocation: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Intake</label><input placeholder="e.g. FEB 2027" value={form.intakeLabel} onChange={(e) => setForm({ ...form, intakeLabel: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Course Start Date</label><input type="date" value={form.courseStartDate} onChange={(e) => setForm({ ...form, courseStartDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Course End Date</label><input type="date" value={form.courseEndDate} onChange={(e) => setForm({ ...form, courseEndDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Tuition Fee ($)</label><input type="number" value={form.tuitionFee} onChange={(e) => setForm({ ...form, tuitionFee: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Initial Deposit ($)</label><input type="number" value={form.initialDeposit} onChange={(e) => setForm({ ...form, initialDeposit: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Scholarship ($)</label><input type="number" value={form.scholarship} onChange={(e) => setForm({ ...form, scholarship: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Offer Status</label><select value={form.offerStatus} onChange={(e) => setForm({ ...form, offerStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{OFFER_STATUSES.map((o) => <option key={o}>{o}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Offer Date</label><input type="date" value={form.offerDate} onChange={(e) => setForm({ ...form, offerDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">COE Number</label><input value={form.coeNumber} onChange={(e) => setForm({ ...form, coeNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">COE Status</label><select value={form.coeStatus} onChange={(e) => setForm({ ...form, coeStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{COE_STATUSES.map((c) => <option key={c}>{c}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">COE Date</label><input type="date" value={form.coeDate} onChange={(e) => setForm({ ...form, coeDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                  </div>
                </div>

                {/* Section 4: Application & Processing Details (5) */}
                <div>
                  <h3 className="font-bold text-sm text-[#A67919] border-b border-[#D4A843]/40 pb-1 mb-3">
                    4. Application &amp; Processing Details (5)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div><label className="font-semibold block mb-1">Payments</label><select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">{PAYMENT_OPTIONS.map((p) => <option key={p}>{p}</option>)}</select></div>
                    <div><label className="font-semibold block mb-1">Payment Method</label><select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2"><option value="">-- Select --</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CASH">Cash</option><option value="SPLIT">Split</option></select></div>
                    <div><label className="font-semibold block mb-1">Payment Date</label><input type="date" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Invoice Number</label><input value={form.invoiceNumber} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">VOE Status</label><input placeholder="e.g. Received / Pending" value={form.voeStatus} onChange={(e) => setForm({ ...form, voeStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Application Sent To</label><input value={form.applicationSentTo} onChange={(e) => setForm({ ...form, applicationSentTo: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Application Received From</label><input value={form.applicationReceivedFrom} onChange={(e) => setForm({ ...form, applicationReceivedFrom: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div><label className="font-semibold block mb-1">Processed By</label><select value={form.processedBy} onChange={(e) => setForm({ ...form, processedBy: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2"><option value="">-- Select --</option>{STAFF_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select></div>
                    <div className="sm:col-span-2 md:col-span-4"><label className="font-semibold block mb-1">Google Drive Link</label><input placeholder="https://drive.google.com/..." value={form.driveLink} onChange={(e) => setForm({ ...form, driveLink: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" /></div>
                    <div className="sm:col-span-2 md:col-span-4">
                      <NotesStreamEditor
                        heading="Notes"
                        value={form.admissionNotes}
                        onSave={(val) => setForm((f) => ({ ...f, admissionNotes: val }))}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-[#DDDBDA] flex justify-end gap-2 bg-[#F8FAFC]">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs border border-[#DDDBDA] rounded-md bg-white">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs bg-[#C59326] hover:bg-[#A67919] text-white font-semibold rounded-md">
                  Save Student Admission
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
