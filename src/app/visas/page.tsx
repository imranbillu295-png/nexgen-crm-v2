import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { ServerPaginationLinks } from '@/components/ServerPaginationLinks';

const SUBCLASSES = ['482', '485', '186', '189', '190', '491', '500', '600', '309/100'];

export default async function VisasPage({ searchParams }: { searchParams?: { page?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const page = Math.max(1, Number(searchParams?.page || 1));

  const visas = await prisma.visaRecord.findMany({
    include: { student: true },
    orderBy: { expiryDate: 'asc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Visa Compliance</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0176D3]" /> Australian Visa Subclass &amp; Expiry Tracker
          </h1>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {SUBCLASSES.map((sc) => (
              <span key={sc} className="text-[11px] font-semibold bg-[#F3F3F3] px-2 py-0.5 rounded">
                Subclass {sc}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] uppercase text-slate-600">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Subclass</th>
                <th className="p-3">Grant #</th>
                <th className="p-3">Grant Date</th>
                <th className="p-3">Expiry Date</th>
                <th className="p-3">Status</th>
                <th className="p-3">Conditions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {visas.slice((page - 1) * 15, page * 15).map((v) => (
                <tr key={v.id}>
                  <td className="p-3 font-bold text-[#032D60]">
                    <Link href={`/students/${v.studentId}`} className="hover:underline text-[#0176D3]">
                      {v.student.firstName} {v.student.lastName}
                    </Link>
                  </td>
                  <td className="p-3 font-semibold">{v.subclass}</td>
                  <td className="p-3 font-mono">{v.grantNumber || '--'}</td>
                  <td className="p-3">{v.grantDate || '--'}</td>
                  <td className="p-3 font-semibold">{v.expiryDate}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      {v.status}
                    </span>
                  </td>
                  <td className="p-3 text-slate-500">{v.conditions || '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ServerPaginationLinks total={visas.length} page={page} pageSize={15} basePath="/visas" />
      </div>
    </LightningShell>
  );
}
