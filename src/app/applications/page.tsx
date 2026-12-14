'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';

interface AppRow {
  id: string;
  offerStatus: string;
  coeStatus: string;
  tuitionStatus: string;
  referenceNo: string | null;
  student: { firstName: string; lastName: string; studentCode: string };
  provider: { name: string };
  course: { name: string };
  intake: { label: string } | null;
}

export default function ApplicationsPage() {
  const [apps, setApps] = useState<AppRow[]>([]);

  const load = async () => {
    const res = await fetch('/api/applications');
    if (res.ok) setApps(await res.json());
  };

  useEffect(() => {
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

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">College Operations</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#0176D3]" /> Applications &amp; CoE Tracker
          </h1>
        </div>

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
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {apps.map((a) => (
                <tr key={a.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3 font-mono font-semibold">{a.referenceNo || '--'}</td>
                  <td className="p-3 font-bold text-[#032D60]">
                    {a.student.firstName} {a.student.lastName}
                  </td>
                  <td className="p-3">
                    <div className="font-semibold">{a.course.name}</div>
                    <div className="text-slate-400">{a.provider.name}</div>
                  </td>
                  <td className="p-3">{a.intake?.label || '--'}</td>
                  <td className="p-3">
                    <select
                      value={a.offerStatus}
                      onChange={(e) => updateApp(a.id, { offerStatus: e.target.value })}
                      className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                    >
                      {['APPLIED', 'CONDITIONAL_OFFER', 'FULL_OFFER', 'REJECTED'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    <select
                      value={a.coeStatus}
                      onChange={(e) => updateApp(a.id, { coeStatus: e.target.value })}
                      className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                    >
                      {['PENDING', 'RECEIVED', 'CANCELLED'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    <select
                      value={a.tuitionStatus}
                      onChange={(e) => updateApp(a.id, { tuitionStatus: e.target.value })}
                      className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                    >
                      {['PENDING', 'PARTIAL', 'PAID'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </LightningShell>
  );
}
