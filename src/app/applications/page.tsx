'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { FileText, Trash2 } from 'lucide-react';
import { MonthFilterBar, matchesMonth } from '@/components/MonthFilterBar';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import type { SessionUser } from '@/lib/rbac';

interface AppRow {
  id: string;
  offerStatus: string;
  coeStatus: string;
  tuitionStatus: string;
  referenceNo: string | null;
  createdAt: string;
  studentId?: string;
  student: { id?: string; firstName: string; lastName: string; studentCode: string };
  provider: { name: string };
  course: { name: string };
  intake: { label: string } | null;
}

export default function ApplicationsPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'BRANCH_MANAGER';
  const [apps, setApps] = useState<AppRow[]>([]);
  const [coeFilter, setCoeFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const load = async () => {
    const res = await fetch('/api/applications');
    if (res.ok) setApps(await res.json());
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const coe = params.get('coeStatus');
    const m = params.get('month');
    if (coe) setCoeFilter(coe.toUpperCase());
    if (m) setMonthFilter(m);
    load();
  }, []);

  const updateApp = async (id: string, patch: Partial<AppRow>) => {
    await fetch('/api/applications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    load();
  };

  const deleteApp = async (id: string) => {
    if (!confirm('Delete this application?')) return;
    await fetch(`/api/applications?id=${id}`, { method: 'DELETE' });
    load();
  };

  const filteredApps = apps.filter((a) => {
    if (coeFilter !== 'ALL' && a.coeStatus.toUpperCase() !== coeFilter) return false;
    return matchesMonth(a.createdAt, monthFilter);
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#0176D3] uppercase">College Operations</div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#0176D3]" /> Applications &amp; CoE Tracker ({filteredApps.length})
            </h1>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'PENDING', 'RECEIVED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setCoeFilter(st);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                  coeFilter === st
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-[#DDDBDA] hover:bg-slate-50'
                }`}
              >
                {st === 'ALL' ? 'All CoE' : `CoE: ${st}`}
              </button>
            ))}
          </div>
        </div>

        <MonthFilterBar
          items={apps}
          getDate={(a) => a.createdAt}
          selectedMonth={monthFilter}
          onSelectMonth={(m) => {
            setMonthFilter(m);
            setPage(1);
          }}
        />

        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] uppercase text-slate-600">
              <tr>
                <th className="p-3">Ref #</th>
                <th className="p-3">Student</th>
                <th className="p-3">Provider &amp; Course</th>
                <th className="p-3">Intake</th>
                <th className="p-3">Offer Status</th>
                <th className="p-3">CoE Status</th>
                <th className="p-3">Tuition</th>
                {isAdmin && <th className="p-3">Delete</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {paginate(filteredApps, page, pageSize).map((a) => (
                <tr key={a.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3 font-mono font-semibold">{a.referenceNo || '--'}</td>
                  <td className="p-3 font-bold text-[#032D60]">
                    <Link href={`/students/${a.student.id || a.studentId}`} className="hover:underline text-[#0176D3]">
                      {a.student.firstName} {a.student.lastName}
                    </Link>
                    <div className="text-[10px] font-mono text-slate-400">{a.student.studentCode}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold">{a.course.name}</div>
                    <div className="text-slate-400">{a.provider.name}</div>
                  </td>
                  <td className="p-3">{a.intake?.label || '--'}</td>
                  <td className="p-3">
                    {isAdmin ? (
                      <select
                        value={a.offerStatus}
                        onChange={(e) => updateApp(a.id, { offerStatus: e.target.value })}
                        className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                      >
                        {['APPLIED', 'CONDITIONAL_OFFER', 'FULL_OFFER', 'REJECTED'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                        {a.offerStatus}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {isAdmin ? (
                      <select
                        value={a.coeStatus}
                        onChange={(e) => updateApp(a.id, { coeStatus: e.target.value })}
                        className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                      >
                        {['PENDING', 'RECEIVED', 'CANCELLED'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                        {a.coeStatus}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {isAdmin ? (
                      <select
                        value={a.tuitionStatus}
                        onChange={(e) => updateApp(a.id, { tuitionStatus: e.target.value })}
                        className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                      >
                        {['PENDING', 'PARTIAL', 'PAID'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                        {a.tuitionStatus}
                      </span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => deleteApp(a.id)}
                        title="Delete Application"
                        className="text-red-600 hover:bg-red-50 p-1.5 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={filteredApps.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </LightningShell>
  );
}
