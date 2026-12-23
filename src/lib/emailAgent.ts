import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@/lib/prisma';

const CLAUDE_MODEL = 'claude-sonnet-4-6';

export const GOOGLE_MAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function getGoogleOAuthUrl(params: { mailboxId: string; redirectUri: string }): string {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: params.redirectUri,
    response_type: 'code',
    scope: GOOGLE_MAIL_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    state: params.mailboxId,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query.toString()}`;
}

export async function exchangeGoogleCodeForTokens(params: {
  code: string;
  redirectUri: string;
}) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: params.code,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirect_uri: params.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'Google OAuth token exchange failed');
  }

  let connectedEmail: string | null = null;
  if (data.access_token) {
    const infoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (infoRes.ok) {
      const info = await infoRes.json();
      connectedEmail = info.email || null;
    }
  }

  return {
    accessToken: String(data.access_token || ''),
    refreshToken: data.refresh_token ? String(data.refresh_token) : null,
    expiresIn: Number(data.expires_in || 3600),
    connectedEmail,
  };
}

export async function getValidGmailAccessToken(mailboxId: string): Promise<string> {
  const mailbox = await prisma.departmentMailbox.findUnique({ where: { id: mailboxId } });
  if (!mailbox) throw new Error('Mailbox not found');

  const now = Date.now();
  if (mailbox.accessToken && mailbox.tokenExpiry && mailbox.tokenExpiry.getTime() > now + 60_000) {
    return mailbox.accessToken;
  }

  if (!mailbox.refreshToken) {
    throw new Error('Google Workspace is not connected for this mailbox. Please click Connect Google.');
  }
  if (!isGoogleOAuthConfigured()) {
    throw new Error('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not configured in .env.');
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      refresh_token: mailbox.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Failed to refresh Google token');
  }

  await prisma.departmentMailbox.update({
    where: { id: mailboxId },
    data: {
      accessToken: data.access_token,
      tokenExpiry: new Date(Date.now() + Number(data.expires_in || 3600) * 1000),
    },
  });

  return String(data.access_token);
}

function decodeBase64Url(input: string): string {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64, 'base64').toString('utf8');
}

function extractPlainBody(payload: Record<string, unknown> | undefined): string {
  if (!payload) return '';
  const body = payload.body as { data?: string } | undefined;
  const mimeType = String(payload.mimeType || '');
  if (mimeType === 'text/plain' && body?.data) {
    return decodeBase64Url(body.data);
  }
  const parts = Array.isArray(payload.parts)
    ? (payload.parts as Array<Record<string, unknown>>)
    : [];
  for (const part of parts) {
    const found = extractPlainBody(part);
    if (found) return found;
  }
  if (body?.data) {
    return decodeBase64Url(body.data).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  }
  return '';
}

export async function fetchRecentSentEmailsFromGmail(
  accessToken: string,
  maxResults = 10
): Promise<Array<{ subject: string; to: string; body: string }>> {
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent('in:sent')}&maxResults=${maxResults}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!listRes.ok) {
    const err = await listRes.text();
    throw new Error(`Gmail list failed: ${err}`);
  }
  const listData = await listRes.json();
  const messages: Array<{ id: string }> = Array.isArray(listData.messages) ? listData.messages : [];

  const samples: Array<{ subject: string; to: string; body: string }> = [];
  for (const m of messages.slice(0, maxResults)) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;
    const msgData = await msgRes.json();
    const headers: Array<{ name: string; value: string }> = msgData.payload?.headers || [];
    const subject = headers.find((h) => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';
    const to = headers.find((h) => h.name.toLowerCase() === 'to')?.value || '';
    const body = extractPlainBody(msgData.payload).slice(0, 1200).trim();
    if (body) samples.push({ subject, to, body });
  }
  return samples;
}

export interface GmailInboxMessage {
  id: string;
  threadId: string;
  from: string;
  fromEmail: string;
  subject: string;
  body: string;
}

export async function fetchRecentInboxEmailsFromGmail(
  accessToken: string,
  maxResults = 10
): Promise<GmailInboxMessage[]> {
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
      'in:inbox is:unread -from:me newer_than:3d'
    )}&maxResults=${maxResults}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!listRes.ok) {
    const err = await listRes.text();
    throw new Error(`Gmail inbox list failed: ${err}`);
  }
  const listData = await listRes.json();
  const messages: Array<{ id: string; threadId: string }> = Array.isArray(listData.messages)
    ? listData.messages
    : [];

  const results: GmailInboxMessage[] = [];
  for (const m of messages.slice(0, maxResults)) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;
    const msgData = await msgRes.json();
    const headers: Array<{ name: string; value: string }> = msgData.payload?.headers || [];
    const subject = headers.find((h) => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';
    const from = headers.find((h) => h.name.toLowerCase() === 'from')?.value || '';
    const emailMatch = from.match(/<([^>]+)>/) || from.match(/([^\s<>]+@[^\s<>]+)/);
    const fromEmail = (emailMatch?.[1] || from).trim().toLowerCase();
    const body = extractPlainBody(msgData.payload).slice(0, 2000).trim();
    if (fromEmail && !fromEmail.includes('mailer-daemon') && !fromEmail.includes('noreply')) {
      results.push({ id: m.id, threadId: m.threadId, from, fromEmail, subject, body });
    }
  }
  return results;
}

export async function learnEmailStyleWithAI(params: {
  department: string;
  email: string;
  samplesText: string;
}): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not configured');

  const client = new Anthropic({ apiKey });
  const msg = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 700,
    messages: [
      {
        role: 'user',
        content: `Analyze these previous sent emails from our ${params.department} department mailbox (${params.email}) at NexGen Consultants (Australian Education & Migration CRM).
