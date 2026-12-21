'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import {
  Share2,
  CheckCircle2,
  MessageSquare,
  Copy,
  Check,
  Send,
  ExternalLink,
  Sparkles,
  Terminal,
} from 'lucide-react';
import Link from 'next/link';

interface EnquiryItem {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  source: string;
  interestedIn: string;
  visaSubclass: string | null;
  notes: string | null;
  createdAt: string;
}

const WHATSAPP_TEMPLATES: { label: string; text: string }[] = [
  {
    label: 'Template: Welcome & Study Enquiry',
    text: 'Hi! Thank you for contacting NexGen Consultants. Our team would love to assist you with your study / admission enquiry in Australia. Please let us know a convenient time for a quick consultation.',
  },
  {
    label: 'Template: Migration & Visa Consultation',
    text: 'Hi! Thank you for reaching out to NexGen Consultants regarding your Australian visa / migration enquiry. Can we book a consultation with our registered migration agent? Please share your preferred time.',
  },
  {
    label: 'Template: Document Checklist Reminder',
    text: 'Hi! Just following up from NexGen Consultants — please share your pending documents (Passport, English Test, Transcripts / CoE) so we can proceed with your application.',
  },
  {
    label: 'Template: No Response Follow-up',
    text: 'Hi! We are following up on your recent enquiry with NexGen Consultants. If you still need assistance with Admissions, Migration, JRP, or Skills Assessment, please reply here.',
  },
  {
    label: 'Template: Consultation Booking Confirmation',
    text: 'Hi! Your consultation with NexGen Consultants is confirmed. Please let us know if you need the Google Meet link or Melbourne office directions.',
  },
];

