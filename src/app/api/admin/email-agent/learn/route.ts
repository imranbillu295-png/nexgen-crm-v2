import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/rbac';
import {
  fetchRecentSentEmailsFromGmail,
  getValidGmailAccessToken,
  learnEmailStyleWithAI,
} from '@/lib/emailAgent';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const mailboxId = String(body.mailboxId || '').trim();
    if (!mailboxId) {
      return NextResponse.json({ error: 'mailboxId is required' }, { status: 400 });
    }

    const mailbox = await prisma.departmentMailbox.findUnique({ where: { id: mailboxId } });
    if (!mailbox) return NextResponse.json({ error: 'Mailbox not found' }, { status: 404 });

    let samplesText = String(body.sampleEmails || mailbox.sampleEmails || '').trim();
    let syncedFromGmail = 0;

    if (mailbox.refreshToken) {
      const accessToken = await getValidGmailAccessToken(mailbox.id);
      const sent = await fetchRecentSentEmailsFromGmail(accessToken, 10);
      if (sent.length > 0) {
        syncedFromGmail = sent.length;
        samplesText = sent
          .map(
            (s, idx) =>
              `--- Sample ${idx + 1} ---\nSubject: ${s.subject}\nTo: ${s.to}\n${s.body}`
          )
          .join('\n\n');
      }
    }

    if (!samplesText) {
      return NextResponse.json(
        {
          error:
            'Connect Google Workspace first or paste 1-3 sample previous emails so the AI can learn your format.',
        },
        { status: 400 }
      );
    }

    const learnedStyle = await learnEmailStyleWithAI({
      department: mailbox.department,
      email: mailbox.email,
      samplesText,
    });

    const updated = await prisma.departmentMailbox.update({
      where: { id: mailbox.id },
      data: {
        sampleEmails: samplesText,
        learnedStyle,
        lastSyncedAt: new Date(),
      },
    });

    return NextResponse.json({
      syncedFromGmail,
      learnedStyle: updated.learnedStyle,
      sampleEmails: updated.sampleEmails,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to learn email style';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
