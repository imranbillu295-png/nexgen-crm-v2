import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { GraduationCap, Download } from 'lucide-react';

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const q = searchParams.q?.trim().toUpperCase();
  const students = await prisma.student.findMany({
    where: {
      ...getBranchFilter(user),
      ...(q
        ? {
            OR: [
              { firstName: { contains: q } },
              { lastName: { contains: q } },
              { studentCode: { contains: q } },
              { passportNumber: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      branch: true,
      counsellor: { select: { name: true } },
      _count: { select: { applications: true, documents: true, migrationCases: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#0176D3] uppercase">Admissions &amp; Profiles</div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#0176D3]" /> Students Directory ({students.length})
            </h1>
          </div>
          <a
            href="/api/export?type=students"
            className="border border-[#DDDBDA] bg-white hover:bg-[#F3F3F3] px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Excel
          </a>
        </div>

        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] text-slate-600 uppercase">
              <tr>
                <th className="p-3">Student Code</th>
                <th className="p-3">Full Name</th>
                <th className="p-3">Visa / Status</th>
                <th className="p-3">CoE</th>
                <th className="p-3">Payment</th>
                <th className="p-3">Branch</th>
                <th className="p-3">Counsellor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3 font-mono font-semibold text-[#0176D3]">
                    <Link href={`/students/${s.id}`} className="hover:underline">
                      {s.studentCode}
                    </Link>
                  </td>
                  <td className="p-3 font-bold text-[#032D60]">
                    <Link href={`/students/${s.id}`} className="hover:underline">
                      {s.firstName} {s.lastName}
                    </Link>
                  </td>
                  <td className="p-3">
                    Subclass {s.currentVisa || '--'} • {s.onshoreStatus}
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        s.coeStatus === 'RECEIVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : s.coeStatus === 'PENDING'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {s.coeStatus}
                    </span>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        s.paymentStatus === 'PAID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {s.paymentStatus}
                    </span>
                  </td>
                  <td className="p-3">{s.branch.code}</td>
                  <td className="p-3">{s.counsellor?.name || '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </LightningShell>
  );
}
