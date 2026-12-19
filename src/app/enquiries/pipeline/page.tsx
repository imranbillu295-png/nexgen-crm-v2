'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

const STAGES = [
  'NEW',
  'IN_PROCESS',
  'CONTACTED',
  'QUALIFIED',
  'FOLLOW_UP',
  'CONVERTED_TO_ADMISSION',
  'CONVERTED_TO_MIGRATION',
  'LOST',
  'CLOSED',
];

interface Enquiry {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  source: string;
  status: string;
  interestedIn: string;
  aiScore: number | null;
  aiPriority: string | null;
}

export default function EnquiryPipelinePage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);

  const load = async () => {
    const res = await fetch('/api/enquiries?includeConverted=true');
    if (res.ok) setEnquiries(await res.json());
  };

  useEffect(() => {
    load();
  }, []);

  const moveStage = async (id: string, status: string) => {
    await fetch(`/api/enquiries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    load();
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Salesforce Kanban View</div>
          <h1 className="text-xl font-bold">Enquiry Lifecycle Pipeline</h1>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-4">
          {STAGES.map((stage) => {
            const items = enquiries.filter((e) => e.status === stage);
            return (
              <div
                key={stage}
                onDragOver={(ev) => ev.preventDefault()}
                onDrop={(ev) => {
                  const id = ev.dataTransfer.getData('text/plain');
                  if (id) moveStage(id, stage);
                }}
                className="w-64 shrink-0 bg-[#EAECEF] rounded-lg p-2.5 border border-[#DDDBDA]"
              >
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-[11px] font-bold text-[#032D60] truncate">
                    {stage.replaceAll('_', ' ')}
                  </span>
                  <span className="text-[10px] font-bold bg-white px-2 py-0.5 rounded-full">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2 min-h-[120px]">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(ev) => ev.dataTransfer.setData('text/plain', item.id)}
                      className="bg-white p-3 rounded-md border border-[#DDDBDA] shadow-sm cursor-grab active:cursor-grabbing space-y-1.5"
                    >
                      <div className="font-bold text-xs text-[#032D60]">
                        {item.firstName} {item.lastName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.source} • {item.interestedIn}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0176D3] bg-sky-50 px-1.5 py-0.5 rounded">
                          <Sparkles className="w-2.5 h-2.5" /> {item.aiScore ?? 70}
                        </span>
                        <span className="text-[10px] text-slate-400">{item.phone}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </LightningShell>
  );
}
