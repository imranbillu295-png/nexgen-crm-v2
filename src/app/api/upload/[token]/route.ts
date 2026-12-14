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

  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  await mkdir(uploadDir, { recursive: true });
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  await writeFile(path.join(uploadDir, safeName), buffer);

  const doc = await prisma.document.create({
    data: {
      studentId: tokenRow.studentId,
      category,
      fileName: file.name.toUpperCase(),
      fileUrl: `/uploads/${safeName}`,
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
