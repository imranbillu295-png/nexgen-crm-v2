import { mkdir, writeFile } from 'fs/promises';
import path from 'path';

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
