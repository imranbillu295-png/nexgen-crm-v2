import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Calendar } from 'lucide-react';
import { ServerPaginationLinks } from '@/components/ServerPaginationLinks';

export default async function IntakesPage({ searchParams }: { searchParams?: { page?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const page = Math.max(1, Number(searchParams?.page || 1));

  const intakes = await prisma.intake.findMany({
    include: { course: { include: { provider: true } } },
    orderBy: { startDate: 'asc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Academic Calendar</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0176D3]" /> Intakes ({intakes.length})
          </h1>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {intakes.slice((page - 1) * 15, page * 15).map((i) => (
            <div key={i.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-1 text-xs">
              <div className="font-bold text-sm text-[#032D60]">{i.label} — {i.course.name}</div>
              <div className="text-slate-500">{i.course.provider.name}</div>
              <div className="pt-2">Start Date: <strong>{i.startDate}</strong> • Deadline: <strong>{i.deadline || '--'}</strong></div>
            </div>
          ))}
        </div>
        <ServerPaginationLinks total={intakes.length} page={page} pageSize={15} basePath="/intakes" />
      </div>
    </LightningShell>
  );
}
