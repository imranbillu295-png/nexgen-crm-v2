import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { processAdmissionIntake } from '@/lib/admissionIntake';
import { fetchFilesFromUrl, type DownloadedIntakeFile } from '@/lib/driveIntake';

interface IncomingAttachment {
  fileName?: string;
  filename?: string;
  mimeType?: string;
  contentType?: string;
  contentBase64?: string;
  content?: string;
  url?: string;
}

/**
 * Webhook endpoint for automated Email / Google Drive admission document intake.
 * Accepts JSON payloads from Gmail/Resend/Make/Zapier with x-webhook-secret or Bearer token.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  const secretHeader =
    req.headers.get('x-webhook-secret') ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
  const expectedSecret = process.env.INTAKE_WEBHOOK_SECRET || process.env.CRON_SECRET;

  const isAuthorizedWebhook = Boolean(expectedSecret && secretHeader === expectedSecret);
  if (!user && !isAuthorizedWebhook) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const files: DownloadedIntakeFile[] = [];

    const rawAttachments: IncomingAttachment[] = Array.isArray(body.attachments)
      ? body.attachments
      : [];

    for (const att of rawAttachments.slice(0, 8)) {
      const fileName = att.fileName || att.filename || `attachment-${files.length + 1}.pdf`;
      const mimeType = att.mimeType || att.contentType || 'application/pdf';
      const b64 = att.contentBase64 || att.content;
      if (b64) {
        files.push({
          buffer: Buffer.from(b64, 'base64'),
          fileName,
          mimeType,
        });
      } else if (att.url) {
        const downloaded = await fetchFilesFromUrl(att.url);
        files.push(...downloaded);
      }
    }

    const driveUrls = Array.isArray(body.driveLinks)
      ? body.driveLinks.map(String)
      : body.driveLink
      ? [String(body.driveLink)]
      : [];

    const result = await processAdmissionIntake({
      files,
      driveUrls,
      emailFrom: body.from || body.senderEmail || null,
      emailSubject: body.subject || null,
      emailBody: body.text || body.body || body.html || null,
      branchId: user?.branchId || null,
      userId: user?.id || null,
      userName: user?.name || 'EMAIL_WEBHOOK',
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to process email intake';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
