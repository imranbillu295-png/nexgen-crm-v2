'use client';

import { LightningShell } from '@/components/LightningShell';
import { SalesPath } from '@/components/SalesPath';
import { NotesStreamEditor } from '@/components/NotesStreamEditor';
import { AiDocAutoFill } from '@/components/AiDocAutoFill';
import { QuickContactActions } from '@/components/QuickContactActions';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { FileText, Link2, CheckSquare, GraduationCap, Send, ExternalLink, Pencil, Check, X, Plus, UploadCloud, Loader2 } from 'lucide-react';

interface StudentDetail {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  dob?: string | null;
  nationality: string | null;
  passportNumber: string | null;
  passportExpiry?: string | null;
  abnNumber?: string | null;
  usiNumber?: string | null;
  currentVisa: string | null;
  visaGrantDate?: string | null;
  visaExpiry: string | null;
  collegeProvider?: string | null;
  courseName?: string | null;
  driveLink?: string | null;
  onshoreStatus: string;
  paymentStatus: string;
  coeStatus: string;
  admissionNotes: string | null;
  branch: { name: string; code: string };
  counsellor: { name: string } | null;
  counsellingNotes: { id: string; author: string; content: string; createdAt: string }[];
  applications: {
    id: string;
    offerStatus: string;
    coeStatus: string;
    tuitionStatus: string;
    provider: { name: string };
    course: { name: string };
  }[];
  documents: { id: string; category: string; fileName: string; fileUrl: string; uploadedBy: string }[];
  uploadTokens: { id: string; token: string }[];
  tasks: { id: string; title: string; priority: string; status: string }[];
}

