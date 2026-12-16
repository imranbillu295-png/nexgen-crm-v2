import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { Activity, CheckCircle2 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function HealthPage() {
  const start = Date.now();
  const [users, students, enquiries, tasks, invoices] = await Promise.all([
    prisma.user.count(),
    prisma.student.count(),
    prisma.enquiry.count(),
    prisma.task.count(),
    prisma.invoice.count(),
  ]);
  const latency = Date.now() - start;

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-[#2E844A] uppercase">System Diagnostics</div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#2E844A]" /> System Health Check
            </h1>
          </div>
          <span className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-xs font-bold">
            <CheckCircle2 className="w-4 h-4" /> ALL SYSTEMS OPERATIONAL ({latency}ms)
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4">
            <div className="text-slate-400">Users</div>
            <div className="text-2xl font-bold">{users}</div>
          </div>
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4">
            <div className="text-slate-400">Students</div>
            <div className="text-2xl font-bold">{students}</div>
          </div>
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4">
            <div className="text-slate-400">Enquiries</div>
            <div className="text-2xl font-bold">{enquiries}</div>
          </div>
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4">
            <div className="text-slate-400">Tasks</div>
            <div className="text-2xl font-bold">{tasks}</div>
          </div>
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4">
            <div className="text-slate-400">Invoices</div>
            <div className="text-2xl font-bold">{invoices}</div>
          </div>
        </div>
      </div>
    </LightningShell>
  );
}
