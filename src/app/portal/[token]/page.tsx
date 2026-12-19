'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, GraduationCap, FileText, UploadCloud, Clock, Plane } from 'lucide-react';

interface PortalData {
  token: string;
  expiresAt: string;
  student: {
    studentCode: string;
    firstName: string;
    lastName: string;
    currentVisa: string | null;
    visaExpiry: string | null;
    onshoreStatus: string;
    collegeProvider: string | null;
    courseName: string | null;
    intakeLabel: string | null;
    coeStatus: string;
    coeNumber: string | null;
    admissionStatus: string;
    branch: { name: string };
    counsellor: { name: string } | null;
    applications: {
      id: string;
      offerStatus: string;
      coeStatus: string;
      tuitionStatus: string;
      provider: { name: string };
      course: { name: string };
      intake: { label: string } | null;
    }[];
    documents: { id: string; category: string; fileName: string; createdAt: string }[];
    tasks: { id: string; title: string; dueDate: string; status: string }[];
  };
}

export default function StudentPortalPage() {
  const params = useParams<{ token: string }>();
  const [data, setData] = useState<PortalData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/portal/${params.token}`)
      .then((r) => (r.ok ? r.json() : Promise.reject('Portal link is invalid or expired')))
      .then(setData)
      .catch((e) => setError(String(e)));
  }, [params.token]);

  if (error) {
    return (
      <div className="min-h-screen bg-[#F3F3F3] flex items-center justify-center p-4">
        <div className="bg-white border border-red-200 rounded-xl p-6 max-w-md w-full text-center text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#F3F3F3] flex items-center justify-center p-4 text-xs text-slate-500">
        Loading your Student Status Portal...
      </div>
    );
  }

  const s = data.student;

  return (
    <div className="min-h-screen bg-[#F3F3F3] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Header */}
        <div className="bg-[#0F172A] text-white rounded-xl p-5 border-b-2 border-[#C59326] flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div>
            <div className="text-[11px] font-semibold text-[#FCD34D] uppercase tracking-wider">
              NexGen Student Self-Service Portal • {s.studentCode}
            </div>
            <h1 className="text-xl font-bold mt-0.5">
              Welcome, {s.firstName} {s.lastName}
            </h1>
            <div className="text-xs text-slate-300 mt-1">
              Branch: {s.branch.name} {s.counsellor ? `• Counsellor: ${s.counsellor.name}` : ''}
            </div>
          </div>
          <Link
            href={`/upload/${data.token}`}
            className="bg-[#C59326] hover:bg-[#A67919] text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 transition"
          >
            <UploadCloud className="w-4 h-4" /> Upload Documents
          </Link>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5 text-[#C59326]" /> Admission / CoE
            </div>
            <div className="text-lg font-bold text-[#0F172A] mt-1">{s.coeStatus}</div>
            <div className="text-xs text-slate-500 mt-0.5">
              {s.coeNumber ? `CoE: ${s.coeNumber}` : s.admissionStatus}
            </div>
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <Plane className="w-3.5 h-3.5 text-[#0176D3]" /> Current Visa
            </div>
            <div className="text-lg font-bold text-[#0F172A] mt-1">
              Subclass {s.currentVisa || '--'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Expiry: {s.visaExpiry || 'Not set'} ({s.onshoreStatus})
            </div>
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-emerald-600" /> Documents Uploaded
            </div>
            <div className="text-lg font-bold text-[#0F172A] mt-1">{s.documents.length}</div>
            <div className="text-xs text-slate-500 mt-0.5">Verified &amp; in review</div>
          </div>
        </div>

        {/* Applications */}
        <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2.5">
          <h2 className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#C59326]" /> Applications &amp; Enrolments
          </h2>
          {s.applications.length === 0 ? (
            <div className="text-xs text-slate-500">
              {s.courseName
                ? `${s.courseName} — ${s.collegeProvider || 'Provider'} (${s.intakeLabel || 'Intake TBD'})`
                : 'No college applications recorded yet.'}
            </div>
          ) : (
            s.applications.map((a) => (
              <div key={a.id} className="p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <div className="font-bold text-[#0F172A]">{a.course.name}</div>
                  <div className="text-slate-500">
                    {a.provider.name} {a.intake ? `• ${a.intake.label}` : ''}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-[#C59326]">CoE: {a.coeStatus}</div>
                  <div className="text-slate-500">Offer: {a.offerStatus}</div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pending Action Items & Uploaded Docs */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
            <h2 className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#C59326]" /> Next Steps / Pending Items
            </h2>
            {s.tasks.length === 0 ? (
              <div className="text-xs text-slate-500">No pending action items right now.</div>
            ) : (
              s.tasks.map((t) => (
                <div key={t.id} className="p-2 bg-[#F8FAFC] rounded text-xs border border-slate-100">
                  <div className="font-semibold text-slate-800">{t.title}</div>
                  <div className="text-[11px] text-slate-400">
                    Due: {new Date(t.dueDate).toLocaleDateString('en-AU')}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
            <h2 className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-emerald-600" /> Uploaded Documents
            </h2>
            {s.documents.length === 0 ? (
              <div className="text-xs text-slate-500">No documents uploaded yet.</div>
            ) : (
              s.documents.map((d) => (
                <div key={d.id} className="p-2 bg-[#F8FAFC] rounded text-xs flex justify-between border border-slate-100">
                  <span className="font-semibold text-slate-700 truncate">{d.fileName}</span>
                  <span className="text-[10px] font-bold text-[#0176D3] shrink-0 ml-2">{d.category}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
