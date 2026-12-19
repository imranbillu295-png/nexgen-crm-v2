import { LightningShell } from '@/components/LightningShell';

export default function DashboardLoading() {
  return (
    <LightningShell>
      <div className="space-y-5 animate-pulse">
        <div className="h-24 rounded-xl bg-[#0F172A]/90 border-l-4 border-l-[#C59326]" />
        <div className="flex gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-7 w-20 rounded-full bg-slate-200" />
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg bg-white border border-[#DDDBDA] p-4">
              <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-12 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 rounded-lg bg-white border border-[#DDDBDA]" />
          <div className="h-64 rounded-lg bg-white border border-[#DDDBDA]" />
        </div>
      </div>
    </LightningShell>
  );
}
