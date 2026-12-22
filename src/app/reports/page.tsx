import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { BarChart3 } from 'lucide-react';
import Link from 'next/link';

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/');

  const [
    applications,
    branches,
    counsellors,
    openTasks,
    intakes,
    providers,
    enquiries,
    convertedBySource,
    visas,
    walkIns,
    invoiceAgg,
    overdueTasksCount,
    unassignedLeadsCount,
    untouched48hCount,
    lostReasons,
  ] = await Promise.all([
    prisma.application.count(),
    prisma.branch.findMany({ include: { _count: { select: { students: true, enquiries: true } } } }),
    prisma.user.findMany({
      include: {
        _count: { select: { assignedStudents: true, assignedEnquiries: true } },
        assignedTasks: { where: { status: 'DONE' }, select: { id: true } },
      },
    }),
    prisma.task.count({ where: { status: { not: 'DONE' } } }),
    prisma.intake.count(),
    prisma.provider.count(),
    prisma.enquiry.groupBy({ by: ['source'], _count: true }),
    prisma.enquiry.groupBy({
      by: ['source'],
      where: {
        status: {
          in: [
            'CONVERTED',
            'CONVERTED_TO_ADMISSION',
            'CONVERTED_TO_MIGRATION',
            'CONVERTED_TO_ART',
            'CONVERTED_TO_JRP',
            'CONVERTED_TO_SKILLS',
          ],
        },
      },
      _count: true,
    }),
    prisma.visaRecord.groupBy({ by: ['subclass'], _count: true }),
    prisma.enquiry.count({ where: { source: 'Walk-in' } }),
    prisma.invoice.aggregate({ _sum: { totalAmount: true, paidAmount: true } }),
    prisma.task.count({ where: { status: { not: 'DONE' }, dueDate: { lt: new Date() } } }),
    prisma.enquiry.count({ where: { assignedToId: null } }),
    prisma.enquiry.count({
      where: {
        status: { in: ['NEW', 'NO_RESPONSE'] },
        createdAt: { lt: new Date(Date.now() - 48 * 60 * 60 * 1000) },
        lastContactAt: null,
      },
    }),
    prisma.enquiry.groupBy({ by: ['lostReason'], where: { lostReason: { not: null } }, _count: true }),
  ]);

  const totalInvoiced = Number(invoiceAgg._sum.totalAmount || 0);
  const totalCollected = Number(invoiceAgg._sum.paidAmount || 0);

  const convertedMap = new Map(convertedBySource.map((c) => [c.source, c._count]));

  const cards = [
    { title: 'Collected Revenue', value: `$${totalCollected.toLocaleString()}`, sub: `Invoiced: $${totalInvoiced.toLocaleString()} AUD` },
    { title: 'Overdue Follow-ups', value: overdueTasksCount, sub: `Total Open: ${openTasks}` },
    { title: 'Unassigned Leads', value: unassignedLeadsCount, sub: `Untouched 48h+: ${untouched48hCount}` },
    { title: 'Applications', value: applications, sub: `${providers} Providers • ${intakes} Intakes` },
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
            <h3 className="font-bold text-sm text-[#032D60]">Counsellor Performance &amp; Conversion</h3>
            {counsellors.map((u) => {
              const leads = u._count.assignedEnquiries;
              const students = u._count.assignedStudents;
              const conv = leads > 0 ? Math.round((students / leads) * 100) : 0;
              return (
                <div key={u.id} className="flex justify-between p-2 bg-[#F8FAFC] rounded">
                  <span className="font-semibold">{u.name} ({u.role})</span>
                  <span>
                    {leads} Leads • {students} Students • <strong>{conv}% Conv</strong> • {u.assignedTasks.length} Done
                  </span>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
            <h3 className="font-bold text-sm text-[#032D60]">Ad Source ROI &amp; Conversion</h3>
            {enquiries.map((s) => {
              const convCount = convertedMap.get(s.source) ?? 0;
              const rate = s._count > 0 ? Math.round((convCount / s._count) * 100) : 0;
              return (
                <div key={s.source} className="flex justify-between p-2 bg-[#F8FAFC] rounded">
                  <span className="font-semibold">{s.source}</span>
                  <span>
                    {s._count} Leads • {convCount} Converted (<strong>{rate}%</strong>)
                  </span>
                </div>
              );
            })}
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
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-[#032D60]">Lost-Lead Reasons &amp; Quick Hygiene</h3>
            <Link href="/admin/duplicates" className="text-[#0176D3] hover:underline font-semibold">
              Open Duplicate Review →
            </Link>
          </div>
          {lostReasons.length === 0 ? (
            <div className="text-slate-400">No lost-lead reasons recorded yet.</div>
          ) : (
            lostReasons.map((r) => (
              <div key={r.lostReason} className="flex justify-between p-2 bg-[#F8FAFC] rounded">
                <span className="font-semibold">{r.lostReason}</span>
                <span>{r._count} leads</span>
              </div>
            ))
          )}
        </div>
      </div>
    </LightningShell>
  );
}
