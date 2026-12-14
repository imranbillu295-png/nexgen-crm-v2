import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const updated = await prisma.appointment.update({
    where: { id: params.id },
    data: {
      ...(body.discussionNotes !== undefined
        ? { discussionNotes: String(body.discussionNotes).toUpperCase() }
        : {}),
      ...(body.status ? { status: String(body.status).toUpperCase() } : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { target } = await req.json(); // ADMISSION | MIGRATION
  const appt = await prisma.appointment.findUnique({ where: { id: params.id } });
  if (!appt) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const parts = appt.clientName.trim().split(' ');
  const firstName = parts[0] || 'CLIENT';
  const lastName = parts.slice(1).join(' ') || 'APPT';
  const count = await prisma.student.count();
  const studentCode = `NXG-2026-${String(count + 1).padStart(3, '0')}`;

  const student = await prisma.student.create({
    data: {
      studentCode,
      firstName,
      lastName,
      email: appt.clientEmail,
      phone: appt.clientPhone,
      currentVisa: target === 'MIGRATION' ? '485' : '500',
      onshoreStatus: 'ONSHORE',
      paymentStatus: 'PENDING',
      coeStatus: target === 'ADMISSION' ? 'PENDING' : 'NA',
      branchId: appt.branchId,
      counsellorId: user.id,
    },
  });

  if (target === 'MIGRATION') {
    const migCount = await prisma.migrationCase.count();
    await prisma.migrationCase.create({
      data: {
        caseNumber: `MIG-2026-${100 + migCount + 1}`,
        studentId: student.id,
        visaSubclass: '485',
        onshoreStatus: 'ONSHORE',
        stage: 'INTAKE',
        paymentStatus: 'PENDING',
        branchId: appt.branchId,
        officerId: user.id,
      },
    });
  }

  await prisma.appointment.update({
    where: { id: appt.id },
    data: {
      status: target === 'MIGRATION' ? 'CONVERTED_MIGRATION' : 'CONVERTED_ADMISSION',
      convertedId: student.id,
    },
  });

  return NextResponse.json({ student });
}
