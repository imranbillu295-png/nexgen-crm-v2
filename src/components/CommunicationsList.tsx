'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import {
  Mail,
  MessageCircle,
  PhoneCall,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Search,
  User,
} from 'lucide-react';

export interface CommLogItem {
  id: string;
  channel: string;
  direction: string;
  subject: string | null;
  summary: string;
  createdAt: string;
  userName: string;
  student: {
    id: string;
    firstName: string;
    lastName: string;
    studentCode: string;
  } | null;
}

function parseDeliveryNote(summary: string, subject: string | null): {
  cleanBody: string;
  status: 'DELIVERED' | 'FAILED' | 'LOGGED';
  errorReason: string | null;
} {
  const noteMatch = summary.match(/\[Delivery note:\s*([\s\S]+?)\]$/);
  const cleanBody = noteMatch ? summary.slice(0, noteMatch.index).trim() : summary;

  if (noteMatch) {
    const rawNote = noteMatch[1].trim();
    let errorReason = rawNote;
    try {
      const parsed = JSON.parse(rawNote);
      if (parsed?.error?.message) {
        errorReason = `${parsed.error.message}${parsed.error.code ? ` (Code ${parsed.error.code})` : ''}`;
      } else if (parsed?.message) {
        errorReason = String(parsed.message);
      }
    } catch {
      // keep rawNote
    }
    return { cleanBody, status: 'FAILED', errorReason };
  }

  if (subject?.includes('(Sent)')) {
    return { cleanBody, status: 'DELIVERED', errorReason: null };
  }
  return { cleanBody, status: 'LOGGED', errorReason: null };
}

function cleanSubject(subject: string | null): string {
  if (!subject) return 'Communication Entry';
  return subject.replace(/\s*\((Sent|Logged|Queued\/Logged)\)\s*$/i, '').trim();
}

export function CommunicationsList({ logs }: { logs: CommLogItem[] }) {
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [directionFilter, setDirectionFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const counts = useMemo(() => {
    const whatsapp = logs.filter((l) => l.channel.toUpperCase() === 'WHATSAPP').length;
    const email = logs.filter((l) => l.channel.toUpperCase() === 'EMAIL').length;
    const social = logs.filter((l) => ['FACEBOOK', 'INSTAGRAM', 'META'].includes(l.channel.toUpperCase())).length;
    return { total: logs.length, whatsapp, email, social };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      const ch = l.channel.toUpperCase();
      if (channelFilter === 'WHATSAPP' && ch !== 'WHATSAPP') return false;
      if (channelFilter === 'EMAIL' && ch !== 'EMAIL') return false;
      if (channelFilter === 'SOCIAL' && !['FACEBOOK', 'INSTAGRAM', 'META'].includes(ch)) return false;
      if (directionFilter !== 'ALL' && l.direction.toUpperCase() !== directionFilter) return false;
      if (q) {
        const hay = `${l.subject || ''} ${l.summary} ${l.student ? `${l.student.firstName} ${l.student.lastName}` : ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, channelFilter, directionFilter, search]);

  return (
    <div className="space-y-4">
      {/* Header + Summary Pills */}
      <div className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold text-[#C59326] uppercase tracking-wider">
            Omnichannel History
          </div>
          <h1 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-[#C59326]" /> Communication Log ({filtered.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'ALL', label: `All (${counts.total})` },
            { key: 'WHATSAPP', label: `WhatsApp (${counts.whatsapp})` },
            { key: 'EMAIL', label: `Email (${counts.email})` },
            { key: 'SOCIAL', label: `Meta / Social (${counts.social})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setChannelFilter(tab.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                channelFilter === tab.key
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-slate-700 border-[#DDDBDA] hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search & Direction Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, subject, or message..."
            className="w-full bg-white border border-[#DDDBDA] rounded-lg pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-[#C59326]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {[
            { key: 'ALL', label: 'All Directions' },
            { key: 'INBOUND', label: 'Incoming' },
            { key: 'OUTBOUND', label: 'Sent / Outbound' },
          ].map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setDirectionFilter(d.key)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                directionFilter === d.key
                  ? 'bg-[#C59326] text-white border-[#C59326]'
                  : 'bg-white text-slate-600 border-[#DDDBDA] hover:bg-slate-50'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#DDDBDA] rounded-xl p-8 text-center text-xs text-slate-500">
            No communication logs match this filter.
          </div>
        ) : (
          paginate(filtered, page, pageSize).map((l) => {
            const ch = l.channel.toUpperCase();
            const isInbound = l.direction.toUpperCase() === 'INBOUND';
            const { cleanBody, status, errorReason } = parseDeliveryNote(l.summary, l.subject);

            const channelBadge =
              ch === 'WHATSAPP'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : ch === 'EMAIL'
                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200';

            return (
              <div
                key={l.id}
                className="bg-white border border-[#DDDBDA] rounded-xl p-4 shadow-sm hover:border-[#C59326]/60 transition"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${channelBadge}`}
                    >
                      {ch === 'WHATSAPP' ? (
                        <MessageCircle className="w-3 h-3" />
                      ) : ch === 'EMAIL' ? (
                        <Mail className="w-3 h-3" />
                      ) : (
                        <PhoneCall className="w-3 h-3" />
                      )}
                      {ch}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        isInbound
                          ? 'bg-teal-50 text-teal-700 border-teal-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {isInbound ? (
                        <>
                          <ArrowDownLeft className="w-3 h-3" /> Incoming
                        </>
                      ) : (
                        <>
                          <ArrowUpRight className="w-3 h-3" /> Outbound
                        </>
                      )}
                    </span>

                    {!isInbound && status === 'DELIVERED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" /> Delivered
                      </span>
                    )}
                    {!isInbound && status === 'FAILED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                        <AlertTriangle className="w-3 h-3" /> Delivery Failed
                      </span>
                    )}
                    {!isInbound && status === 'LOGGED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3 h-3" /> Logged Only
                      </span>
                    )}
                  </div>

                  <div className="text-right text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-600">{l.userName}</span> •{' '}
                    {new Date(l.createdAt).toLocaleString('en-AU')}
                  </div>
                </div>

                <div className="text-sm font-bold text-[#0F172A] mb-1">{cleanSubject(l.subject)}</div>

                <div className="text-xs text-slate-600 whitespace-pre-line leading-relaxed bg-[#F8FAFC] border border-slate-100 rounded-lg p-2.5">
                  {cleanBody}
                </div>

                {errorReason && (
                  <div className="mt-2 text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      <strong>Reason:</strong> {errorReason}
                    </span>
                  </div>
                )}

                {l.student && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs">
                    <User className="w-3.5 h-3.5 text-[#C59326]" />
                    <span className="text-slate-500">Student:</span>
                    <Link
                      href={`/students/${l.student.id}`}
                      className="font-semibold text-[#0F172A] hover:text-[#C59326] underline decoration-slate-300"
                    >
                      {l.student.firstName} {l.student.lastName} ({l.student.studentCode})
                    </Link>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <PaginationBar
        total={filtered.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}
