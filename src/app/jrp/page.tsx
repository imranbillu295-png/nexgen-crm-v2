'use client';

import { LightningShell } from '@/components/LightningShell';
import { SalesPath } from '@/components/SalesPath';
import { useEffect, useState } from 'react';
import { Briefcase } from 'lucide-react';

interface JrpRow {
  id: string;
  traRef: string;
  occupation: string;
  currentStep: string;
  employer: string | null;
  student: { firstName: string; lastName: string; studentCode: string };
}

const JRP_STEPS = ['PSA', 'JRE', 'JRWA', 'JRFA', 'COMPLETED'];

export default function JrpPage() {
  const [cases, setCases] = useState<JrpRow[]>([]);

  const load = async () => {
    const res = await fetch('/api/jrp');
    if (res.ok) setCases(await res.json());
  };

  useEffect(() => {
    load();
  }, []);

  const setStep = async (id: string, currentStep: string) => {
    await fetch('/api/jrp', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, currentStep }),
    });
    load();
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Trades Recognition Australia</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[#0176D3]" /> 4-Step Job Ready Program (PSA → JRE → JRWA → JRFA)
          </h1>
        </div>

        {cases.map((c) => (
          <div key={c.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <div className="text-xs font-mono font-bold text-[#0176D3]">{c.traRef}</div>
                <div className="text-base font-bold text-[#032D60]">
                  {c.student.firstName} {c.student.lastName} — {c.occupation}
                </div>
              </div>
              <div className="text-xs text-slate-500">Employer: {c.employer || '--'}</div>
            </div>
            <SalesPath
              stages={JRP_STEPS}
              currentStage={c.currentStep}
              onSelectStage={(step) => setStep(c.id, step)}
            />
          </div>
        ))}
      </div>
    </LightningShell>
  );
}
