import { LightningShell } from '@/components/LightningShell';
import { SalesPath } from '@/components/SalesPath';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Scale } from 'lucide-react';

const ART_STAGES = ['LODGED', 'AWAITING_HEARING', 'SUBMISSION_DUE', 'HEARING_COMPLETED', 'DECIDED'];

export default async function ArtPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const cases = await prisma.artCase.findMany({
    include: { student: true },
    orderBy: { updatedAt: 'desc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Tribunal Appeals</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#0176D3]" /> ART (Administrative Review Tribunal)
          </h1>
        </div>

        {cases.map((c) => (
          <div key={c.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <div className="text-xs font-mono font-bold text-[#0176D3]">{c.tribunalRef}</div>
                <div className="text-base font-bold text-[#032D60]">
                  {c.student.firstName} {c.student.lastName} — Visa Refused: Subclass {c.visaRefused}
                </div>
              </div>
              <div className="text-xs text-right">
                <div>Hearing: <strong>{c.hearingDate || 'TBA'}</strong></div>
                <div className="text-red-600 font-semibold">
                  Submission Deadline: {c.submissionDeadline || 'TBA'}
                </div>
              </div>
            </div>
            <SalesPath stages={ART_STAGES} currentStage={c.stage} />
            {c.notes && <div className="text-xs bg-[#F8FAFC] p-2.5 rounded border border-[#F3F3F3]">{c.notes}</div>}
          </div>
        ))}
      </div>
    </LightningShell>
  );
}