export default function SocialIntegrationsPage() {
  const [status, setStatus] = useState('');
  const [testing, setTesting] = useState(false);
  const [origin, setOrigin] = useState('https://nexgen-crm-v2.vercel.app');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Quick 1-Click WhatsApp Launcher
  const [waPhone, setWaPhone] = useState('');
  const [waTemplateIdx, setWaTemplateIdx] = useState(0);

  // Live Ingestion Test Bench
  const [testName, setTestName] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [testSource, setTestSource] = useState('Instagram');
  const [testCourse, setTestCourse] = useState('MASTER OF BUSINESS ANALYTICS (FEB 2027)');
  const [testMessage, setTestMessage] = useState('INTERESTED IN UNIVERSITY OF SYDNEY FEB INTAKE. PLEASE SEND FEE STRUCTURE.');

  // Live Enquiries Stream
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);

  const loadEnquiries = async () => {
    const res = await fetch('/api/enquiries');
    if (res.ok) {
      const data: EnquiryItem[] = await res.json();
      setEnquiries(data);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') setOrigin(window.location.origin);
    loadEnquiries();
  }, []);

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {}
  };

  const launchWhatsApp = (phoneInput: string, customText?: string) => {
    const digits = String(phoneInput || '').replace(/[^\d]/g, '');
    if (!digits) {
      setStatus('Please enter a valid WhatsApp phone number first.');
      return;
    }
    const normalized = digits.startsWith('0') ? `61${digits.slice(1)}` : digits;
    const msg = encodeURIComponent(customText || WHATSAPP_TEMPLATES[waTemplateIdx].text);
    window.open(`https://wa.me/${normalized}?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const sendTestLead = async (platform: string) => {
    setTesting(true);
    setStatus('');
    const res = await fetch('/api/webhooks/social-leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: testName.trim() || 'TEST',
        lastName: testName.trim() ? '' : platform.toUpperCase(),
        phone: testPhone.trim() || '+61 400 123 456',
        email: `test.${platform.toLowerCase()}@example.com`,
        source: platform,
        interestedIn: 'Admission',
        visaSubclass: testCourse || '500',
        notes: testMessage || `TEST LEAD FROM ${platform} WEBHOOK`,
      }),
    });
    setTesting(false);
    if (res.ok) {
      const d = await res.json();
      setStatus(`Captured ${platform} Lead! ID: ${d.enquiryId} (AI Score: ${d.aiScore}/100)`);
      loadEnquiries();
    }
  };

  const sendWhatsAppTest = async () => {
    setTesting(true);
    setStatus('');
    const res = await fetch('/api/webhooks/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: testName.trim() || 'Ayesha Siddiqui',
        phone: testPhone.trim() || '+61 412 998 776',
        message: testMessage || 'Hi, I want information about Master of IT Feb 2027 intake and Subclass 500 visa.',
      }),
    });
    setTesting(false);
    if (res.ok) {
      const d = await res.json();
      setStatus(`WhatsApp Lead Captured! Enquiry ID: ${d.enquiryId} (AI Score: ${d.aiScore}/100, Priority: ${d.aiPriority})`);
      loadEnquiries();
    }
  };

  const socialSources = enquiries.filter((e) =>
    ['instagram', 'facebook', 'whatsapp', 'tiktok', 'google', 'website'].some((s) =>
      String(e.source || '').toLowerCase().includes(s)
    )
  );
  const countBy = (kw: string) =>
    enquiries.filter((e) => String(e.source || '').toLowerCase().includes(kw)).length;

  const metaUrl = `${origin}/api/webhooks/meta`;
  const universalUrl = `${origin}/api/webhooks/social-leads`;
  const whatsappUrl = `${origin}/api/webhooks/whatsapp`;
  const curlSnippet = `curl -X POST "${universalUrl}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "firstName": "Jane",
    "lastName": "Doe",
    "phone": "+61412345678",
    "email": "jane.doe@gmail.com",
    "source": "Instagram",
    "interestedIn": "Admission",
    "visaSubclass": "Master of Information Technology",
    "notes": "Enquired via Instagram Reels Ad"
  }'`;

  return (
    <LightningShell>
      <div className="space-y-4">
        {/* Hero Banner + Live Channel Stats */}
        <div className="bg-[#0F172A] text-white border border-[#C59326]/40 rounded-xl p-5 shadow-sm">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
            <div>
              <div className="text-[11px] font-semibold text-[#D4A843] uppercase tracking-wider">
                Live Omnichannel Ingestion Active
              </div>
              <h1 className="text-xl font-bold flex items-center gap-2 mt-0.5">
                <Share2 className="w-5 h-5 text-[#D4A843]" /> Social Media &amp; Webhook Integrations
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                Connect Meta (Facebook &amp; Instagram) Lead Ads, TikTok, Google Ads, WhatsApp Cloud API, and custom landing forms into your CRM pipeline.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/whatsapp-queries"
                className="bg-[#2E844A] hover:bg-[#236B3B] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Queries
              </Link>
              <Link
                href="/enquiries/pipeline"
                className="bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
              >
                View Enquiries Pipeline <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Total Social Leads</div>
              <div className="text-xl font-bold mt-0.5">{socialSources.length}</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <div className="text-[10px] text-pink-300 uppercase font-semibold">Instagram</div>
              <div className="text-xl font-bold text-pink-300 mt-0.5">{countBy('instagram')}</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <div className="text-[10px] text-sky-300 uppercase font-semibold">Facebook Ads</div>
              <div className="text-xl font-bold text-sky-300 mt-0.5">{countBy('facebook')}</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <div className="text-[10px] text-emerald-300 uppercase font-semibold">WhatsApp</div>
              <div className="text-xl font-bold text-emerald-300 mt-0.5">{countBy('whatsapp')}</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-3">
              <div className="text-[10px] text-amber-300 uppercase font-semibold">TikTok / Google</div>
              <div className="text-xl font-bold text-amber-300 mt-0.5">{countBy('tiktok') + countBy('google')}</div>
            </div>
          </div>
        </div>

        {status && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {status}
          </div>
        )}

        {/* Connected Channels & 1-Click WhatsApp */}
        <div className="grid md:grid-cols-3 gap-4">
          {/* Meta Lead Ads */}
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2.5 text-xs flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-[#0F172A]">Meta Lead Ads</div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[10px]">Ready</span>
              </div>
              <p className="text-slate-500">
                Automatically receives student leads from Facebook Page Ads &amp; Instagram Instant Lead Forms with Claude AI scoring.
              </p>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Webhook Verify URL</div>
                <div className="flex items-center gap-1 bg-[#F8FAFC] p-2 rounded border border-[#DDDBDA] font-mono text-[11px]">
                  <span className="truncate flex-1">{metaUrl}</span>
                  <button type="button" onClick={() => copyText('meta', metaUrl)} className="text-slate-500 hover:text-[#0F172A]">
                    {copiedKey === 'meta' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Verify Token</div>
                <div className="flex items-center gap-1 bg-[#F8FAFC] p-2 rounded border border-[#DDDBDA] font-mono text-[11px]">
                  <span className="truncate flex-1">Configured via META_VERIFY_TOKEN</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={testing}
              onClick={() => sendTestLead('Facebook')}
              className="w-full bg-[#0F172A] hover:bg-slate-800 text-white px-3 py-2 rounded font-semibold"
            >
              Simulate Facebook Lead
            </button>
          </div>

          {/* WhatsApp Business 1-Click Launcher & Cloud API */}
          <div className="bg-white border border-[#2E844A]/50 rounded-lg p-4 shadow-sm space-y-2.5 text-xs flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-[#2E844A]">WhatsApp Business (1-Click)</div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[10px]">Active</span>
              </div>
              <p className="text-slate-500">
                Send 1-click template messages to any client or receive automated leads via <span className="font-mono">/api/webhooks/whatsapp</span>.
              </p>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Quick WhatsApp Launcher</label>
                <input
                  placeholder="+61412345678 or 0412345678"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  className="w-full border border-[#DDDBDA] rounded p-2 mb-2"
                />
                <select
                  value={waTemplateIdx}
                  onChange={(e) => setWaTemplateIdx(Number(e.target.value))}
                  className="w-full border border-[#DDDBDA] rounded p-2"
                >
                  {WHATSAPP_TEMPLATES.map((t, i) => (
                    <option key={t.label} value={i}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1 bg-[#F8FAFC] p-1.5 rounded border border-[#DDDBDA] font-mono text-[10px]">
                <span className="truncate flex-1">{whatsappUrl}</span>
                <button type="button" onClick={() => copyText('wa', whatsappUrl)} className="text-slate-500 hover:text-[#0F172A]">
                  {copiedKey === 'wa' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => launchWhatsApp(waPhone)}
                className="flex-1 bg-[#2E844A] hover:bg-[#236B3B] text-white px-3 py-2 rounded font-semibold flex items-center justify-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" /> Launch WhatsApp Chat
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={sendWhatsAppTest}
                className="px-2.5 py-2 rounded border border-[#2E844A] text-[#2E844A] font-semibold hover:bg-emerald-50"
              >
                Test
              </button>
            </div>
          </div>

          {/* TikTok, Google Ads & Zapier Webhook */}
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2.5 text-xs flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-[#0F172A]">TikTok, Google Ads &amp; Zapier</div>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-semibold text-[10px]">Live</span>
              </div>
              <p className="text-slate-500">
                Connect TikTok Ads, Google Ads lead forms, Zapier, Make.com, or WordPress landing pages via a single JSON endpoint.
              </p>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Universal Ingest Endpoint</div>
                <div className="flex items-center gap-1 bg-[#F8FAFC] p-2 rounded border border-[#DDDBDA] font-mono text-[11px]">
                  <span className="truncate flex-1">{universalUrl}</span>
                  <button type="button" onClick={() => copyText('uni', universalUrl)} className="text-slate-500 hover:text-[#0F172A]">
                    {copiedKey === 'uni' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <div className="text-[11px] text-slate-500">
                Accepted Method: <span className="font-mono font-semibold text-emerald-700">POST (application/json)</span>
              </div>
            </div>
            <button
              type="button"
              disabled={testing}
              onClick={() => sendTestLead('Instagram')}
              className="w-full bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-2 rounded font-semibold"
            >
              Simulate Instagram / TikTok Lead
            </button>
          </div>
        </div>

        {/* Live Ingestion Test Bench + Recent Ingested Leads Stream */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Live Ingestion Test Bench */}
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#DDDBDA] pb-2">
              <div className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#C59326]" /> Live Ingestion Test Bench
              </div>
              <span className="text-[10px] font-semibold text-emerald-700">100% Realtime AI Score</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="font-semibold block mb-1">Lead Name</label>
                <input placeholder="e.g. Jane Doe" value={testName} onChange={(e) => setTestName(e.target.value)} className="w-full border border-[#DDDBDA] rounded p-2" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Phone</label>
                <input placeholder="+61412345678" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} className="w-full border border-[#DDDBDA] rounded p-2" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Source</label>
                <select value={testSource} onChange={(e) => setTestSource(e.target.value)} className="w-full border border-[#DDDBDA] rounded p-2">
                  <option>Instagram</option>
                  <option>Facebook</option>
                  <option>TikTok</option>
                  <option>Google Ads</option>
                  <option>Website</option>
                </select>
              </div>
            </div>
            <div>
              <label className="font-semibold block mb-1">Course / Visa Interest</label>
              <input value={testCourse} onChange={(e) => setTestCourse(e.target.value)} className="w-full border border-[#DDDBDA] rounded p-2" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Inbound Message / Ad Form Text</label>
              <textarea rows={2} value={testMessage} onChange={(e) => setTestMessage(e.target.value)} className="w-full border border-[#DDDBDA] rounded p-2" />
            </div>
            <button
              type="button"
              disabled={testing}
              onClick={() => sendTestLead(testSource)}
              className="w-full bg-[#0F172A] hover:bg-slate-800 text-white px-3 py-2.5 rounded font-semibold flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Simulate &amp; Ingest Lead Now
            </button>
          </div>

          {/* Recent Ingested Leads Stream */}
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-[#DDDBDA] pb-2">
              <div className="font-bold text-sm text-[#0F172A]">Recent Ingested Leads Stream</div>
              <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-[10px]">{enquiries.length} Records</span>
            </div>
            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {enquiries.slice(0, 10).map((e) => (
                <div key={e.id} className="p-2.5 bg-[#F8FAFC] border border-[#DDDBDA] rounded flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                      <span className="truncate">{e.firstName} {e.lastName}</span>
                      <span className="px-1.5 py-0.5 rounded bg-pink-50 text-pink-700 text-[10px] font-semibold">{e.source}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{e.phone || '--'} • {e.interestedIn}</div>
                    {e.notes && <div className="text-[10px] text-slate-400 truncate mt-0.5">{e.notes}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => launchWhatsApp(e.phone, `Hi ${e.firstName}, thank you for contacting NexGen Consultants regarding ${e.interestedIn}. How can we assist you today?`)}
                    className="shrink-0 bg-[#2E844A] hover:bg-[#236B3B] text-white px-2.5 py-1.5 rounded font-semibold text-[11px] flex items-center gap-1"
                  >
                    <MessageSquare className="w-3 h-3" /> WhatsApp
                  </button>
                </div>
              ))}
            </div>
            <div className="pt-1 flex justify-end">
              <Link href="/enquiries" className="text-[#0176D3] hover:underline font-semibold text-[11px]">
                Manage all enquiries →
              </Link>
            </div>
          </div>
        </div>

        {/* Developer cURL Snippet */}
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm text-xs space-y-2">
          <div className="flex items-center justify-between">
            <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-[#C59326]" /> Zapier / Make / Website Form Webhook Example
            </div>
            <button
              type="button"
              onClick={() => copyText('curl', curlSnippet)}
              className="px-2.5 py-1 rounded border border-[#DDDBDA] bg-[#F8FAFC] hover:bg-slate-100 font-semibold flex items-center gap-1"
            >
              {copiedKey === 'curl' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              Copy cURL
            </button>
          </div>
          <pre className="bg-[#0F172A] text-emerald-300 p-3 rounded-lg overflow-x-auto font-mono text-[11px] leading-relaxed">
            {curlSnippet}
          </pre>
        </div>
      </div>
    </LightningShell>
  );
}
