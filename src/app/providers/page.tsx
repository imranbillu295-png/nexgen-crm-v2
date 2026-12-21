import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Building2 } from 'lucide-react';
import { ServerPaginationLinks } from '@/components/ServerPaginationLinks';

export default async function ProvidersPage({ searchParams }: { searchParams?: { page?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const page = Math.max(1, Number(searchParams?.page || 1));

  const providers = await prisma.provider.findMany({
    include: { _count: { select: { courses: true, applications: true } } },
    orderBy: { name: 'asc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Partner Directory</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#0176D3]" /> Universities &amp; Colleges ({providers.length})
          </h1>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {providers.slice((page - 1) * 15, page * 15).map((p) => (
            <div key={p.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2">
              <div className="font-bold text-sm text-[#032D60]">{p.name}</div>
              <div className="text-xs text-slate-500">
                CRICOS: {p.cricos || '--'} • {p.city}, {p.state}
              </div>
              <div className="text-xs pt-2 border-t border-[#F3F3F3] flex justify-between">
                <span>Courses: <strong>{p._count.courses}</strong></span>
                <span>Applications: <strong>{p._count.applications}</strong></span>
              </div>
            </div>
          ))}
        </div>
        <ServerPaginationLinks total={providers.length} page={page} pageSize={15} basePath="/providers" />
      </div>
    </LightningShell>
  );
}
