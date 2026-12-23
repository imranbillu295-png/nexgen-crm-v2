'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  Mail,
  Plus,
  Sparkles,
  Send,
  Trash2,
  Link2,
  CheckCircle2,
  Lock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { isSuperAdmin, type SessionUser } from '@/lib/rbac';

interface MailboxRow {
  id: string;
  department: string;
  displayName: string;
  email: string;
  provider: string;
  isConnected: boolean;
  signature: string | null;
  sampleEmails: string | null;
  learnedStyle: string | null;
  autoFollowUpEnabled: boolean;
  isActive: boolean;
  lastSyncedAt: string | null;
}

interface StudentOption {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string | null;
  collegeProvider: string | null;
  courseName: string | null;
  applications: Array<{
    id: string;
    driveLink: string | null;
    offerStatus: string;
    coeStatus: string;
    provider: { name: string };
    course: { name: string };
  }>;
  documents: Array<{ id: string; category: string; fileName: string }>;
}

const DEPARTMENTS = ['ADMIN', 'ADMISSIONS', 'VISA', 'MIGRATION', 'GENERAL'];

export default function EmailAgentPage() {
  const { data: session, status } = useSession();
  const user = session?.user as SessionUser | undefined;
  const allowed = isSuperAdmin(user);

  const [mailboxes, setMailboxes] = useState<MailboxRow[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newDept, setNewDept] = useState('ADMISSIONS');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newSignature, setNewSignature] = useState('');
  const [learningId, setLearningId] = useState<string | null>(null);
  const [runningAutopilot, setRunningAutopilot] = useState(false);

  // Composer state
  const [selectedMailboxId, setSelectedMailboxId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [purpose, setPurpose] = useState('COLLEGE_APPLY');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);

  const load = async () => {
    const res = await fetch('/api/admin/email-agent');
    if (!res.ok) return;
    const data = await res.json();
    setGoogleConfigured(Boolean(data.googleOAuthConfigured));
    setMailboxes(data.mailboxes || []);
    setStudents(data.students || []);
    if (!selectedMailboxId && data.mailboxes?.length > 0) {
      setSelectedMailboxId(data.mailboxes[0].id);
    }
  };

  useEffect(() => {
    if (!allowed) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('connected') === '1') {
      setBanner({ type: 'ok', text: 'Google Workspace mailbox connected successfully!' });
    } else if (params.get('error')) {
      setBanner({ type: 'err', text: params.get('error') || 'Connection error' });
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);

  if (status === 'loading') {
    return (
      <LightningShell>
        <div className="p-6 text-xs text-slate-500">Loading...</div>
      </LightningShell>
    );
  }

  if (!allowed) {
    return (
      <LightningShell>
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-8 text-center space-y-2 max-w-md mx-auto mt-10">
          <Lock className="w-8 h-8 text-[#DC2626] mx-auto" />
          <h1 className="text-base font-bold text-[#0F172A]">Admin Access Only</h1>
          <p className="text-xs text-slate-500">
            Email Agent is restricted to Super Admin only.
          </p>
        </div>
      </LightningShell>
    );
  }

  const runAutopilotNow = async () => {
    setRunningAutopilot(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/email-agent/autopilot', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'Autopilot run failed' });
      } else {
        setBanner({
          type: 'ok',
          text: `Email Autopilot complete: ${data.mailboxesChecked} mailbox(es) checked, ${data.inboxProcessed} unread inbox email(s) synced, ${data.autoRepliesSent} auto-replie(s), ${data.autoFollowUpsSent} follow-up(s), ${data.intakesCreated} auto-intake(s).`,
        });
      }
    } finally {
      setRunningAutopilot(false);
    }
  };

  const addMailbox = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await fetch('/api/admin/email-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        department: newDept,
        displayName: newName,
        email: newEmail,
        signature: newSignature,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: 'err', text: data.error || 'Failed to add mailbox' });
      return;
    }
    setNewName('');
    setNewEmail('');
    setNewSignature('');
    setBanner({ type: 'ok', text: 'Department mailbox added.' });
    load();
  };

  const patchMailbox = async (id: string, patch: Record<string, unknown>) => {
    await fetch('/api/admin/email-agent', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    load();
  };

  const deleteMailbox = async (id: string) => {
    if (!confirm('Remove this mailbox?')) return;
    await fetch(`/api/admin/email-agent?id=${id}`, { method: 'DELETE' });
    load();
  };

  const learnStyle = async (mailbox: MailboxRow) => {
    setLearningId(mailbox.id);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/email-agent/learn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mailboxId: mailbox.id, sampleEmails: mailbox.sampleEmails }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'Failed to learn style' });
      } else {
        setBanner({
          type: 'ok',
          text:
            data.syncedFromGmail > 0
              ? `Synced ${data.syncedFromGmail} sent emails from Gmail and learned format!`
              : 'Learned email format from your sample emails!',
        });
        load();
      }
    } finally {
      setLearningId(null);
    }
  };

  const generateDraft = async () => {
    setDrafting(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/email-agent/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'draft',
          mailboxId: selectedMailboxId,
          studentId: selectedStudentId || null,
          purpose,
          recipientEmail,
          customNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'Draft failed' });
      } else {
        setDraftSubject(data.subject || '');
        setDraftBody(data.body || '');
      }
    } finally {
      setDrafting(false);
    }
  };

  const sendDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/email-agent/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          mailboxId: selectedMailboxId,
          studentId: selectedStudentId || null,
          to: recipientEmail,
          subject: draftSubject,
          body: draftBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'Send failed' });
      } else {
        setBanner({ type: 'ok', text: `Email sent successfully via ${data.via}! Logged to Communication Log.` });
      }
    } finally {
      setSending(false);
    }
  };

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap justify-between items-center gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#DC2626] uppercase">
              Admin Only • Google Workspace AI
            </div>
            <h1 className="text-lg font-bold flex items-center gap-2 text-[#0F172A]">
              <Mail className="w-5 h-5 text-[#DC2626]" /> Email Agent &amp; Multi-Mailbox ({mailboxes.length})
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningAutopilot}
              onClick={runAutopilotNow}
              className="bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {runningAutopilot ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#FCD34D]" />
              )}
              Run Full Email Autopilot Now
            </button>
            <div className="text-[11px] text-slate-600 bg-[#F8FAFC] border border-[#DDDBDA] rounded px-3 py-1.5">
              Google OAuth:{' '}
              <span className={googleConfigured ? 'font-bold text-emerald-700' : 'font-bold text-amber-700'}>
                {googleConfigured ? 'Configured' : 'Add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in .env'}
              </span>
            </div>
          </div>
        </div>

        {banner && (
          <div
            className={`px-4 py-2.5 rounded-lg text-xs font-medium border ${
              banner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-red-50 border-red-300 text-red-700'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Add Department Mailbox */}
        <form
          onSubmit={addMailbox}
          className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3 text-xs"
        >
          <div className="font-bold text-sm text-[#0F172A]">1. Add Company Google Workspace Mailbox</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="font-semibold block mb-1">Department</label>
              <select
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2 bg-white"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Display Name *</label>
              <input
                required
                placeholder="NexGen Admissions"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Google Workspace Email *</label>
              <input
                required
                type="email"
                placeholder="admissions@nexgenconsultants.com.au"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] border border-[#FCA5A5] font-semibold px-3 py-2 rounded-md flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Mailbox
              </button>
            </div>
          </div>
          <div>
            <label className="font-semibold block mb-1">Email Signature (Optional)</label>
            <textarea
              rows={2}
              placeholder="Regards,&#10;Admissions Team | NexGen Consultants"
              value={newSignature}
              onChange={(e) => setNewSignature(e.target.value)}
              className="w-full border border-[#DDDBDA] rounded p-2"
            />
          </div>
        </form>

        {/* Connected Mailboxes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {mailboxes.map((m) => (
            <div key={m.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FCA5A5] mr-2">
                    {m.department}
                  </span>
                  <span className="font-bold text-sm text-[#0F172A]">{m.displayName}</span>
                  <div className="text-slate-500 font-mono text-[11px] mt-0.5">{m.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  {m.isConnected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                    </span>
                  ) : (
                    <a
                      href={`/api/admin/email-agent/oauth?mailboxId=${m.id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold bg-[#0F172A] hover:bg-slate-800 text-white px-2.5 py-1 rounded"
                    >
                      <Link2 className="w-3 h-3" /> Connect Google
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteMailbox(m.id)}
                    className="text-red-600 hover:bg-red-50 p-1 rounded"
                    title="Delete Mailbox"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={m.autoFollowUpEnabled}
                    onChange={(e) => patchMailbox(m.id, { autoFollowUpEnabled: e.target.checked })}
                  />
                  Auto Follow-ups Enabled
                </label>

                <button
                  type="button"
                  disabled={learningId === m.id}
                  onClick={() => learnStyle(m)}
                  className="bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] px-2.5 py-1 rounded font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                >
                  {learningId === m.id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3 h-3" />
                  )}
                  Learn Format from Past Emails
                </button>
              </div>

              <div>
                <label className="font-semibold block mb-1 text-slate-600">
                  Sample Previous Emails (Optional if Gmail connected — auto-synced on Learn)
                </label>
                <textarea
                  rows={2}
                  defaultValue={m.sampleEmails || ''}
                  onBlur={(e) => patchMailbox(m.id, { sampleEmails: e.target.value })}
                  placeholder="Paste 1-2 previous emails here if OAuth isn't connected yet..."
                  className="w-full border border-[#DDDBDA] rounded p-2 text-[11px]"
                />
              </div>

              {m.learnedStyle && (
                <div className="bg-[#F8FAFC] border border-[#DDDBDA] rounded p-2 text-[11px] text-slate-700">
                  <div className="font-bold text-[#0F172A] mb-0.5">Learned Style Guide:</div>
                  <div className="whitespace-pre-line line-clamp-4">{m.learnedStyle}</div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* AI Email Composer */}
        <form
          onSubmit={sendDraft}
          className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3 text-xs"
        >
          <div className="font-bold text-sm text-[#0F172A]">
            2. AI Email Composer (College Application &amp; Student Follow-ups)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="font-semibold block mb-1">From Mailbox</label>
              <select
                value={selectedMailboxId}
                onChange={(e) => setSelectedMailboxId(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2 bg-white"
              >
                {mailboxes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.department} ({m.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Student (with Docs &amp; Drive Link)</label>
              <select
                value={selectedStudentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedStudentId(id);
                  const st = students.find((s) => s.id === id);
                  if (st?.email && purpose !== 'COLLEGE_APPLY') {
                    setRecipientEmail(st.email);
                  }
                }}
                className="w-full border border-[#DDDBDA] rounded p-2 bg-white"
              >
                <option value="">-- Select Student --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} ({s.studentCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Purpose</label>
              <select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2 bg-white"
              >
                <option value="COLLEGE_APPLY">College Application (with Docs/Drive)</option>
                <option value="OFFER_FOLLOWUP">College Offer / CoE Follow-up</option>
                <option value="DOCS_FOLLOWUP">Student Pending Docs Follow-up</option>
                <option value="VISA_UPDATE">Visa / Migration Update</option>
                <option value="CUSTOM">Custom Email</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Recipient Email *</label>
              <input
                required
                type="email"
                placeholder="admissions@college.edu.au"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2"
              />
            </div>
          </div>

          {selectedStudent && (
            <div className="bg-[#FEF2F2]/60 border border-[#FCA5A5]/60 rounded p-2.5 text-[11px] text-slate-700">
              <span className="font-bold text-[#0F172A]">Attached Context:</span>{' '}
              {selectedStudent.documents.length} document(s) saved
              {selectedStudent.applications[0]?.driveLink
                ? ` • Drive Link: ${selectedStudent.applications[0].driveLink}`
                : ' • No Drive link on latest application'}
            </div>
          )}

          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[220px]">
              <label className="font-semibold block mb-1">Extra Instructions (Optional)</label>
              <input
                placeholder="e.g. Mention February 2027 intake and request conditional offer"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2"
              />
            </div>
            <button
              type="button"
              disabled={drafting || !selectedMailboxId}
              onClick={generateDraft}
              className="bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] border border-[#FCA5A5] font-semibold px-4 py-2 rounded-md inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {drafting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              AI Draft (Match Past Style)
            </button>
          </div>

          <div>
            <label className="font-semibold block mb-1">Subject *</label>
            <input
              required
              value={draftSubject}
              onChange={(e) => setDraftSubject(e.target.value)}
              placeholder="Email subject..."
              className="w-full border border-[#DDDBDA] rounded p-2"
            />
          </div>

          <div>
            <label className="font-semibold block mb-1">Email Body *</label>
            <textarea
              required
              rows={8}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              placeholder="Click 'AI Draft' or write your email here..."
              className="w-full border border-[#DDDBDA] rounded p-2 font-sans"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={sending || !selectedMailboxId}
              className="bg-[#0F172A] hover:bg-slate-800 text-white font-semibold px-4 py-2 rounded-md inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Send Email
            </button>
          </div>
        </form>
      </div>
    </LightningShell>
  );
}
