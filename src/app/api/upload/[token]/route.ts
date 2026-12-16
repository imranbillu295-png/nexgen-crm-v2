import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';

export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const tokenRow = await prisma.uploadToken.findUnique({
    where: { token: params.token },
    include: { student: { select: { firstName: true, lastName: true, studentCode: true, documents: true } } },
  });

  if (!tokenRow || tokenRow.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Upload link is invalid or expired' }, { status: 404 });
  }
  return NextResponse.json(tokenRow);
}

export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const tokenRow = await prisma.uploadToken.findUnique({ where: { token: params.token } });
  if (!tokenRow || tokenRow.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Upload link is invalid or expired' }, { status: 404 });
  }

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  const category = String(formData.get('category') || 'OTHER').toUpperCase();

  if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 });

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

  let fileUrl = `/uploads/${safeName}`;

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_BUCKET || 'documents';

  if (supabaseUrl && supabaseKey) {
    const uploadRes = await fetch(
      `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/${bucket}/${safeName}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${supabaseKey}`,
          'Content-Type': file.type || 'application/octet-stream',
          'x-upsert': 'true',
        },
        body: buffer,
      }
    );
    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      return NextResponse.json({ error: `Supabase upload failed: ${errText}` }, { status: 500 });
    }
    fileUrl = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${safeName}`;
  } else {
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, safeName), buffer);
  }

  const doc = await prisma.document.create({
    data: {
      studentId: tokenRow.studentId,
      category,
      fileName: file.name.toUpperCase(),
      fileUrl,
      fileSize: buffer.length,
      uploadedBy: 'CLIENT_PORTAL',
    },
  });

  await prisma.uploadToken.update({
    where: { id: tokenRow.id },
    data: { usedCount: { increment: 1 } },
  });

  return NextResponse.json(doc, { status: 201 });
}
