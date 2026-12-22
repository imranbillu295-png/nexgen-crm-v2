'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { Users, GitMerge, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

interface DupStudent {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  courseName: string | null;
  collegeProvider: string | null;
  coeStatus: string;
}

interface DupEnquiry {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  source: string;
  interestedIn: string;
  status: string;
}

export default function DuplicateReviewPage() {
  const [studentGroups, setStudentGroups] = useState<DupStudent[][]>([]);
  const [enquiryGroups, setEnquiryGroups] = useState<DupEnquiry[][]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    const res = await fetch('/api/duplicates/manage');
    if (res.ok) {
      const d = await res.json();
      setStudentGroups(d.studentDuplicates || []);
      setEnquiryGroups(d.enquiryDuplicates || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const mergeRecords = async (type: 'STUDENT' | 'ENQUIRY', primaryId: string, duplicateId: string) => {
    if (!confirm('Merge duplicate record into primary? All applications, docs, tasks, and notes will be preserved.')) return;
    const res = await fetch('/api/duplicates/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MERGE', type, primaryId, duplicateId }),
    });
    if (res.ok) {
      setMsg('Records merged safely and audit-logged.');
      load();
    }
  };

  const keepSeparate = async (type: 'STUDENT' | 'ENQUIRY', id: string) => {
    const res = await fetch('/api/duplicates/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'KEEP_SEPARATE', type, id }),
    });
    if (res.ok) {
      setMsg('Marked as Family / Keep Separate.');
      load();
    }
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#C59326] uppercase">Data Hygiene &amp; Compliance</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-[#C59326]" /> Duplicate Review &amp; Safe Merge
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review matching phone/email records side-by-side. Merge confirmed duplicates (preserving all notes, docs &amp; tasks) or mark family members as Keep Separate.
          </p>
        </div>

        {msg && <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs font-semibold text-emerald-800">{msg}</div>}
        {loading && <div className="text-xs text-slate-500">Scanning CRM for duplicate records...</div>}

        {!loading && studentGroups.length === 0 && enquiryGroups.length === 0 && (
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-6 text-center text-xs text-slate-500">
            No duplicate records found! Your CRM is clean.
          </div>
        )}

        {studentGroups.map((grp, idx) => (
          <div key={idx} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2">
            <div className="text-xs font-bold text-[#032D60]">Student Duplicate Group #{idx + 1} ({grp.length} records)</div>
            <div className="grid md:grid-cols-2 gap-3 text-xs">
              {grp.map((s) => (
                <div key={s.id} className="p-3 rounded border border-[#DDDBDA] bg-[#F8FAFC] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Link href={`/students/${s.id}`} className="font-bold text-[#0176D3] hover:underline">
                      {s.firstName} {s.lastName} ({s.studentCode})
                    </Link>
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 text-[10px] font-semibold">CoE: {s.coeStatus}</span>
                  </div>
                  <div className="text-slate-600">{s.phone} • {s.email || '--'}</div>
                  <div className="text-slate-500">{s.courseName || '--'} • {s.collegeProvider || '--'}</div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {grp.filter((o) => o.id !== s.id).map((other) => (
                      <button
                        key={other.id}
                        type="button"
                        onClick={() => mergeRecords('STUDENT', s.id, other.id)}
                        className="px-2 py-1 rounded bg-[#032D60] text-white text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <GitMerge className="w-3 h-3" /> Keep This &amp; Merge {other.studentCode}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => keepSeparate('STUDENT', s.id)}
                      className="px-2 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-700 text-[10px] font-semibold inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3 h-3" /> Family / Keep Separate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {enquiryGroups.map((grp, idx) => (
          <div key={idx} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2">
            <div className="text-xs font-bold text-[#032D60]">Enquiry Duplicate Group #{idx + 1} ({grp.length} records)</div>
            <div className="grid md:grid-cols-2 gap-3 text-xs">
              {grp.map((e) => (
                <div key={e.id} className="p-3 rounded border border-[#DDDBDA] bg-[#F8FAFC] space-y-1.5">
                  <div className="font-bold text-[#0F172A]">{e.firstName} {e.lastName}</div>
                  <div className="text-slate-600">{e.phone} • {e.email || '--'}</div>
                  <div className="text-slate-500">{e.source} • {e.interestedIn} • {e.status}</div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {grp.filter((o) => o.id !== e.id).map((other) => (
                      <button
                        key={other.id}
                        type="button"
                        onClick={() => mergeRecords('ENQUIRY', e.id, other.id)}
                        className="px-2 py-1 rounded bg-[#032D60] text-white text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <GitMerge className="w-3 h-3" /> Keep This &amp; Merge Other
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => keepSeparate('ENQUIRY', e.id)}
                      className="px-2 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-700 text-[10px] font-semibold inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3 h-3" /> Family / Keep Separate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </LightningShell>
  );
}