Summarize the exact writing style, subject line format, greeting, bullet/paragraph structure, tone, and sign-off/signature so an AI Email Agent can replicate this exact style in future emails.

Previous Sent Emails:
${params.samplesText.slice(0, 8000)}`,
      },
    ],
  });

  return msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
}

export async function draftDepartmentEmailWithAI(params: {
  department: string;
  senderName: string;
  senderEmail: string;
  learnedStyle?: string | null;
  signature?: string | null;
  purpose: string;
  recipientEmail: string;
  studentSummary: string;
  customNotes?: string;
}): Promise<{ subject: string; body: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not configured');

  const client = new Anthropic({ apiKey });
  const msg = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 900,
    messages: [
      {
        role: 'user',
        content: `You are the ${params.department} Email Agent for NexGen Consultants (${params.senderName} <${params.senderEmail}>).
Draft a ready-to-send professional email for purpose: "${params.purpose}".
Recipient: ${params.recipientEmail}

Learned Style Guide from Past Emails:
${params.learnedStyle || 'Clear, polite, concise Australian education & migration consultancy style.'}

Signature to end with:
${params.signature || `Regards,\n${params.senderName}\nNexGen Consultants`}

Student / Application Context:
${params.studentSummary}

Extra Instructions:
${params.customNotes || 'None'}

Return STRICT JSON only:
{
  "subject": "Email subject line",
  "body": "Full plain-text email body including greeting and signature"
}`,
      },
    ],
  });

  const text = msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI failed to generate valid email JSON');
  return JSON.parse(match[0]) as { subject: string; body: string };
}

export async function sendEmailViaMailbox(params: {
  mailboxId: string;
  to: string;
  subject: string;
  body: string;
}): Promise<{ via: 'GOOGLE_WORKSPACE' | 'RESEND' }> {
  const mailbox = await prisma.departmentMailbox.findUnique({ where: { id: params.mailboxId } });
  if (!mailbox) throw new Error('Mailbox not found');

  if (mailbox.refreshToken && isGoogleOAuthConfigured()) {
    const accessToken = await getValidGmailAccessToken(mailbox.id);
    const rawLines = [
      `From: ${mailbox.displayName} <${mailbox.email}>`,
      `To: ${params.to}`,
      `Subject: ${params.subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      params.body,
    ].join('\r\n');

    const encodedMessage = Buffer.from(rawLines, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encodedMessage }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gmail send failed: ${errText}`);
    }
    return { via: 'GOOGLE_WORKSPACE' };
  }

  // Fallback to Resend if Google Workspace OAuth is not yet connected
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    throw new Error('Connect Google Workspace OAuth or configure RESEND_API_KEY to send emails.');
  }

  const fromEmail = process.env.EMAIL_FROM || mailbox.email;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `${mailbox.displayName} <${fromEmail}>`,
      to: [params.to],
      reply_to: mailbox.email,
      subject: params.subject,
      text: params.body,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend failed: ${errText}`);
  }
  return { via: 'RESEND' };
}
