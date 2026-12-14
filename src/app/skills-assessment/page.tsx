import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Award } from 'lucide-react';

export default async function SkillsAssessmentPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const items = await prisma.skillsAssessment.findMany({
    include: { student: true },
    orderBy: { updatedAt: 'desc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">
            TRA • VETASSESS • ACS • Engineers Australia • ANMAC
          </div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Award className="w-5 h-5 text-[#0176D3]" /> Skills Assessments ({items.length})
          </h1>
        </div>

        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] uppercase text-slate-600">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Authority</th>
                <th className="p-3">Occupation (ANZSCO)</th>
                <th className="p-3">Reference #</th>
                <th className="p-3">Status</th>
                <th className="p-3">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {items.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 font-bold text-[#032D60]">
                    {s.student.firstName} {s.student.lastName}
                  </td>
                  <td className="p-3 font-semibold">{s.authority}</td>
                  <td className="p-3">{s.occupation} ({s.anzscoCode || '--'})</td>
                  <td className="p-3 font-mono">{s.referenceNo || '--'}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-sky-100 text-[#0176D3] font-bold text-[10px]">
                      {s.status}
                    </span>
                  </td>
                  <td className="p-3">{s.submittedDate || '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </LightningShell>
  );
}
