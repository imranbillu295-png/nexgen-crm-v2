import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessAudit } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import { ClipboardList } from 'lucide-react';

export default async function AuditPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  if (!canAccessAudit(user)) redirect('/dashboard?error=forbidden');

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Security &amp; Compliance</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[#0176D3]" /> Audit Trail ({logs.length})
          </h1>
        </div>

        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] uppercase text-slate-600">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">User</th>
                <th className="p-3">Action</th>
                <th className="p-3">Entity</th>
                <th className="p-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 text-slate-400 whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="p-3 font-bold text-[#032D60]">{l.userName}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{l.action}</span>
                  </td>
                  <td className="p-3 font-semibold">{l.entity}</td>
                  <td className="p-3">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </LightningShell>
  );
}
