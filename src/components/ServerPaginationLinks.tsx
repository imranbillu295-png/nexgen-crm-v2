import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function ServerPaginationLinks({
  total,
  page,
  pageSize = 15,
  basePath,
}: {
  total: number;
  page: number;
  pageSize?: number;
  basePath: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(total, safePage * pageSize);

  return (
    <div className="bg-white border border-[#DDDBDA] rounded-lg px-3 py-2 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="text-slate-600 font-medium">
        Showing <strong className="text-[#0F172A]">{start}–{end}</strong> of{' '}
        <strong className="text-[#0F172A]">{total}</strong> (15 / page)
      </div>
      <div className="flex items-center gap-1">
        {safePage > 1 ? (
          <Link
            href={`${basePath}?page=${safePage - 1}`}
            className="px-2 py-1 border border-[#DDDBDA] rounded bg-white hover:bg-slate-50 flex items-center gap-0.5 font-semibold"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </Link>
        ) : (
          <span className="px-2 py-1 border border-[#DDDBDA] rounded bg-slate-50 opacity-40 flex items-center gap-0.5 font-semibold">
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </span>
        )}
        <span className="px-2 text-[11px] font-bold text-[#0F172A]">
          Page {safePage} / {totalPages}
        </span>
        {safePage < totalPages ? (
          <Link
            href={`${basePath}?page=${safePage + 1}`}
            className="px-2 py-1 border border-[#DDDBDA] rounded bg-white hover:bg-slate-50 flex items-center gap-0.5 font-semibold"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        ) : (
          <span className="px-2 py-1 border border-[#DDDBDA] rounded bg-slate-50 opacity-40 flex items-center gap-0.5 font-semibold">
            Next <ChevronRight className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
    </div>
  );
}
