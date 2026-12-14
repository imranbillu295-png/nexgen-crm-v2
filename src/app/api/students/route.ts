import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const students = await prisma.student.findMany({
    where: getBranchFilter(user),
    include: {
      branch: true,
      counsellor: { select: { id: true, name: true } },
      _count: { select: { applications: true, documents: true, migrationCases: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(students);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const branchId =
    body.branchId ||
    user.branchId ||
    (await prisma.branch.findFirst({ where: { code: 'MELBOURNE' } }))?.id;
  if (!branchId) return NextResponse.json({ error: 'Branch required' }, { status: 400 });

  const count = await prisma.student.count();
  const studentCode = `NXG-2026-${String(count + 1).padStart(3, '0')}`;

  const student = await prisma.student.create({
    data: {
      studentCode,
      firstName: String(body.firstName || '').toUpperCase(),
      lastName: String(body.lastName || '').toUpperCase(),
      email: body.email ? String(body.email).toLowerCase() : null,
      phone: String(body.phone || ''),
      nationality: body.nationality ? String(body.nationality).toUpperCase() : null,
      passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null,
      currentVisa: body.currentVisa ? String(body.currentVisa).toUpperCase() : '500',
      visaExpiry: body.visaExpiry || null,
      onshoreStatus: String(body.onshoreStatus || 'ONSHORE').toUpperCase(),
      paymentStatus: String(body.paymentStatus || 'PENDING').toUpperCase(),
      coeStatus: String(body.coeStatus || 'PENDING').toUpperCase(),
      branchId,
      counsellorId: user.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'Student',
      entityId: student.id,
      details: `CREATED STUDENT ${student.studentCode} (${student.firstName} ${student.lastName})`,
    },
  });

  return NextResponse.json(student, { status: 201 });
}
