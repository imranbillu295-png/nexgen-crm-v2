'use client';

import { Check } from 'lucide-react';

interface SalesPathProps {
  stages: string[];
  currentStage: string;
  onSelectStage?: (stage: string) => void;
}

export function SalesPath({ stages, currentStage, onSelectStage }: SalesPathProps) {
  const currentIdx = stages.indexOf(currentStage);

  return (
    <div className="bg-white border border-[#DDDBDA] rounded-lg p-3 shadow-sm">
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {stages.map((stage, idx) => {
          const isCompleted = currentIdx > idx;
          const isCurrent = currentIdx === idx;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => onSelectStage?.(stage)}
              className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded transition-all ${
                isCompleted
                  ? 'bg-[#2E844A] text-white hover:bg-[#236B3B]'
                  : isCurrent
                  ? 'bg-[#D97706] text-white ring-2 ring-[#D97706]/30'
                  : 'bg-[#F3F3F3] text-[#444] hover:bg-[#E5E5E5]'
              }`}
            >
              {isCompleted && <Check className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">{stage.replaceAll('_', ' ')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
