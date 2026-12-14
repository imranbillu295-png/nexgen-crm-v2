import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { DollarSign, FileDown } from 'lucide-react';

export default async function FinancialsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'SUPER_ADMIN') redirect('/dashboard');

  const invoices = await prisma.invoice.findMany({
    include: { student: true, branch: true, items: true },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#BA0517] uppercase">SUPER_ADMIN ONLY</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#2E844A]" /> Financials &amp; Invoices ({invoices.length})
          </h1>
        </div>

        <div className="space-y-3">
          {invoices.map((inv) => (
            <div key={inv.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <span className="font-mono font-bold text-[#0176D3]">{inv.invoiceNumber}</span>
                  <span className="mx-2">•</span>
                  <span className="font-bold text-[#032D60]">
                    {inv.student.firstName} {inv.student.lastName}
                  </span>
                  <span className="ml-2 text-slate-400">({inv.branch.name})</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold">
                    Paid ${inv.paidAmount.toFixed(2)} / ${inv.totalAmount.toFixed(2)} AUD
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                    {inv.status}
                  </span>
                  <a
                    href={`/api/invoices/${inv.id}/pdf`}
                    target="_blank"
                    className="bg-[#0176D3] text-white px-2.5 py-1 rounded font-semibold flex items-center gap-1"
                  >
                    <FileDown className="w-3.5 h-3.5" /> PDF
                  </a>
                </div>
              </div>
              <div className="bg-[#F8FAFC] rounded p-2 space-y-1">
                {inv.items.map((it) => (
                  <div key={it.id} className="flex justify-between">
                    <span>{it.description} (x{it.quantity})</span>
                    <span className="font-semibold">${it.amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </LightningShell>
  );
}
