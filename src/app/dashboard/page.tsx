import { LightningShell } from '@/components/LightningShell';
import { DashboardCharts } from '@/components/DashboardCharts';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Users, GraduationCap, Plane, CheckSquare, Calendar, Scale, Briefcase, AlertTriangle, ShieldCheck } from 'lucide-react';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: { month?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/');

  const branchWhere = getBranchFilter(user);

  const now = new Date();
  const selectedMonth = searchParams?.month || 'ALL';
  const isAll = selectedMonth === 'ALL';

  let dateFilter: { gte: Date; lt: Date } | undefined;
  if (!isAll && /^\d{4}-\d{2}$/.test(selectedMonth)) {
    const [y, m] = selectedMonth.split('-').map(Number);
    dateFilter = {
      gte: new Date(y, m - 1, 1),
      lt: new Date(y, m, 1),
    };
  }
  const createdFilter = dateFilter ? { createdAt: dateFilter } : {};

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

  const monthOptions: { key: string; label: string }[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-AU', { month: 'short', year: 'numeric' });
    monthOptions.push({ key, label });
  }

  const [
    activeEnquiriesCount,
    enquiriesSourceGroups,
    enquiriesStatusGroups,
    studentsCount,
    migrationsCount,
    openTasksCount,
    openTasks,
    appointmentsTodayCount,
    appointmentsToday,
    artCount,
    jrpCount,
    pendingCoeCount,
  ] = await Promise.all([
    prisma.enquiry.count({
      where: {
        ...branchWhere,
        ...createdFilter,
        status: {
          notIn: [
            'CONVERTED_TO_ADMISSION',
            'CONVERTED_TO_MIGRATION',
            'CONVERTED_TO_ART',
            'CONVERTED_TO_JRP',
            'CONVERTED_TO_SKILLS',
          ],
        },
      },
    }),
    prisma.enquiry.groupBy({ by: ['source'], where: { ...branchWhere, ...createdFilter }, _count: { _all: true } }),
    prisma.enquiry.groupBy({ by: ['status'], where: { ...branchWhere, ...createdFilter }, _count: { _all: true } }),
    prisma.student.count({
      where: {
        ...branchWhere,
        ...createdFilter,
        AND: [
          { id: { not: { startsWith: 'mig_stu_' } } },
          { id: { not: { startsWith: 'jrp_stu_' } } },
          { id: { not: { startsWith: 'art_stu_' } } },
          { id: { not: { startsWith: 'skills_stu_' } } },
        ],
      },
    }),
    prisma.migrationCase.count({ where: { ...branchWhere, ...createdFilter } }),
    prisma.task.count({ where: { ...branchWhere, ...createdFilter, status: { not: 'DONE' } } }),
    prisma.task.findMany({
      where: { ...branchWhere, ...createdFilter, status: { not: 'DONE' } },
      include: { student: true },
      orderBy: { dueDate: 'asc' },
      take: 5,
    }),
    prisma.appointment.count({
      where: { ...branchWhere, scheduledAt: { gte: todayStart, lt: todayEnd } },
    }),
    prisma.appointment.findMany({
      where: { ...branchWhere, scheduledAt: { gte: todayStart, lt: todayEnd } },
      orderBy: { scheduledAt: 'asc' },
      take: 5,
    }),
    prisma.artCase.count({ where: createdFilter }),
    prisma.jrpCase.count({ where: createdFilter }),
    prisma.application.count({
      where: {
        ...createdFilter,
        coeStatus: { equals: 'PENDING', mode: 'insensitive' },
        ...(user.role === 'SUPER_ADMIN' || !user.branchId ? {} : { student: { branchId: user.branchId } }),
      },
    }),
  ]);

  const [visaRecordsRaw, studentsWithVisa, migrationsWithVisa, failedJobsCount, failedDeliveriesCount] = await Promise.all([
    prisma.visaRecord.findMany({
      where: { status: { in: ['ACTIVE', 'EXPIRING_SOON', 'BRIDGING'] } },
      include: { student: { select: { id: true, firstName: true, lastName: true } } },
      take: 30,
    }),
    prisma.student.findMany({
      where: { ...branchWhere, visaExpiry: { not: null } },
      select: { id: true, firstName: true, lastName: true, currentVisa: true, visaExpiry: true },
      take: 30,
    }),
    prisma.migrationCase.findMany({
      where: { ...branchWhere, visaExpiryDate: { not: null } },
      select: { id: true, studentId: true, firstName: true, lastName: true, visaSubclass: true, visaExpiryDate: true },
      take: 30,
    }),
    prisma.automationJob.count({ where: { status: 'FAILED' } }),
    prisma.communicationLog.count({
      where: {
        summary: { contains: '[Delivery note:' },
        createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
    }),
  ]);

  type ExpiringVisaItem = { id: string; name: string; subclass: string; expiryDate: string; daysLeft: number; href: string };
  const expiringMap = new Map<string, ExpiringVisaItem>();
  const addExpiring = (key: string, name: string, subclass: string, expiryDate: string | null, href: string) => {
    if (!expiryDate) return;
    const exp = new Date(expiryDate);
    if (isNaN(exp.getTime())) return;
    const daysLeft = Math.ceil((exp.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000));
    if (daysLeft <= 180 && daysLeft >= -30 && !expiringMap.has(key)) {
      expiringMap.set(key, { id: key, name, subclass: subclass || '--', expiryDate, daysLeft, href });
    }
  };

  for (const v of visaRecordsRaw) {
    addExpiring(`vr_${v.id}`, `${v.student.firstName} ${v.student.lastName}`, v.subclass, v.expiryDate, `/students/${v.studentId}`);
  }
  for (const s of studentsWithVisa) {
    const href = s.id.startsWith('mig_stu_') ? `/migration?open=${s.id.replace('mig_stu_', '')}` : `/students/${s.id}`;
    addExpiring(`stu_${s.id}`, `${s.firstName} ${s.lastName}`, s.currentVisa || '500', s.visaExpiry, href);
  }
  for (const m of migrationsWithVisa) {
    addExpiring(`mig_${m.id}`, `${m.firstName || ''} ${m.lastName || ''}`.trim() || 'Migration Client', m.visaSubclass, m.visaExpiryDate, `/migration?open=${m.id}`);
  }
  const expiringVisas = Array.from(expiringMap.values()).sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 10);

  const enquiriesBySource = enquiriesSourceGroups.map((g) => ({ name: g.source, count: g._count._all }));
  const enquiriesByStatus = enquiriesStatusGroups.map((g) => ({ name: g.status, count: g._count._all }));

  const kpis = [
    { label: 'Active Enquiries', value: activeEnquiriesCount, href: `/enquiries?month=${selectedMonth}`, icon: Users, color: 'text-[#0176D3]' },
    { label: 'Active Students', value: studentsCount, href: `/students?month=${selectedMonth}`, icon: GraduationCap, color: 'text-[#2E844A]' },
    { label: 'Migration Cases', value: migrationsCount, href: `/migration?month=${selectedMonth}`, icon: Plane, color: 'text-[#5867E8]' },
    { label: 'Pending CoE', value: pendingCoeCount, href: `/applications?month=${selectedMonth}&coeStatus=PENDING`, icon: AlertTriangle, color: 'text-[#D4A843]' },
    { label: 'Open Tasks', value: openTasksCount, href: '/tasks', icon: CheckSquare, color: 'text-[#BA0517]' },
    { label: 'ART Appeals', value: artCount, href: `/art?month=${selectedMonth}`, icon: Scale, color: 'text-[#032D60]' },
    { label: 'TRA JRP Cases', value: jrpCount, href: `/jrp?month=${selectedMonth}`, icon: Briefcase, color: 'text-[#0176D3]' },
    { label: "Today's Appointments", value: appointmentsTodayCount, href: '/appointments', icon: Calendar, color: 'text-[#2E844A]' },
  ];

  const cleanBranchCode = user.branchCode ? user.branchCode.replace(/_[a-z0-9]{4}$/i, '') : 'GLOBAL HQ';

  return (
    <LightningShell>
      <div className="space-y-5">
        {/* NexGen Navy + Amber Lightweight Hero Header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-[#0F172A] via-[#17253B] to-[#0B1324] border border-[#C59326]/50 border-l-4 border-l-[#C59326] rounded-xl p-5 shadow-md flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#C59326]/15 blur-3xl" />
          <div className="relative z-10">
            <div className="text-xs font-semibold text-[#FCD34D] uppercase tracking-wider">
              Home • {cleanBranchCode}
            </div>
            <h1 className="text-xl font-bold text-white">
              Welcome back, {user.name}
            </h1>
          </div>
          <div className="relative z-10 flex flex-wrap gap-2">
            <Link
              href="/enquiries/pipeline"
              className="bg-[#C59326] hover:bg-[#A67919] text-white text-xs font-semibold px-3 py-2 rounded-md shadow-sm transition"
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

        {/* Silent Failure Health Alert Banner (Admin Only) */}
        {user.role === 'SUPER_ADMIN' && (failedJobsCount > 0 || failedDeliveriesCount > 0) && (
          <div className="bg-red-50 border border-red-300 rounded-xl p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-red-800 font-semibold">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                Automation / Delivery Alert: {failedJobsCount} failed reminder job(s) and {failedDeliveriesCount} delivery warning(s) in the last 7 days.
              </span>
            </div>
            <Link
              href="/automations"
              className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold shrink-0"
            >
              Inspect &amp; Retry →
            </Link>
          </div>
        )}

        {/* Month Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 mr-1">
            <Calendar className="w-3.5 h-3.5 text-[#C59326]" /> Month:
          </span>
          <Link
            href="/dashboard?month=ALL"
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
              isAll
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-slate-700 border-[#DDDBDA] hover:bg-slate-100'
            }`}
          >
            All Time
          </Link>
          {monthOptions.map((m) => (
            <Link
              key={m.key}
              href={`/dashboard?month=${m.key}`}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                selectedMonth === m.key
                  ? 'bg-[#C59326] text-white border-[#C59326]'
                  : 'bg-white text-slate-700 border-[#DDDBDA] hover:bg-[#FFFBEB]'
              }`}
            >
              {m.label}
            </Link>
          ))}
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
              {openTasks.map((t) => {
                const taskHref = t.studentId
                  ? t.studentId.startsWith('mig_stu_')
                    ? `/migration?open=${t.studentId.replace('mig_stu_', '')}`
                    : t.studentId.startsWith('jrp_stu_')
                      ? '/jrp'
                      : t.studentId.startsWith('art_stu_')
                        ? '/art'
                        : t.studentId.startsWith('skills_stu_')
                          ? '/skills-assessment'
                          : `/students/${t.studentId}`
                  : '/tasks';
                return (
                <Link key={t.id} href={taskHref} className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#F8FAFC] px-1 rounded transition">
                  <div>
                    <div className="text-xs font-semibold text-[#0176D3] hover:underline">{t.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.autoGenerated ? 'Auto-Generated • ' : ''}Priority: {t.priority}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                    {t.status}
                  </span>
                </Link>
                );
              })}
              {openTasks.length === 0 && (
                <div className="text-xs text-slate-400 py-4">No open tasks.</div>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#032D60]">Today&apos;s Appointments</h3>
              <Link href="/appointments" className="text-xs text-[#0176D3] font-semibold hover:underline">
                View Schedule
              </Link>
            </div>
            <div className="divide-y divide-[#F3F3F3]">
              {appointmentsToday.map((a) => (
                <Link key={a.id} href="/appointments" className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#F8FAFC] px-1 rounded transition">
                  <div>
                    <div className="text-xs font-semibold text-[#0176D3] hover:underline">{a.clientName}</div>
                    <div className="text-[11px] text-slate-500">
                      {a.mode} • Staff: {a.staffName}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-[#0176D3] shrink-0">
                    {a.status}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Expiring Visas (Next 180 Days) — Clickable to Profile */}
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#032D60] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#BA0517]" /> Visa Expiring Soon (Next 180 Days)
            </h3>
            <Link href="/visas" className="text-xs text-[#0176D3] font-semibold hover:underline">
              View All Visas
            </Link>
          </div>
          {expiringVisas.length === 0 ? (
            <div className="text-xs text-slate-400 py-3">
              No visas expiring in the next 180 days. (Add Visa Expiry on any Student Profile or Migration Case to track it here.)
            </div>
          ) : (
            <div className="divide-y divide-[#F3F3F3]">
              {expiringVisas.map((v) => (
                <Link key={v.id} href={v.href} className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#F8FAFC] px-1 rounded transition">
                  <div>
                    <div className="text-xs font-semibold text-[#0176D3] hover:underline">{v.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Subclass {v.subclass} • Expires: {v.expiryDate}
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                    v.daysLeft <= 30 ? 'bg-red-100 text-red-700' : v.daysLeft <= 90 ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-[#0176D3]'
                  }`}>
                    {v.daysLeft < 0 ? `Expired ${Math.abs(v.daysLeft)}d ago` : `${v.daysLeft}d left`}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </LightningShell>
  );
}
