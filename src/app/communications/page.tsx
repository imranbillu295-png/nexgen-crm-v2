import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PhoneCall } from 'lucide-react';

export default async function CommunicationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const logs = await prisma.communicationLog.findMany({
    include: { student: true, user: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Omnichannel History</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-[#0176D3]" /> Communication Log ({logs.length})
          </h1>
        </div>
        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm divide-y divide-[#F3F3F3]">
          {logs.map((l) => (
            <div key={l.id} className="p-3 text-xs flex justify-between gap-4">
              <div>
                <div className="font-bold text-[#032D60]">
                  [{l.channel} • {l.direction}] {l.subject || 'LOG ENTRY'}
                </div>
                <div className="text-slate-600 mt-0.5">{l.summary}</div>
                {l.student && (
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Student: {l.student.firstName} {l.student.lastName}
                  </div>
                )}
              </div>
              <div className="text-right text-[11px] text-slate-400 shrink-0">
                <div>{l.user?.name || 'SYSTEM'}</div>
                <div>{new Date(l.createdAt).toLocaleString()}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </LightningShell>
  );
}
