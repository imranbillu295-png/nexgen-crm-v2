'use client';

import { Check } from 'lucide-react';

interface SalesPathProps {
  stages: string[];
  currentStage: string;
  onSelectStage?: (stage: string) => void;
  compact?: boolean;
  activeClassName?: string;
}

export function SalesPath({ stages, currentStage, onSelectStage, compact = false, activeClassName }: SalesPathProps) {
  const currentIdx = stages.indexOf(currentStage);

  return (
    <div className={`bg-white border border-[#DDDBDA] rounded-md ${compact ? 'p-1' : 'p-2.5 shadow-sm'}`}>
      <div className="flex items-center gap-1 overflow-x-auto">
        {stages.map((stage, idx) => {
          const isCompleted = currentIdx > idx;
          const isCurrent = currentIdx === idx;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => onSelectStage?.(stage)}
              className={`flex-1 flex items-center justify-center gap-1 font-semibold rounded transition-all ${
                compact ? 'min-w-[78px] px-2 py-1 text-[10px]' : 'min-w-[100px] px-2.5 py-1.5 text-[11px]'
              } ${
                isCompleted
                  ? 'bg-[#2E844A] text-white hover:bg-[#236B3B]'
                  : isCurrent
                  ? activeClassName || 'bg-[#C59326] text-white ring-1 ring-[#C59326]/30'
                  : 'bg-[#F3F3F3] text-[#444] hover:bg-[#E5E5E5]'
              }`}
            >
              {isCompleted && <Check className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />}
              <span className="truncate">{stage.replaceAll('_', ' ')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
