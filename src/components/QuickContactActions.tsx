'use client';

import { Phone, MessageSquare } from 'lucide-react';

interface QuickContactActionsProps {
  phone?: string | null;
  clientName: string;
  studentId?: string | null;
  enquiryId?: string | null;
  onLogged?: () => void;
}

export function QuickContactActions({
  phone,
  clientName,
  studentId,
  enquiryId,
  onLogged,
}: QuickContactActionsProps) {
  const raw = String(phone || '').trim();
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;

  const waDigits = digits.startsWith('0') ? `61${digits.slice(1)}` : digits;

  const logClick = (channel: 'PHONE' | 'WHATSAPP') => {
    fetch('/api/communications/quick-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, phone: raw, clientName, studentId, enquiryId }),
    })
      .then(() => onLogged?.())
      .catch(() => {});
  };

  return (
    <span className="inline-flex items-center gap-1 ml-1">
      <a
        href={`tel:${raw}`}
        onClick={() => logClick('PHONE')}
        title={`1-Click Call ${raw} (Auto-logs)`}
        className="p-1 rounded bg-sky-50 text-[#0176D3] hover:bg-sky-100 border border-sky-200 inline-flex items-center"
      >
        <Phone className="w-3 h-3" />
      </a>
      <a
        href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${clientName}, reaching out from NexGen Consultants.`)}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => logClick('WHATSAPP')}
        title={`1-Click WhatsApp ${raw} (Auto-logs)`}
        className="p-1 rounded bg-emerald-50 text-[#2E844A] hover:bg-emerald-100 border border-emerald-200 inline-flex items-center"
      >
        <MessageSquare className="w-3 h-3" />
      </a>
    </span>
  );
}
