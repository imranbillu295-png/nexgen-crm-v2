'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { LightningShell } from '@/components/LightningShell';
import {
  Search,
  Users,
  GraduationCap,
  Plane,
  Scale,
  Briefcase,
  Award,
  Calendar,
  MessageCircle,
  ExternalLink,
  Trash2,
} from 'lucide-react';

interface SearchResults {
  query: string;
  total: number;
  students: {
    id: string;
    studentCode: string;
    firstName: string;
    lastName: string;
    phone: string;
    coeStatus: string;
    currentVisa: string | null;
    courseName: string | null;
  }[];
  enquiries: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    source: string;
    status: string;
    interestedIn: string;
    visaSubclass: string | null;
  }[];
  migrations: {
    id: string;
    caseNumber: string;
    visaSubclass: string;
    stage: string;
    firstName: string | null;
    lastName: string | null;
    mobile: string | null;
    student: { id: string; firstName: string; lastName: string; phone: string };
  }[];
  arts: {
    id: string;
    tribunalRef: string;
    stage: string;
    visaRefused: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    student: { id: string; firstName: string; lastName: string; phone: string };
  }[];
  jrps: {
    id: string;
    traRef: string;
    occupation: string;
    currentStep: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    student: { id: string; firstName: string; lastName: string; phone: string };
  }[];
  skills: {
    id: string;
    authority: string;
    occupation: string;
    status: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    student: { id: string; firstName: string; lastName: string; phone: string };
  }[];
  appointments: {
    id: string;
    clientName: string;
    clientPhone: string;
    mode: string;
    scheduledAt: string;
    staffName: string;
    status: string;
  }[];
  whatsappQueries: {
    id: string;
    clientName: string;
    phone: string;
    queryText: string;
    status: string;
  }[];
}

function SearchContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get('q') || '';
  const [data, setData] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchResults = () => {
    if (!q.trim()) {
      setData(null);
      return;
    }
    setLoading(true);
    fetch(`/api/search?q=${encodeURIComponent(q.trim())}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchResults();
  }, [q]);

  const deleteDuplicateStudent = async (id: string, name: string) => {
    if (!confirm(`Delete duplicate student "${name}"?`)) return;
    const res = await fetch(`/api/students/${id}`, { method: 'DELETE' });
    if (res.ok) {
      fetchResults();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Only Admin or Branch Manager can delete students.');
    }
  };

  const deleteDuplicateEnquiry = async (id: string, name: string) => {
    if (!confirm(`Delete duplicate enquiry "${name}"?`)) return;
    const res = await fetch(`/api/enquiries/${id}`, { method: 'DELETE' });
    if (res.ok) {
      fetchResults();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Only Admin or Branch Manager can delete enquiries.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold text-[#C59326] uppercase tracking-wider">
            Global Omnichannel Search
          </div>
          <h1 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
            <Search className="w-5 h-5 text-[#C59326]" />
            {q ? `Results for "${q}"` : 'Search across entire CRM'}
          </h1>
        </div>
        {data && (
          <span className="px-3 py-1 rounded-full bg-[#0F172A] text-white text-xs font-bold">
            {data.total} {data.total === 1 ? 'Match' : 'Matches'}
          </span>
        )}
      </div>

      {loading && (
        <div className="bg-white border border-[#DDDBDA] rounded-xl p-8 text-center text-xs text-slate-500">
          Searching Students, Enquiries, Migration, ART, JRP, Skills, Appointments...
        </div>
      )}

      {!loading && data && data.total === 0 && (
        <div className="bg-white border border-[#DDDBDA] rounded-xl p-8 text-center text-xs text-slate-500">
          No records found matching <strong>&ldquo;{q}&rdquo;</strong> across any CRM module.
        </div>
      )}

      {!loading && data && data.total > 0 && (
        <div className="grid gap-4">
          {data.students.length > 0 && (
            <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-emerald-600" /> Students &amp; Admissions ({data.students.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {data.students.map((s) => (
                  <div
                    key={s.id}
                    className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 hover:bg-[#F8FAFC] rounded-lg transition text-xs"
                  >
                    <Link href={`/students/${s.id}`} className="flex-1 min-w-0">
                      <span className="font-bold text-[#0F172A] hover:underline">{s.firstName} {s.lastName}</span>{' '}
                      <span className="text-slate-400">({s.studentCode})</span>
                      <div className="text-slate-600">{s.phone} {s.courseName ? `• ${s.courseName}` : ''}</div>
                    </Link>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">CoE: {s.coeStatus}</span>
                      <Link href={`/students/${s.id}`} title="Open Profile" className="text-[#C59326] p-1">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => deleteDuplicateStudent(s.id, `${s.firstName} ${s.lastName}`)}
                        title="Delete Duplicate Student"
                        className="text-red-600 hover:bg-red-50 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.enquiries.length > 0 && (
            <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#0176D3]" /> Enquiries ({data.enquiries.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {data.enquiries.map((e) => (
                  <div
                    key={e.id}
                    className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 hover:bg-[#F8FAFC] rounded-lg transition text-xs"
                  >
                    <Link href={`/enquiries?highlight=${e.id}`} className="flex-1 min-w-0">
                      <span className="font-bold text-[#0F172A] hover:underline">{e.firstName} {e.lastName}</span>
                      <div className="text-slate-600">{e.phone} • {e.interestedIn} {e.visaSubclass ? `(${e.visaSubclass})` : ''}</div>
                    </Link>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-sky-50 text-[#0176D3] font-semibold">{e.status}</span>
                      <button
                        type="button"
                        onClick={() => deleteDuplicateEnquiry(e.id, `${e.firstName} ${e.lastName}`)}
                        title="Delete Duplicate Enquiry"
                        className="text-red-600 hover:bg-red-50 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.migrations.length > 0 && (
            <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Plane className="w-4 h-4 text-indigo-600" /> Migration Cases ({data.migrations.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {data.migrations.map((m) => (
                  <Link
                    key={m.id}
                    href={`/migration?highlight=${m.id}`}
                    className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 hover:bg-[#F8FAFC] rounded-lg transition text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#0F172A]">
                        {m.firstName || m.student.firstName} {m.lastName || m.student.lastName}
                      </span>{' '}
                      <span className="text-slate-400">({m.caseNumber})</span>
                      <div className="text-slate-600">{m.mobile || m.student.phone} • Subclass {m.visaSubclass}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">{m.stage}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {data.arts.length > 0 && (
            <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-[#C59326]" /> ART Appeals ({data.arts.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {data.arts.map((a) => (
                  <Link
                    key={a.id}
                    href={`/art?highlight=${a.id}`}
                    className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 hover:bg-[#F8FAFC] rounded-lg transition text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#0F172A]">
                        {a.firstName || a.student.firstName} {a.lastName || a.student.lastName}
                      </span>{' '}
                      <span className="text-slate-400">({a.tribunalRef})</span>
                      <div className="text-slate-600">{a.phone || a.student.phone} • {a.visaRefused}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">{a.stage}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {data.jrps.length > 0 && (
            <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-[#0176D3]" /> TRA JRP Cases ({data.jrps.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {data.jrps.map((j) => (
                  <Link
                    key={j.id}
                    href={`/jrp?highlight=${j.id}`}
                    className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 hover:bg-[#F8FAFC] rounded-lg transition text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#0F172A]">
                        {j.firstName || j.student.firstName} {j.lastName || j.student.lastName}
                      </span>{' '}
                      <span className="text-slate-400">({j.traRef})</span>
                      <div className="text-slate-600">{j.phone || j.student.phone} • {j.occupation}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{j.currentStep}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {data.skills.length > 0 && (
            <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#C59326]" /> Skills Assessments ({data.skills.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {data.skills.map((s) => (
                  <Link
                    key={s.id}
                    href={`/skills-assessment?highlight=${s.id}`}
                    className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 hover:bg-[#F8FAFC] rounded-lg transition text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#0F172A]">
                        {s.firstName || s.student.firstName} {s.lastName || s.student.lastName}
                      </span>
                      <div className="text-slate-600">{s.phone || s.student.phone} • {s.authority} ({s.occupation})</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{s.status}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {data.appointments.length > 0 && (
            <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-600" /> Appointments ({data.appointments.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {data.appointments.map((a) => (
                  <Link
                    key={a.id}
                    href={`/appointments?highlight=${a.id}`}
                    className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 hover:bg-[#F8FAFC] rounded-lg transition text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#0F172A]">{a.clientName}</span>
                      <div className="text-slate-600">{a.clientPhone} • {a.staffName} ({a.mode})</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{a.status}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {data.whatsappQueries.length > 0 && (
            <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm space-y-2">
              <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-emerald-600" /> WhatsApp Queries ({data.whatsappQueries.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {data.whatsappQueries.map((w) => (
                  <div key={w.id} className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-[#0F172A]">{w.clientName}</span>
                      <div className="text-slate-600">{w.phone} — {w.queryText}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">{w.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function GlobalSearchPage() {
  return (
    <LightningShell>
      <Suspense fallback={<div className="p-6 text-xs text-slate-500">Searching CRM...</div>}>
        <SearchContent />
      </Suspense>
    </LightningShell>
  );
}
