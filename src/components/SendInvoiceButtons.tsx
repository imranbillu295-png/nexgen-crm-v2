'use client';

import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { MessageSquare, Mail } from 'lucide-react';

interface Props {
  module: 'MIGRATION' | 'JRP' | 'ART' | 'SKILLS';
  caseId: string;
}

export function SendInvoiceButtons({ module: mod, caseId }: Props) {
  const { data: session } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const [sending, setSending] = useState<'WHATSAPP' | 'EMAIL' | null>(null);

  if (role !== 'SUPER_ADMIN') return null;

  const send = async (channel: 'WHATSAPP' | 'EMAIL') => {
    setSending(channel);
    try {
      const res = await fetch('/api/invoices/send-case', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ module: mod, caseId, channel }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Could not send invoice.');
        return;
      }
      if (channel === 'WHATSAPP') {
        if (data.whatsappUrl) {
          window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
        } else {
          alert(`Invoice ${data.invoiceNumber} created, but client phone number is missing.`);
        }
      } else {
        alert(`Invoice ${data.invoiceNumber} emailed to client (without bank details).`);
      }
    } finally {
      setSending(null);
    }
  };

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={sending !== null}
        onClick={() => send('WHATSAPP')}
        title="Send Invoice via WhatsApp (Admin Only, No Bank Details)"
        className="px-2 py-1 rounded bg-[#2E844A] hover:bg-[#236B3B] text-white text-[10px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
      >
        <MessageSquare className="w-3 h-3" />
        {sending === 'WHATSAPP' ? '...' : 'WA Invoice'}
      </button>
      <button
        type="button"
        disabled={sending !== null}
        onClick={() => send('EMAIL')}
        title="Send Invoice via Email (Admin Only, No Bank Details)"
        className="px-2 py-1 rounded bg-[#0F172A] hover:bg-slate-800 text-white text-[10px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
      >
        <Mail className="w-3 h-3" />
        {sending === 'EMAIL' ? '...' : 'Email Inv'}
      </button>
    </div>
  );
}
