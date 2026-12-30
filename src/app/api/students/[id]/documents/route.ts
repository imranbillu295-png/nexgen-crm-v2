import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { uploadBufferToStorage } from '@/lib/storage';
import { scanAndAutoFillStudentDoc } from '@/lib/docScanner';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const student = await prisma.student.findUnique({
      where: { id: params.id },
      select: { id: true },
    });
    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const category = String(formData.get('category') || 'OTHER').trim().toUpperCase() || 'OTHER';

    if (!file) {
      return NextResponse.json({ error: 'Please select a file to upload.' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const fileUrl = await uploadBufferToStorage({
      buffer,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
    });

    const doc = await prisma.document.create({
      data: {
        studentId: params.id,
        category,
        fileName: file.name.toUpperCase(),
        fileUrl,
        fileSize: buffer.length,
        uploadedBy: user.name || 'STAFF',
      },
    });

    let scanned = null;
    try {
      scanned = await scanAndAutoFillStudentDoc({
        studentId: params.id,
        buffer,
        mimeType: file.type || '',
        category,
        fileName: file.name,
      });
    } catch (scanErr) {
      console.error('[StaffDocUpload] AI scan failed (non-fatal):', scanErr);
    }

    return NextResponse.json({ ...doc, scanned }, { status: 201 });
  } catch (err) {
    console.error('[StaffDocUpload] Error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed. Please try again.' },
      { status: 500 }
    );
  }
}
