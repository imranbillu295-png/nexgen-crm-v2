'use client';

import { Calendar } from 'lucide-react';

interface MonthFilterBarProps<T> {
  items: T[];
  getDate: (item: T) => string | null | undefined;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  allFirst?: boolean;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('en-AU', { month: 'short', year: 'numeric' });
}

export function MonthFilterBar<T>({
  items,
  getDate,
  selectedMonth,
  onSelectMonth,
  allFirst = false,
}: MonthFilterBarProps<T>) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const raw = getDate(item);
    if (!raw) continue;
    const d = new Date(raw);
    if (isNaN(d.getTime())) continue;
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    counts.set(ym, (counts.get(ym) ?? 0) + 1);
  }

  const currentYm = getCurrentMonthKey();
  if (!counts.has(currentYm)) {
    counts.set(currentYm, 0);
  }

  const months = Array.from(counts.keys()).sort((a, b) => b.localeCompare(a));

  const allButton = (
    <button
      key="ALL"
      type="button"
      onClick={() => onSelectMonth('ALL')}
      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
        selectedMonth === 'ALL'
          ? 'bg-[#0F172A] text-white border-[#0F172A]'
          : 'bg-white text-slate-700 border-[#DDDBDA] hover:bg-slate-50'
      }`}
    >
      All ({items.length})
    </button>
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 mr-1">
        <Calendar className="w-3.5 h-3.5 text-[#C59326]" /> Month:
      </span>
      {allFirst && allButton}
      {months.map((ym) => (
        <button
          key={ym}
          type="button"
          onClick={() => onSelectMonth(ym)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
            selectedMonth === ym
              ? 'bg-[#C59326] text-white border-[#C59326]'
              : 'bg-white text-slate-700 border-[#DDDBDA] hover:bg-[#FFFBEB]'
          }`}
        >
          {formatMonthLabel(ym)} ({counts.get(ym)})
        </button>
      ))}
      {!allFirst && allButton}
    </div>
  );
}

export function matchesMonth(rawDate: string | null | undefined, selectedMonth: string): boolean {
  if (selectedMonth === 'ALL') return true;
  if (!rawDate) return false;
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return false;
  const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  return ym === selectedMonth;
}
