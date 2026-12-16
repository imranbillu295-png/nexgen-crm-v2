import { LightningShell } from '@/components/LightningShell';
import { DashboardCharts } from '@/components/DashboardCharts';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Users, GraduationCap, Plane, CheckSquare, Calendar, Scale, Briefcase, AlertTriangle } from 'lucide-react';

const ThreeBackdrop = dynamic(
  () => import('@/components/ThreeBackdrop').then((m) => m.ThreeBackdrop),
  { ssr: false }
);

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const branchWhere = getBranchFilter(user);

  const [
    enquiries,
    studentsCount,
    migrationsCount,
    openTasks,
    appointmentsToday,
    artCount,
    jrpCount,
    pendingCoeCount,
  ] = await Promise.all([
    prisma.enquiry.findMany({ where: branchWhere }),
    prisma.student.count({ where: branchWhere }),
    prisma.migrationCase.count({ where: branchWhere }),
    prisma.task.findMany({
      where: { ...branchWhere, status: { not: 'DONE' } },
      include: { student: true },
      orderBy: { dueDate: 'asc' },
      take: 5,
    }),
    prisma.appointment.findMany({
      where: branchWhere,
      orderBy: { scheduledAt: 'asc' },
      take: 5,
    }),
    prisma.artCase.count(),
    prisma.jrpCase.count(),
    prisma.student.count({ where: { ...branchWhere, coeStatus: 'PENDING' } }),
  ]);

  const sourceMap = new Map<string, number>();
  const statusMap = new Map<string, number>();
  for (const e of enquiries) {
    sourceMap.set(e.source, (sourceMap.get(e.source) ?? 0) + 1);
    statusMap.set(e.status, (statusMap.get(e.status) ?? 0) + 1);
  }

  const enquiriesBySource = Array.from(sourceMap.entries()).map(([name, count]) => ({ name, count }));
  const enquiriesByStatus = Array.from(statusMap.entries()).map(([name, count]) => ({ name, count }));

  const kpis = [
    { label: 'Total Enquiries', value: enquiries.length, href: '/enquiries', icon: Users, color: 'text-[#0176D3]' },
    { label: 'Active Students', value: studentsCount, href: '/students', icon: GraduationCap, color: 'text-[#2E844A]' },
    { label: 'Migration Cases', value: migrationsCount, href: '/migration', icon: Plane, color: 'text-[#5867E8]' },
    { label: 'Pending CoE', value: pendingCoeCount, href: '/applications', icon: AlertTriangle, color: 'text-[#FE9339]' },
    { label: 'Open Tasks', value: openTasks.length, href: '/tasks', icon: CheckSquare, color: 'text-[#BA0517]' },
    { label: 'ART Appeals', value: artCount, href: '/art', icon: Scale, color: 'text-[#032D60]' },
    { label: 'TRA JRP Cases', value: jrpCount, href: '/jrp', icon: Briefcase, color: 'text-[#0176D3]' },
    { label: 'Appointments', value: appointmentsToday.length, href: '/appointments', icon: Calendar, color: 'text-[#2E844A]' },
  ];

  return (
    <LightningShell>
      <div className="space-y-5">
        {/* NexGen Navy + Amber 3D Animated Hero Header */}
        <div className="relative overflow-hidden bg-[#0F172A] border border-[#D97706]/50 border-l-4 border-l-[#D97706] rounded-xl p-5 shadow-md flex flex-wrap items-center justify-between gap-3 text-white">
          <ThreeBackdrop className="absolute inset-0 w-full h-full opacity-80" />
          <div className="relative z-10">
            <div className="text-xs font-semibold text-[#FCD34D] uppercase tracking-wider">
              Home • {user.branchCode || 'GLOBAL HQ'}
            </div>
            <h1 className="text-xl font-bold text-white">
              Welcome back, {user.name}
            </h1>
          </div>
          <div className="relative z-10 flex flex-wrap gap-2">
            <Link
              href="/enquiries/pipeline"
              className="bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold px-3 py-2 rounded-md shadow-sm transition"
            >
              Open Lead Pipeline
            </Link>
            <Link
              href="/tasks"
              className="bg-white/10 border border-white/20 hover:bg-white/20 text-white text-xs font-semibold px-3 py-2 rounded-md transition"
            >
              Run Auto-FollowUp
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.label}
                href={kpi.href}
                className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm hover:border-[#0176D3] transition"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                  <Icon className={`w-4 h-4 ${kpi.color}`} />
                </div>
                <div className="text-2xl font-bold text-[#181818]">{kpi.value}</div>
              </Link>
            );
          })}
        </div>

        {/* Charts */}
        <DashboardCharts
          enquiriesBySource={enquiriesBySource}
          enquiriesByStatus={enquiriesByStatus}
        />

        {/* Bottom 2-Column Workspace */}
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#032D60]">Priority Follow-Up Tasks</h3>
              <Link href="/tasks" className="text-xs text-[#0176D3] font-semibold hover:underline">
                View All
              </Link>
            </div>
            <div className="divide-y divide-[#F3F3F3]">
              {openTasks.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#181818]">{t.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.autoGenerated ? 'Auto-Generated • ' : ''}Priority: {t.priority}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    {t.status}
                  </span>
                </div>
              ))}
              {openTasks.length === 0 && (
                <div className="text-xs text-slate-400 py-4">No open tasks.</div>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#032D60]">Upcoming Appointments</h3>
              <Link href="/appointments" className="text-xs text-[#0176D3] font-semibold hover:underline">
                View Schedule
              </Link>
            </div>
            <div className="divide-y divide-[#F3F3F3]">
              {appointmentsToday.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#181818]">{a.clientName}</div>
                    <div className="text-[11px] text-slate-500">
                      {a.mode} • Staff: {a.staffName}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-[#0176D3]">
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </LightningShell>
  );
}