export default function StudentWorkspacePage() {
  const params = useParams<{ id: string }>();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [notifyStatus, setNotifyStatus] = useState<string | null>(null);
  const [notifying, setNotifying] = useState(false);
  const [replyChannel, setReplyChannel] = useState<'WHATSAPP' | 'EMAIL'>('WHATSAPP');
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [docCategory, setDocCategory] = useState('PASSPORT');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docUploadError, setDocUploadError] = useState('');
  const [docUploadSuccess, setDocUploadSuccess] = useState('');
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const [showAddApp, setShowAddApp] = useState(false);
  const [savingApp, setSavingApp] = useState(false);
  const [appForm, setAppForm] = useState({
    providerName: '',
    courseName: '',
    intakeLabel: '',
    offerStatus: 'APPLIED',
    coeStatus: 'PENDING',
    tuitionStatus: 'PENDING',
    referenceNo: '',
  });
  const [profileForm, setProfileForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    dob: '',
    nationality: '',
    passportNumber: '',
    passportExpiry: '',
    abnNumber: '',
    usiNumber: '',
    currentVisa: '',
    visaGrantDate: '',
    visaExpiry: '',
    collegeProvider: '',
    courseName: '',
    driveLink: '',
    paymentStatus: 'PENDING',
  });

  const load = async () => {
    const res = await fetch(`/api/students/${params.id}`);
    if (res.ok) {
      const data: StudentDetail = await res.json();
      setStudent(data);
      setProfileForm({
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        phone: data.phone || '',
        email: data.email || '',
        dob: data.dob || '',
        nationality: data.nationality || '',
        passportNumber: data.passportNumber || '',
        passportExpiry: data.passportExpiry || '',
        abnNumber: data.abnNumber || '',
        usiNumber: data.usiNumber || '',
        currentVisa: data.currentVisa || '',
        visaGrantDate: data.visaGrantDate || '',
        visaExpiry: data.visaExpiry || '',
        collegeProvider: data.collegeProvider || '',
        courseName: data.courseName || '',
        driveLink: data.driveLink || '',
        paymentStatus: data.paymentStatus || 'PENDING',
      });
    }
  };

  const saveProfileEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch(`/api/students/${params.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileForm),
      });
      if (res.ok) {
        setEditingProfile(false);
        load();
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const addApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingApp(true);
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: params.id, ...appForm }),
      });
      if (res.ok) {
        setShowAddApp(false);
        setAppForm({
          providerName: '',
          courseName: '',
          intakeLabel: '',
          offerStatus: 'APPLIED',
          coeStatus: 'PENDING',
          tuitionStatus: 'PENDING',
          referenceNo: '',
        });
        load();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not add application');
      }
    } finally {
      setSavingApp(false);
    }
  };

  useEffect(() => {
    load();
  }, [params.id]);

  const saveNotesBlock = async (admissionNotes: string) => {
    await fetch(`/api/students/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ admissionNotes }),
    });
    load();
  };

  const generateUploadLink = async () => {
    const res = await fetch(`/api/students/${params.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'GENERATE_UPLOAD_TOKEN' }),
    });
    if (res.ok) {
      const data = await res.json();
      setGeneratedLink(`${window.location.origin}/upload/${data.token}`);
      load();
    }
  };

  const renameDocument = async (docId: string, currentName: string) => {
    const nextName = window.prompt('Enter new document name:', currentName);
    if (!nextName || !nextName.trim() || nextName.trim() === currentName) return;
    const res = await fetch(`/api/documents/${docId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: nextName.trim() }),
    });
    if (res.ok) load();
  };

  const deleteDocument = async (docId: string, fileName: string) => {
    if (!confirm(`Delete document "${fileName}"?`)) return;
    const res = await fetch(`/api/documents/${docId}`, { method: 'DELETE' });
    if (res.ok) load();
  };

  const updateCoe = async (coeStatus: string) => {
    await fetch(`/api/students/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coeStatus }),
    });
    load();
  };

  const sendQuickNotify = async (template: 'UPLOAD_LINK' | 'COE_UPDATE' | 'VISA_REMINDER' | 'STATUS_PORTAL') => {
    setNotifying(true);
    setNotifyStatus(null);
    try {
      const res = await fetch(`/api/students/${params.id}/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.link) setGeneratedLink(data.link);
        setNotifyStatus(`Sent ${template.replace('_', ' ')} via WhatsApp & Email!`);
        load();
      } else {
        setNotifyStatus(data.error || 'Failed to send notification');
      }
    } finally {
      setNotifying(false);
    }
  };

  const sendCustomReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !replyText.trim()) return;
    setSendingReply(true);
    setNotifyStatus(null);
    try {
      const res = await fetch('/api/communications/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.id,
          channel: replyChannel,
          phone: student.phone,
          email: student.email,
          subject: `Update from NexGen Consultants — ${student.firstName}`,
          message: replyText,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        if (replyChannel === 'WHATSAPP' && d.whatsappUrl) {
          window.open(d.whatsappUrl, '_blank', 'noopener,noreferrer');
        }
        setNotifyStatus(`Sent via ${replyChannel} & logged!`);
        setReplyText('');
        load();
      } else {
        setNotifyStatus(d.error || 'Could not send reply.');
      }
    } finally {
      setSendingReply(false);
    }
  };

  const fillAiDraft = () => {
    if (!student) return;
    setReplyText(
      `Hi ${student.firstName}, following up from NexGen Consultants regarding your ${student.courseName || `Subclass ${student.currentVisa || '500'}`} application (CoE: ${student.coeStatus}). Please let us know if you have any questions or pending documents.`
    );
  };

  if (!student) {
    return (
      <LightningShell>
        <div className="p-8 text-sm text-slate-500">Loading Lightning Student Workspace...</div>
      </LightningShell>
    );
  }

  return (
    <LightningShell>
      <div className="space-y-4">
        {/* Salesforce Highlights Panel */}
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#0176D3] text-white flex items-center justify-center">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#0176D3]">
                STUDENT RECORD • {student.studentCode}
              </div>
              <h1 className="text-xl font-bold text-[#181818]">
                {student.firstName} {student.lastName}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-xs">
            <div>
              <div className="text-slate-400">Visa</div>
              <div className="font-bold">Subclass {student.currentVisa || '--'} ({student.onshoreStatus})</div>
            </div>
            <div>
              <div className="text-slate-400">CoE Status</div>
              <div className="font-bold">{student.coeStatus}</div>
            </div>
            <div>
              <div className="text-slate-400">Payment</div>
              <div className="font-bold">{student.paymentStatus}</div>
            </div>
            <div>
              <div className="text-slate-400">Branch</div>
              <div className="font-bold">{student.branch.name}</div>
            </div>
          </div>
        </div>

        {/* Sales Path */}
        <SalesPath
          stages={['PENDING', 'RECEIVED', 'NA']}
          currentStage={student.coeStatus}
          onSelectStage={updateCoe}
        />

        {/* 3-Column Salesforce Lightning Record Workspace */}
        <div className="grid lg:grid-cols-12 gap-4">
          {/* Left Column: Details */}
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-[#F3F3F3] pb-2">
                <h3 className="font-bold text-sm text-[#032D60]">
                  Profile &amp; Passport
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingProfile((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-sky-50 text-[#0176D3] hover:bg-sky-100 font-semibold text-[11px]"
                >
                  {editingProfile ? <><X className="w-3 h-3" /> Cancel</> : <><Pencil className="w-3 h-3" /> Edit</>}
                </button>
              </div>
              {editingProfile ? (
                <form onSubmit={saveProfileEdits} className="space-y-2">
                  <AiDocAutoFill
                    studentId={student.id}
                    onExtracted={(d, docs) => {
                      if (docs && docs.length > 0) load();
                      setProfileForm((f) => ({
                        ...f,
                        ...(d.firstName ? { firstName: d.firstName } : {}),
                        ...(d.lastName ? { lastName: d.lastName } : {}),
                        ...(d.phone ? { phone: d.phone } : {}),
                        ...(d.email ? { email: d.email } : {}),
                        ...(d.dob ? { dob: d.dob } : {}),
                        ...(d.nationality ? { nationality: d.nationality } : {}),
                        ...(d.passportNumber ? { passportNumber: d.passportNumber } : {}),
                        ...(d.passportExpiry ? { passportExpiry: d.passportExpiry } : {}),
                        ...(d.currentVisa ? { currentVisa: d.currentVisa } : {}),
                        ...(d.visaGrantDate ? { visaGrantDate: d.visaGrantDate } : {}),
                        ...(d.visaExpiry ? { visaExpiry: d.visaExpiry } : {}),
                        ...(d.usiNumber ? { usiNumber: d.usiNumber } : {}),
                        ...(d.collegeProvider ? { collegeProvider: d.collegeProvider } : {}),
                        ...(d.courseName ? { courseName: d.courseName } : {}),
                      }));
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[10px] text-slate-500 block">First Name</label><input required value={profileForm.firstName} onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                    <div><label className="text-[10px] text-slate-500 block">Last Name</label><input value={profileForm.lastName} onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  </div>
                  <div><label className="text-[10px] text-slate-500 block">Phone</label><input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  <div><label className="text-[10px] text-slate-500 block">Email</label><input type="email" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[10px] text-slate-500 block">Nationality</label><input value={profileForm.nationality} onChange={(e) => setProfileForm({ ...profileForm, nationality: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                    <div><label className="text-[10px] text-slate-500 block">DOB</label><input type="date" value={profileForm.dob} onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[10px] text-slate-500 block">Passport #</label><input value={profileForm.passportNumber} onChange={(e) => setProfileForm({ ...profileForm, passportNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                    <div><label className="text-[10px] text-slate-500 block">Passport Expiry</label><input type="date" value={profileForm.passportExpiry} onChange={(e) => setProfileForm({ ...profileForm, passportExpiry: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-[10px] text-slate-500 block">Visa Subclass</label><input placeholder="e.g. 500" value={profileForm.currentVisa} onChange={(e) => setProfileForm({ ...profileForm, currentVisa: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                    <div><label className="text-[10px] text-slate-500 block">Visa Expiry</label><input type="date" value={profileForm.visaExpiry} onChange={(e) => setProfileForm({ ...profileForm, visaExpiry: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  </div>
                  <div><label className="text-[10px] text-slate-500 block">Visa Granted Date</label><input type="date" value={profileForm.visaGrantDate} onChange={(e) => setProfileForm({ ...profileForm, visaGrantDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  <div><label className="text-[10px] text-slate-500 block">USI Number</label><input value={profileForm.usiNumber} onChange={(e) => setProfileForm({ ...profileForm, usiNumber: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  <div><label className="text-[10px] text-slate-500 block">College / Provider</label><input value={profileForm.collegeProvider} onChange={(e) => setProfileForm({ ...profileForm, collegeProvider: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  <div><label className="text-[10px] text-slate-500 block">Course Name</label><input value={profileForm.courseName} onChange={(e) => setProfileForm({ ...profileForm, courseName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  <div><label className="text-[10px] text-slate-500 block">Google Drive Link</label><input value={profileForm.driveLink} onChange={(e) => setProfileForm({ ...profileForm, driveLink: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5" /></div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full bg-[#C59326] hover:bg-[#A67919] text-white font-semibold py-1.5 rounded inline-flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> {savingProfile ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>
              ) : (
                <>
                  <div className="flex items-center">
                    <span className="text-slate-400 mr-1">Phone:</span>
                    <span className="font-semibold">{student.phone}</span>
                    <QuickContactActions phone={student.phone} clientName={`${student.firstName} ${student.lastName}`} studentId={student.id} />
                  </div>
                  <div><span className="text-slate-400">Email:</span> <span className="font-semibold">{student.email || '--'}</span></div>
                  <div><span className="text-slate-400">Nationality:</span> <span className="font-semibold">{student.nationality || '--'}</span></div>
                  <div><span className="text-slate-400">Passport #:</span> <span className="font-semibold">{student.passportNumber || '--'}</span></div>
                  <div><span className="text-slate-400">Passport Expiry:</span> <span className="font-semibold">{student.passportExpiry || '--'}</span></div>
                  <div><span className="text-slate-400">Visa Expiry:</span> <span className="font-semibold">{student.visaExpiry || '--'}</span></div>
                  <div><span className="text-slate-400">USI Number:</span> <span className="font-semibold">{student.usiNumber || '--'}</span></div>
                  <div><span className="text-slate-400">Counsellor:</span> <span className="font-semibold">{student.counsellor?.name || '--'}</span></div>
                  {student.driveLink && (
                    <div>
                      <a href={student.driveLink} target="_blank" rel="noopener noreferrer" className="text-[#0176D3] hover:underline font-semibold inline-flex items-center gap-1">
                        Open Google Drive <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 1-Click WhatsApp & Email + Self-Service Portal */}
            <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
              <h3 className="font-bold text-sm text-[#0F172A] border-b border-[#F3F3F3] pb-2 flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-[#C59326]" /> 1-Click Notify &amp; Portal
              </h3>
              <button
                type="button"
                disabled={notifying}
                onClick={() => sendQuickNotify('UPLOAD_LINK')}
                className="w-full text-left px-3 py-2 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold transition disabled:opacity-50"
              >
                Send Upload Link (WA + Email)
              </button>
              <button
                type="button"
                disabled={notifying}
                onClick={() => sendQuickNotify('COE_UPDATE')}
                className="w-full text-left px-3 py-2 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold transition disabled:opacity-50"
              >
                Send CoE Update (WA + Email)
              </button>
              <button
                type="button"
                disabled={notifying}
                onClick={() => sendQuickNotify('VISA_REMINDER')}
                className="w-full text-left px-3 py-2 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold transition disabled:opacity-50"
              >
                Send Visa Reminder (WA + Email)
              </button>
              <button
                type="button"
                disabled={notifying}
                onClick={() => sendQuickNotify('STATUS_PORTAL')}
                className="w-full text-left px-3 py-2 rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white font-semibold flex items-center justify-between transition disabled:opacity-50"
              >
                <span>Send Status Portal Link</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#FCD34D]" />
              </button>
              {notifyStatus && (
                <div className="p-2 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">
                  {notifyStatus}
                </div>
              )}

              {/* Live 2-Way Reply Box + AI Draft */}
              <form onSubmit={sendCustomReply} className="pt-2 border-t border-[#F3F3F3] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#032D60] text-[11px]">Live Quick Reply</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={fillAiDraft} className="px-1.5 py-0.5 rounded bg-[#FFFBEB] border border-[#D4A843] text-[#92400E] text-[10px] font-semibold">
                      ✨ AI Draft
                    </button>
                    <select value={replyChannel} onChange={(e) => setReplyChannel(e.target.value as 'WHATSAPP' | 'EMAIL')} className="border rounded px-1 py-0.5 text-[10px]">
                      <option value="WHATSAPP">WhatsApp</option>
                      <option value="EMAIL">Email</option>
                    </select>
                  </div>
                </div>
                <textarea
                  rows={2}
                  placeholder={`Write ${replyChannel} message to ${student.firstName}...`}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full border border-[#DDDBDA] rounded p-1.5 text-[11px]"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="w-full bg-[#0176D3] hover:bg-[#015BA3] text-white font-semibold py-1.5 rounded text-[11px] disabled:opacity-50"
                >
                  {sendingReply ? 'Sending...' : `Send ${replyChannel} & Log`}
                </button>
              </form>
            </div>
          </div>

          {/* Center Column: Applications, Documents & Counselling Feed */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[#032D60]">Applications &amp; CoE</h3>
                <button
                  type="button"
                  onClick={() => setShowAddApp((v) => !v)}
                  className="bg-[#C59326] hover:bg-[#A67919] text-white px-2.5 py-1 rounded text-xs font-semibold inline-flex items-center gap-1"
                >
                  {showAddApp ? <><X className="w-3.5 h-3.5" /> Cancel</> : <><Plus className="w-3.5 h-3.5" /> Add Application</>}
                </button>
              </div>
              {showAddApp && (
                <form onSubmit={addApplication} className="p-3 bg-[#F8FAFC] border border-[#DDDBDA] rounded-lg space-y-2 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div><label className="text-[10px] font-semibold text-slate-600 block mb-0.5">College / Provider *</label><input required placeholder="e.g. AIMT, VIT, MIHE" value={appForm.providerName} onChange={(e) => setAppForm({ ...appForm, providerName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white" /></div>
                    <div><label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Course Name *</label><input required placeholder="e.g. Cert III in Carpentry" value={appForm.courseName} onChange={(e) => setAppForm({ ...appForm, courseName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white" /></div>
                    <div><label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Intake</label><input placeholder="e.g. FEB 2027" value={appForm.intakeLabel} onChange={(e) => setAppForm({ ...appForm, intakeLabel: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white" /></div>
                    <div><label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Reference / CoE #</label><input placeholder="Optional Ref #" value={appForm.referenceNo} onChange={(e) => setAppForm({ ...appForm, referenceNo: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white" /></div>
                    <div><label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Offer Status</label><select value={appForm.offerStatus} onChange={(e) => setAppForm({ ...appForm, offerStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white"><option>APPLIED</option><option>CONDITIONAL_OFFER</option><option>FULL_OFFER</option><option>REJECTED</option></select></div>
                    <div><label className="text-[10px] font-semibold text-slate-600 block mb-0.5">CoE Status</label><select value={appForm.coeStatus} onChange={(e) => setAppForm({ ...appForm, coeStatus: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white"><option>PENDING</option><option>RECEIVED</option><option>CANCELLED</option></select></div>
                  </div>
                  <div className="flex justify-end pt-1">
                    <button type="submit" disabled={savingApp} className="bg-[#032D60] hover:bg-[#014486] text-white px-3 py-1.5 rounded font-semibold">
                      {savingApp ? 'Saving...' : 'Save Application & CoE'}
                    </button>
                  </div>
                </form>
              )}
              {student.applications.map((a) => (
                <div key={a.id} className="p-3 bg-[#F8FAFC] border border-[#DDDBDA] rounded-md text-xs flex justify-between">
                  <div>
                    <div className="font-bold">{a.course.name}</div>
                    <div className="text-slate-500">{a.provider.name}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-[#0176D3]">{a.offerStatus}</div>
                    <div className="text-[11px]">CoE: {a.coeStatus}</div>
                  </div>
                </div>
              ))}
              {student.applications.length === 0 && (
                <div className="text-xs text-slate-400">No college applications linked yet.</div>
              )}
            </div>

            <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[#032D60]">Documents &amp; Client Portal</h3>
                <button
                  type="button"
                  onClick={generateUploadLink}
                  className="bg-[#0176D3] text-white px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1"
                >
                  <Link2 className="w-3.5 h-3.5" /> Generate Upload Link
                </button>
              </div>
              {generatedLink && (
                <div className="p-2.5 bg-sky-50 border border-sky-200 rounded text-xs break-all">
                  Shareable Client Upload Link:{' '}
                  <a href={generatedLink} target="_blank" className="font-bold text-[#0176D3] underline">
                    {generatedLink}
                  </a>
                </div>
              )}

              {/* Direct Staff Upload Box */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (uploadingDoc || !docFile) return;
                  setUploadingDoc(true);
                  setDocUploadError('');
                  setDocUploadSuccess('');
                  try {
                    const fd = new FormData();
                    fd.append('file', docFile);
                    fd.append('category', docCategory);
                    const res = await fetch(`/api/students/${params.id}/documents`, {
                      method: 'POST',
                      body: fd,
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      throw new Error(data.error || 'Upload failed. Please try again.');
                    }
                    setDocUploadSuccess(`"${docFile.name}" uploaded successfully.`);
                    setDocFile(null);
                    if (docInputRef.current) docInputRef.current.value = '';
                    await load();
                  } catch (err) {
                    setDocUploadError(err instanceof Error ? err.message : 'Upload failed.');
                  } finally {
                    setUploadingDoc(false);
                  }
                }}
                className="p-3 bg-[#F8FAFC] border border-[#DDDBDA] rounded-lg space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                    <UploadCloud className="w-3.5 h-3.5 text-[#C59326]" /> Upload Document Directly
                  </span>
                  {uploadingDoc && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A67919]">
                      <Loader2 className="w-3 h-3 animate-spin" /> Uploading... Please wait
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <select
                    value={docCategory}
                    disabled={uploadingDoc}
                    onChange={(e) => setDocCategory(e.target.value)}
                    className="sm:col-span-4 border border-[#DDDBDA] rounded p-1.5 bg-white disabled:bg-slate-100"
                  >
                    <option value="PASSPORT">Passport</option>
                    <option value="COE">CoE</option>
                    <option value="TRANSCRIPT">Transcript</option>
                    <option value="VISA">Visa Grant / Notice</option>
                    <option value="ENGLISH">IELTS / PTE</option>
                    <option value="FINANCIAL">Financial Docs</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <input
                    ref={docInputRef}
                    type="file"
                    disabled={uploadingDoc}
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                    onChange={(e) => {
                      setDocUploadError('');
                      setDocUploadSuccess('');
                      setDocFile(e.target.files?.[0] || null);
                    }}
                    className="sm:col-span-5 text-[11px] border border-[#DDDBDA] rounded p-1 bg-white disabled:bg-slate-100 disabled:cursor-not-allowed"
                  />
                  <button
                    type="submit"
                    disabled={uploadingDoc || !docFile}
                    className="sm:col-span-3 bg-[#C59326] hover:bg-[#A67919] disabled:bg-slate-300 text-white font-semibold py-1.5 px-3 rounded inline-flex items-center justify-center gap-1 transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    {uploadingDoc ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading...
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-3.5 h-3.5" /> Upload
                      </>
                    )}
                  </button>
                </div>
                {docUploadError && (
                  <div className="text-[11px] text-red-600 font-medium">{docUploadError}</div>
                )}
                {docUploadSuccess && (
                  <div className="text-[11px] text-emerald-700 font-medium">{docUploadSuccess}</div>
                )}
              </form>
              <div className="space-y-2">
                {student.documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between p-2 border border-[#F3F3F3] rounded text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#0176D3] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{d.fileName}</div>
                        <div className="text-[10px] text-slate-400">{d.category} • By {d.uploadedBy}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {d.fileUrl && (
                        <a
                          href={d.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded bg-sky-50 border border-sky-200 text-[#0176D3] hover:bg-sky-100 font-semibold text-[11px] inline-flex items-center gap-1"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => renameDocument(d.id, d.fileName)}
                        title="Rename Document"
                        className="p-1.5 rounded bg-slate-50 border border-[#DDDBDA] text-slate-600 hover:text-[#0F172A] hover:bg-slate-100"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDocument(d.id, d.fileName)}
                        title="Delete Document"
                        className="p-1.5 rounded bg-red-50 border border-red-200 text-red-600 hover:bg-red-100"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
                {student.documents.length === 0 && (
                  <div className="text-xs text-slate-400">No documents uploaded yet. Use &ldquo;Generate Upload Link&rdquo; above to upload.</div>
                )}
              </div>
            </div>

            <NotesStreamEditor
              heading="Counselling Notes"
              value={student.admissionNotes || ''}
              onSave={saveNotesBlock}
            />
          </div>

          {/* Right Column: Tasks */}
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2.5 text-xs">
              <h3 className="font-bold text-sm text-[#032D60] flex items-center gap-1.5 border-b border-[#F3F3F3] pb-2">
                <CheckSquare className="w-4 h-4 text-[#0176D3]" /> Open Tasks
              </h3>
              {student.tasks.map((t) => (
                <div key={t.id} className="p-2 bg-[#F8FAFC] rounded border border-[#F3F3F3]">
                  <div className="font-semibold">{t.title}</div>
                  <div className="text-[10px] text-slate-500">{t.priority} • {t.status}</div>
                </div>
              ))}
              {student.tasks.length === 0 && (
                <div className="text-slate-400">No tasks linked.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </LightningShell>
  );
}
