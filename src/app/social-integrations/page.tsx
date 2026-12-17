'use client';

import { LightningShell } from '@/components/LightningShell';
import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { Share2, CheckCircle2, MessageSquare, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import type { SessionUser } from '@/lib/rbac';

export default function SocialIntegrationsPage() {
  const { data: session, status: sessionStatus } = useSession();
  const user = session?.user as SessionUser | undefined;
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'BRANCH_MANAGER';
  const [status, setStatus] = useState('');
  const [testing, setTesting] = useState(false);

  const sendTestLead = async (platform: string) => {
    setTesting(true);
    setStatus('');
    const res = await fetch('/api/webhooks/social-leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'TEST',
        lastName: platform.toUpperCase(),
        phone: '+61 400 123 456',
        email: `test.${platform.toLowerCase()}@example.com`,
        source: platform,
        interestedIn: 'Admission',
        visaSubclass: '500',
        notes: `TEST LEAD FROM ${platform} WEBHOOK`,
      }),
    });
    setTesting(false);
    if (res.ok) {
      const d = await res.json();
      setStatus(`Captured ${platform} Lead! ID: ${d.enquiryId} (AI Score: ${d.aiScore}/100)`);
    }
  };

  const sendWhatsAppTest = async () => {
    setTesting(true);
    setStatus('');
    const res = await fetch('/api/webhooks/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ayesha Siddiqui',
        phone: '+61 412 998 776',
        message: 'Hi, I want information about Master of IT Feb 2027 intake and Subclass 500 visa.',
      }),
    });
    setTesting(false);
    if (res.ok) {
      const d = await res.json();
      setStatus(`WhatsApp Lead Captured! Enquiry ID: ${d.enquiryId} (AI Score: ${d.aiScore}/100, Priority: ${d.aiPriority}) — Check Enquiries & Notifications!`);
    }
  };

  if (sessionStatus !== 'loading' && !isAdmin) {
    return (
      <LightningShell>
        <div className="bg-white border border-rose-200 rounded-xl p-8 text-center max-w-lg mx-auto mt-10 shadow-sm">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-slate-900">Access Restricted</h1>
          <p className="text-xs text-slate-600 mt-1">
            Social Integrations &amp; Webhook configuration is restricted to Super Admin and Branch Manager roles.
          </p>
        </div>
      </LightningShell>
    );
  }

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap justify-between items-center gap-3">
          <div>
            <div className="text-xs font-semibold text-[#D97706] uppercase">Webhooks &amp; Channels</div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Share2 className="w-5 h-5 text-[#D97706]" /> Social Integrations
            </h1>
          </div>
          <Link
            href="/whatsapp-queries"
            className="bg-[#2E844A] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Offshore Queries
          </Link>
        </div>

        {status && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {status}
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white border border-[#2E844A]/50 rounded-lg p-4 shadow-sm space-y-2 text-xs">
            <div className="font-bold text-sm text-[#2E844A]">WhatsApp Cloud API Webhook</div>
            <div className="font-mono bg-[#F8FAFC] p-2 rounded border border-[#DDDBDA]">
              GET / POST /api/webhooks/whatsapp
            </div>
            <div className="text-[11px] text-slate-500">
              Verify Token: <span className="font-semibold text-slate-700">Configured via Vercel Env Var</span>
            </div>
            <p className="text-slate-500">
              Incoming WhatsApp messages auto-create an Enquiry (with Claude AI Score), WhatsApp Query, and Communication Log.
            </p>
            <button
              type="button"
              disabled={testing}
              onClick={sendWhatsAppTest}
              className="bg-[#2E844A] hover:bg-[#236B3B] text-white px-3 py-1.5 rounded font-semibold"
            >
              Simulate WhatsApp Lead
            </button>
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
            <div className="font-bold text-sm text-[#0F172A]">Meta Lead Ads Webhook</div>
            <div className="font-mono bg-[#F8FAFC] p-2 rounded border border-[#DDDBDA]">
              POST /api/webhooks/meta
            </div>
            <p className="text-slate-500">
              Automatically captures Facebook &amp; Instagram Lead Ads, runs Claude AI scoring (0-100), and assigns priority.
            </p>
            <button
              type="button"
              disabled={testing}
              onClick={() => sendTestLead('Facebook')}
              className="bg-[#0F172A] text-white px-3 py-1.5 rounded font-semibold"
            >
              Simulate Facebook Lead
            </button>
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
            <div className="font-bold text-sm text-[#0F172A]">Instagram / TikTok / Google Ads Webhook</div>
            <div className="font-mono bg-[#F8FAFC] p-2 rounded border border-[#DDDBDA]">
              POST /api/webhooks/social-leads
            </div>
            <p className="text-slate-500">
              Universal social lead endpoint with instant AI follow-up draft generation.
            </p>
            <button
              type="button"
              disabled={testing}
              onClick={() => sendTestLead('Instagram')}
              className="bg-[#D97706] text-white px-3 py-1.5 rounded font-semibold"
            >
              Simulate Instagram Lead
            </button>
          </div>
        </div>
      </div>
    </LightningShell>
  );
}
