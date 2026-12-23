export interface DownloadedIntakeFile {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}

const DRIVE_URL_REGEX =
  /https?:\/\/(?:drive|docs)\.google\.com\/[^\s"'<>)]+/gi;

/**
 * Extracts unique Google Drive and Google Docs URLs from free-form text or email bodies.
 */
export function extractDriveUrls(text: string): string[] {
  if (!text) return [];
  const matches = text.match(DRIVE_URL_REGEX) || [];
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;]+$/, ''))));
}

function parseDriveId(url: string): { kind: 'folder' | 'doc' | 'file'; id: string } | null {
  const folderMatch = url.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return { kind: 'folder', id: folderMatch[1] };

  const docMatch = url.match(/docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/);
  if (docMatch) return { kind: 'doc', id: docMatch[1] };

  const fileMatch =
    url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (fileMatch) return { kind: 'file', id: fileMatch[1] };

  return null;
}

function inferFileName(res: Response, fallbackId: string, mimeType: string): string {
  const disp = res.headers.get('content-disposition') || '';
  const match = disp.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)/i);
  if (match?.[1]) return decodeURIComponent(match[1].trim());
  const ext = mimeType.includes('pdf')
    ? 'pdf'
    : mimeType.includes('png')
    ? 'png'
    : mimeType.includes('webp')
    ? 'webp'
    : 'jpg';
  return `drive-${fallbackId}.${ext}`;
}

async function downloadSingleDriveFile(fileId: string, isGoogleDoc = false): Promise<DownloadedIntakeFile | null> {
  const targetUrl = isGoogleDoc
    ? `https://docs.google.com/document/d/${fileId}/export?format=pdf`
    : `https://drive.google.com/uc?export=download&id=${fileId}`;

  let res = await fetch(targetUrl, { redirect: 'follow' });
  if (!res.ok) return null;

  let contentType = (res.headers.get('content-type') || '').toLowerCase();

  // Handle Google Drive virus-scan confirmation page for larger files
  if (contentType.includes('text/html') && !isGoogleDoc) {
    const html = await res.text();
    const confirmMatch = html.match(/confirm=([0-9A-Za-z_-]+)/);
    const uuidMatch = html.match(/uuid=([0-9A-Za-z_-]+)/);
    if (confirmMatch) {
      const retryUrl = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=${confirmMatch[1]}${
        uuidMatch ? `&uuid=${uuidMatch[1]}` : ''
      }`;
      res = await fetch(retryUrl, { redirect: 'follow' });
      if (!res.ok) return null;
      contentType = (res.headers.get('content-type') || '').toLowerCase();
    } else {
      return null;
    }
  }

  if (contentType.includes('text/html')) return null;

  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length === 0) return null;

  const mimeType = contentType.split(';')[0].trim() || 'application/pdf';
  const fileName = inferFileName(res, fileId, mimeType);
  return { buffer, fileName, mimeType };
}

async function downloadPublicDriveFolder(folderId: string, limit = 8): Promise<DownloadedIntakeFile[]> {
  const folderUrl = `https://drive.google.com/drive/folders/${folderId}`;
  const res = await fetch(folderUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    redirect: 'follow',
  });
  if (!res.ok) return [];

  const html = await res.text();
  const idMatches = Array.from(
    new Set(
      Array.from(html.matchAll(/\["([a-zA-Z0-9_-]{20,45})"/g))
        .map((m) => m[1])
        .filter((id) => id !== folderId)
    )
  ).slice(0, limit);

  const results: DownloadedIntakeFile[] = [];
  for (const id of idMatches) {
    const file = await downloadSingleDriveFile(id);
    if (file) results.push(file);
  }
  return results;
}

/**
 * Downloads supported PDF/image documents from a Google Drive file, Google Doc, public folder, or direct URL.
 */
export async function fetchFilesFromUrl(url: string): Promise<DownloadedIntakeFile[]> {
  const parsed = parseDriveId(url);
  if (parsed) {
    if (parsed.kind === 'folder') {
      return downloadPublicDriveFolder(parsed.id);
    }
    const single = await downloadSingleDriveFile(parsed.id, parsed.kind === 'doc');
    return single ? [single] : [];
  }

  // Fallback for direct attachment URLs
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) return [];
  const mimeType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!mimeType.includes('pdf') && !mimeType.startsWith('image/')) return [];
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length === 0) return [];
  return [{ buffer, fileName: inferFileName(res, 'attachment', mimeType), mimeType }];
}
