import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { prisma } from '@/lib/prisma';

export interface ScannedUploadedDoc {
  fileName: string;
  fileUrl: string;
  fileSize: number;
  category: string;
}

/**
 * Infers a CRM document category from a file name.
 */
export function inferDocCategory(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.includes('passport')) return 'PASSPORT';
  if (lower.includes('coe')) return 'COE';
  if (lower.includes('visa') || lower.includes('vevo')) return 'VISA';
  if (
    lower.includes('transcript') ||
    lower.includes('marksheet') ||
    lower.includes('degree') ||
    lower.includes('ielts') ||
    lower.includes('pte')
  ) {
    return 'TRANSCRIPT';
  }
  return 'OTHER';
}

/**
 * Persists already-uploaded scanned documents onto a student record, skipping duplicates by fileName.
 */
export async function saveScannedDocsToStudent(
  studentId: string,
  scannedDocs: unknown,
  uploadedBy: string
) {
  if (!Array.isArray(scannedDocs) || scannedDocs.length === 0) return;
  for (const raw of scannedDocs) {
    if (!raw || typeof raw !== 'object') continue;
    const d = raw as Partial<ScannedUploadedDoc>;
    if (!d.fileName || !d.fileUrl) continue;
    const upperName = String(d.fileName).toUpperCase();
    const exists = await prisma.document.findFirst({
      where: { studentId, fileName: upperName },
      select: { id: true },
    });
    if (exists) continue;
    await prisma.document.create({
      data: {
        studentId,
        category: d.category || inferDocCategory(upperName),
        fileName: upperName,
        fileUrl: String(d.fileUrl),
        fileSize: Number(d.fileSize || 0),
        uploadedBy,
      },
    });
  }
}

/**
 * Uploads a file buffer to Supabase Storage when configured, falling back to local public/uploads.
 */
export async function uploadBufferToStorage(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<string> {
  const safeName = `${Date.now()}-${params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_BUCKET || 'documents';

  if (supabaseUrl && supabaseKey) {
    const base = supabaseUrl.replace(/\/$/, '');
    const uploadRes = await fetch(`${base}/storage/v1/object/${bucket}/${safeName}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': params.mimeType || 'application/octet-stream',
        'x-upsert': 'true',
      },
      body: new Uint8Array(params.buffer),
    });
    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(`Supabase upload failed: ${errText}`);
    }
    return `${base}/storage/v1/object/public/${bucket}/${safeName}`;
  }

  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, safeName), params.buffer);
  return `/uploads/${safeName}`;
}
