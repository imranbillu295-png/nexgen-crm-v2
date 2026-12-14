import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import crypto from 'crypto';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const student = await prisma.student.findUnique({
    where: { id: params.id },
    include: {
      branch: true,
      counsellor: { select: { id: true, name: true } },
      counsellingNotes: { orderBy: { createdAt: 'desc' } },
      applications: { include: { provider: true, course: true, intake: true } },
      documents: { orderBy: { createdAt: 'desc' } },
      uploadTokens: { orderBy: { createdAt: 'desc' }, take: 3 },
      migrationCases: { include: { notes: true } },
      visaRecords: true,
      artCases: true,
      jrpCases: true,
      skillsAssessments: true,
      tasks: { orderBy: { dueDate: 'asc' } },
      invoices: { include: { items: true } },
      communicationLogs: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!student) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(student);
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  if (body.action === 'ADD_NOTE') {
    const note = await prisma.counsellingNote.create({
      data: {
        studentId: params.id,
        author: user.name,
        content: String(body.content || '').toUpperCase(),
      },
    });
    return NextResponse.json(note, { status: 201 });
  }

  if (body.action === 'GENERATE_UPLOAD_TOKEN') {
    const token = crypto.randomBytes(16).toString('hex');
    const created = await prisma.uploadToken.create({
      data: {
        token,
        studentId: params.id,
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    });
    return NextResponse.json(created, { status: 201 });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const updated = await prisma.student.update({
    where: { id: params.id },
    data: {
      ...(body.paymentStatus ? { paymentStatus: String(body.paymentStatus).toUpperCase() } : {}),
      ...(body.coeStatus ? { coeStatus: String(body.coeStatus).toUpperCase() } : {}),
      ...(body.onshoreStatus ? { onshoreStatus: String(body.onshoreStatus).toUpperCase() } : {}),
      ...(body.currentVisa ? { currentVisa: String(body.currentVisa).toUpperCase() } : {}),
    },
  });

  return NextResponse.json(updated);
}
