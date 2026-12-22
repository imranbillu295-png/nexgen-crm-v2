'use client';

import { useEffect, useState } from 'react';
import { LightningShell } from '@/components/LightningShell';
import {
  Zap,
  Play,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Mail,
  Sparkles,
  FileUp,
  Clock,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';

interface AutomationConfig {
  autoReplyWhatsApp: boolean;
  autoAssignLeads: boolean;
  autoSendUploadLinkOnConvert: boolean;
  autoAppointmentReminders: boolean;
  autoVisaExpiryReminders: boolean;
  autoPaymentReminders: boolean;
  autoStageChecklists: boolean;
  autoNotifyOnDocUpload: boolean;
  staleLeadHours: number;
}

interface IntegrationStatus {
  anthropic: boolean;
  whatsapp: boolean;
  emailResend: boolean;
  supabase: boolean;
  cron: boolean;
}

interface RecentRun {
  id: string;
  userName: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

const RULE_ITEMS: {
  key: keyof Omit<AutomationConfig, 'staleLeadHours'>;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: 'autoAssignLeads',
    title: 'Smart Round-Robin Lead Assignment',
    description: 'Automatically assign incoming WhatsApp, Meta & Social leads to the least-loaded counsellor in the branch.',
    icon: Users,
  },
  {
    key: 'autoReplyWhatsApp',
    title: 'WhatsApp Instant Auto-Reply',
    description: 'Send an immediate acknowledgement message when a new lead messages on WhatsApp Cloud API.',
    icon: MessageSquare,
  },
  {
    key: 'autoSendUploadLinkOnConvert',
    title: 'Auto-Send Document Portal Link on Convert',
    description: 'Generate a 14-day self-service upload link and notify the client when an enquiry is converted.',
    icon: FileUp,
  },
  {
    key: 'autoNotifyOnDocUpload',
    title: 'Counsellor Alert on Document Upload',
    description: 'Auto-create a HIGH priority review task when a student uploads a document via the portal.',
    icon: CheckCircle2,
  },
  {
    key: 'autoStageChecklists',
    title: 'Stage-Triggered Admission Checklists',
    description: 'Auto-generate next-step tasks on Conversion, Conditional Offer, VOE, CoE, and Enrolment.',
    icon: Sparkles,
  },
  {
    key: 'autoAppointmentReminders',
    title: '24-Hour Appointment Reminders',
    description: 'Send automated WhatsApp & Email reminders for consultations scheduled in the next 24 hours.',
    icon: Clock,
  },
  {
    key: 'autoVisaExpiryReminders',
    title: '30-Day Visa Expiry Client Alerts',
    description: 'Notify students automatically via WhatsApp & Email when their visa expires within 30 days.',
    icon: ShieldAlert,
  },
  {
    key: 'autoPaymentReminders',
    title: 'Unpaid / Overdue Invoice Reminders',
    description: 'Send monthly automated payment reminders for UNPAID, PARTIAL, or OVERDUE invoices.',
    icon: Mail,
  },
];

export default function AutomationsPage() {
  const [config, setConfig] = useState<AutomationConfig | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [stats, setStats] = useState<{ autoTasksCount: number; outboundLogsCount: number }>({
    autoTasksCount: 0,
    outboundLogsCount: 0,
  });
  const [recentRuns, setRecentRuns] = useState<RecentRun[]>([]);
  const [running, setRunning] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [runBanner, setRunBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [jobs, setJobs] = useState<{
    id: string;
    ruleId: string;
    recipientName: string;
    recipientPhone: string | null;
    channel: string;
    message: string;
    scheduledAt: string;
    status: string;
    cancelReason: string | null;
  }[]>([]);
  const [optOuts, setOptOuts] = useState<{ id: string; phone: string | null; email: string | null; channel: string; source: string | null }[]>([]);
  const [melbourneOpen, setMelbourneOpen] = useState(true);

  const loadData = async () => {
    const [res, jobsRes] = await Promise.all([fetch('/api/automations'), fetch('/api/automations/jobs')]);
    if (res.ok) {
      const data = await res.json();
      setConfig(data.config);
      setIntegrations(data.integrations);
      setStats(data.stats);
      setRecentRuns(data.recentRuns || []);
    }
    if (jobsRes.ok) {
      const jData = await jobsRes.json();
      setJobs(jData.jobs || []);
      setOptOuts(jData.optOuts || []);
      setMelbourneOpen(Boolean(jData.melbourneBusinessHours));
    }
  };

  const manageJob = async (action: string, id?: string, force = false) => {
    const res = await fetch('/api/automations/jobs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, id, force }),
    });
    if (res.ok && action === 'RUN_DUE') {
      const d = await res.json();
      setRunBanner(`Queue processed: ${d.sent} sent, ${d.cancelled} cancelled, ${d.failed} failed.`);
    }
    loadData();
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleRule = async (key: keyof Omit<AutomationConfig, 'staleLeadHours'>) => {
    if (!config) return;
    setSavingKey(key);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/automations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: !config[key] }),
      });
      if (!res.ok) {
        const err = await res.json();
        setErrorMsg(err.error || 'Failed to update rule');
      } else {
        const data = await res.json();
        setConfig(data.config);
      }
    } finally {
      setSavingKey(null);
    }
  };

  const updateStaleHours = async (hours: number) => {
    if (!config) return;
    setSavingKey('staleLeadHours');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/automations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staleLeadHours: hours }),
      });
      if (res.ok) {
        const data = await res.json();
        setConfig(data.config);
      }
    } finally {
      setSavingKey(null);
    }
  };

  const runAutopilotNow = async () => {
    setRunning(true);
    setRunBanner(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'RUN_AUTOPILOT' }),
      });
      const data = await res.json();
      if (res.ok) {
        setRunBanner(
          `Autopilot complete: ${data.createdTitles?.length || 0} tasks created, ${data.remindersDispatched || 0} client reminders dispatched, ${data.skippedDuplicates || 0} duplicates skipped.`
        );
        await loadData();
      } else {
        setErrorMsg(data.error || 'Autopilot failed');
      }
    } finally {
      setRunning(false);
    }
  };

  return (
    <LightningShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-[#C59326] text-xs font-bold uppercase tracking-wider mb-1">
              <Zap className="w-4 h-4" />
              <span>NexGen Autopilot Engine</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Automation Control Center</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Configure lead routing, WhatsApp &amp; Email reminders, stage checklists, and daily autopilot rules.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={runAutopilotNow}
              disabled={running}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0176D3] hover:bg-[#015BA3] text-white text-sm font-semibold shadow-sm disabled:opacity-60"
            >
              <Play className="w-4 h-4" />
              {running ? 'Running Autopilot...' : 'Run Autopilot Now'}
            </button>
          </div>
        </div>

        {runBanner && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{runBanner}</span>
          </div>
        )}

        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Integration Health & Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500 font-medium">Auto-Tasks Created</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats.autoTasksCount}</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500 font-medium">Outbound Messages</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats.outboundLogsCount}</div>
          </div>
          {integrations &&
            [
              { label: 'Claude AI', ok: integrations.anthropic, keyName: 'ANTHROPIC_API_KEY' },
              { label: 'WhatsApp Cloud', ok: integrations.whatsapp, keyName: 'WHATSAPP_*' },
              { label: 'Email (Resend)', ok: integrations.emailResend, keyName: 'RESEND_API_KEY' },
              { label: 'Supabase Files', ok: integrations.supabase, keyName: 'SUPABASE_*' },
              { label: 'Daily Cron', ok: integrations.cron, keyName: 'CRON_SECRET' },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="text-xs text-slate-500 font-medium">{item.label}</div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {item.ok ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Live
                    </span>
                  ) : (
                    <span
                      title={`Add ${item.keyName} in Vercel Env Vars`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full"
                    >
                      <AlertCircle className="w-3.5 h-3.5" /> Needs Key
                    </span>
                  )}
                </div>
              </div>
            ))}
        </div>

        {/* Automation Rules Grid */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Workflow &amp; Messaging Rules</h2>
              <p className="text-xs text-slate-500">
                Super Admins &amp; Branch Managers can toggle any automation rule live.
              </p>
            </div>
            {config && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 font-medium">Stale Lead Escalation After:</span>
                <select
                  value={config.staleLeadHours}
                  onChange={(e) => updateStaleHours(Number(e.target.value))}
                  disabled={savingKey === 'staleLeadHours'}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 font-medium bg-white"
                >
                  <option value={6}>6 Hours</option>
                  <option value={12}>12 Hours</option>
                  <option value={24}>24 Hours</option>
                  <option value={48}>48 Hours</option>
                  <option value={72}>72 Hours</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {RULE_ITEMS.map((rule) => {
              const Icon = rule.icon;
              const enabled = config ? config[rule.key] : true;
              return (
                <div
                  key={rule.key}
                  className="flex items-start justify-between gap-4 p-4 rounded-xl border border-slate-200 hover:border-slate-300 transition"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-[#0176D3]/10 text-[#0176D3] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{rule.title}</div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{rule.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleRule(rule.key)}
                    disabled={!config || savingKey === rule.key}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                      enabled ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                    aria-label={`Toggle ${rule.title}`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scheduled Follow-ups & Reminder Queue */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Scheduled Follow-ups &amp; Reminder Queue ({jobs.length})</h2>
              <p className="text-xs text-slate-500">
                Day 1 / 3 / 7 lead follow-ups &amp; 24h appointment reminders. Melbourne Business Hours:{' '}
                <span className={`font-bold ${melbourneOpen ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {melbourneOpen ? 'OPEN (Mon–Fri 9am–6pm AEST)' : 'CLOSED (Queued for next business hour)'}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              {jobs.some((j) => j.status === 'FAILED') && (
                <button
                  type="button"
                  onClick={() => manageJob('RETRY_FAILED')}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                >
                  Retry All Failed ({jobs.filter((j) => j.status === 'FAILED').length})
                </button>
              )}
              <button
                type="button"
                onClick={() => manageJob('RUN_DUE', undefined, true)}
                className="px-3 py-1.5 rounded-lg bg-[#032D60] hover:bg-[#014486] text-white text-xs font-semibold"
              >
                Process Due Reminders Now
              </button>
            </div>
          </div>
          {jobs.length === 0 ? (
            <p className="text-sm text-slate-500 py-3">No scheduled follow-up jobs yet. New Enquiries and Appointments automatically queue here.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Rule</th>
                    <th className="py-2 pr-3">Recipient</th>
                    <th className="py-2 pr-3">Channel</th>
                    <th className="py-2 pr-3">Scheduled (AEST)</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.slice(0, 25).map((j) => (
                    <tr key={j.id} className="text-slate-700">
                      <td className="py-2 pr-3 font-mono font-semibold">{j.ruleId}</td>
                      <td className="py-2 pr-3">{j.recipientName} <span className="text-slate-400">{j.recipientPhone || ''}</span></td>
                      <td className="py-2 pr-3">{j.channel}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{new Date(j.scheduledAt).toLocaleString()}</td>
                      <td className="py-2 pr-3">
                        <span className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${
                          j.status === 'SENT' ? 'bg-emerald-100 text-emerald-700' :
                          j.status === 'CANCELLED' ? 'bg-slate-100 text-slate-500' :
                          j.status === 'FAILED' ? 'bg-red-100 text-red-700' :
                          j.status === 'PAUSED' ? 'bg-amber-100 text-amber-800' :
                          'bg-sky-100 text-sky-800'
                        }`}>
                          {j.status}
                        </span>
                      </td>
                      <td className="py-2 flex items-center gap-1">
                        {j.status === 'PENDING' && (
                          <button type="button" onClick={() => manageJob('PAUSE', j.id)} className="px-2 py-0.5 rounded border text-[10px] hover:bg-slate-50">Pause</button>
                        )}
                        {j.status === 'PAUSED' && (
                          <button type="button" onClick={() => manageJob('RESUME', j.id)} className="px-2 py-0.5 rounded border text-[10px] hover:bg-slate-50">Resume</button>
                        )}
                        {(j.status === 'PENDING' || j.status === 'PAUSED') && (
                          <button type="button" onClick={() => manageJob('CANCEL', j.id)} className="px-2 py-0.5 rounded border border-red-200 text-red-600 text-[10px] hover:bg-red-50">Cancel</button>
                        )}
                        {j.status === 'FAILED' && (
                          <button type="button" onClick={() => manageJob('RETRY', j.id)} className="px-2 py-0.5 rounded border border-red-300 bg-red-50 text-red-700 text-[10px] font-semibold hover:bg-red-100">Retry</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {optOuts.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-200 text-xs text-slate-600">
              <span className="font-bold text-red-700">Consent Opt-Out Register ({optOuts.length}):</span>{' '}
              {optOuts.map((o) => o.phone || o.email).filter(Boolean).join(', ')}
            </div>
          )}
        </div>

        {/* Recent Automation Activity */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 mb-3">Recent Automation Runs &amp; Reminders</h2>
          {recentRuns.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No automation runs recorded yet. Click &ldquo;Run Autopilot Now&rdquo; to test.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 pr-4">Trigger</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentRuns.map((run) => (
                    <tr key={run.id} className="text-slate-700">
                      <td className="py-2.5 pr-4 whitespace-nowrap text-slate-500">
                        {new Date(run.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold">{run.userName}</td>
                      <td className="py-2.5 pr-4">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                          {run.entity}
                        </span>
                      </td>
                      <td className="py-2.5">{run.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </LightningShell>
  );
}
