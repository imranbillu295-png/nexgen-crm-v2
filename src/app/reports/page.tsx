import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { BarChart3 } from 'lucide-react';

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const [
    applications,
    branches,
    counsellors,
    openTasks,
    intakes,
    providers,
    enquiries,
    visas,
    walkIns,
  ] = await Promise.all([
    prisma.application.count(),
    prisma.branch.findMany({ include: { _count: { select: { students: true, enquiries: true } } } }),
    prisma.user.findMany({ include: { _count: { select: { assignedStudents: true, assignedEnquiries: true } } } }),
    prisma.task.count({ where: { status: { not: 'DONE' } } }),
    prisma.intake.count(),
    prisma.provider.count(),
    prisma.enquiry.groupBy({ by: ['source'], _count: true }),
    prisma.visaRecord.groupBy({ by: ['subclass'], _count: true }),
    prisma.enquiry.count({ where: { source: 'Walk-in' } }),
  ]);

  const cards = [
    { title: 'Applications', value: applications, sub: 'Total college applications' },
    { title: 'Open Follow-ups', value: openTasks, sub: 'Pending tasks across branches' },
    { title: 'Active Intakes', value: intakes, sub: 'Upcoming course intakes' },
    { title: 'Partner Providers', value: providers, sub: 'Universities & colleges' },
    { title: 'Walk-in Enquiries', value: walkIns, sub: 'In-office walk-in leads' },
  ];

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Analytics &amp; Insights</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#0176D3]" /> Custom CRM Reports
          </h1>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {cards.map((c) => (
            <div key={c.title} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold">{c.title}</div>
              <div className="text-2xl font-bold text-[#032D60] my-1">{c.value}</div>
              <div className="text-[11px] text-slate-400">{c.sub}</div>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
            <h3 className="font-bold text-sm text-[#032D60]">Branches Breakdown</h3>
            {branches.map((b) => (
              <div key={b.id} className="flex justify-between p-2 bg-[#F8FAFC] rounded">
                <span className="font-semibold">{b.name}</span>
                <span>{b._count.enquiries} Enquiries • {b._count.students} Students</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
            <h3 className="font-bold text-sm text-[#032D60]">Counsellors &amp; Staff Load</h3>
            {counsellors.map((u) => (
              <div key={u.id} className="flex justify-between p-2 bg-[#F8FAFC] rounded">
                <span className="font-semibold">{u.name} ({u.role})</span>
                <span>{u._count.assignedEnquiries} Leads • {u._count.assignedStudents} Students</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
            <h3 className="font-bold text-sm text-[#032D60]">Lead Sources</h3>
            {enquiries.map((s) => (
              <div key={s.source} className="flex justify-between p-2 bg-[#F8FAFC] rounded">
                <span className="font-semibold">{s.source}</span>
                <span>{s._count}</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
            <h3 className="font-bold text-sm text-[#032D60]">Visa Subclasses</h3>
            {visas.map((v) => (
              <div key={v.subclass} className="flex justify-between p-2 bg-[#F8FAFC] rounded">
                <span className="font-semibold">Subclass {v.subclass}</span>
                <span>{v._count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </LightningShell>
  );
}
