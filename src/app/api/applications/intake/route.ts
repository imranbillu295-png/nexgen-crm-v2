import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { processAdmissionIntake } from '@/lib/admissionIntake';
import type { DownloadedIntakeFile } from '@/lib/driveIntake';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

/**
 * Authenticated CRM endpoint to auto-create/fill a Student & Admission Application
 * from uploaded documents, Google Drive links, and email text.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await req.formData();
    const uploadedFiles = formData.getAll('files').filter((f): f is File => f instanceof File);

    const files: DownloadedIntakeFile[] = [];
    for (const f of uploadedFiles.slice(0, 8)) {
      const buffer = Buffer.from(await f.arrayBuffer());
      files.push({
        buffer,
        fileName: f.name,
        mimeType: f.type || 'application/pdf',
      });
    }

    const driveUrlsRaw = String(formData.get('driveUrls') || '');
    const driveUrls = driveUrlsRaw
      .split(/[\s,]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith('http'));

    const result = await processAdmissionIntake({
      files,
      driveUrls,
      emailFrom: String(formData.get('senderEmail') || '').trim() || null,
      emailSubject: String(formData.get('emailSubject') || '').trim() || null,
      emailBody: String(formData.get('emailBody') || '').trim() || null,
      branchId: user.branchId || null,
      userId: user.id,
      userName: user.name,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to process intake';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
