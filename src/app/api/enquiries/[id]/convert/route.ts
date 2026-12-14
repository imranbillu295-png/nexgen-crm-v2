import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { target } = await req.json(); // 'ADMISSION' | 'MIGRATION'
  const enquiry = await prisma.enquiry.findUnique({ where: { id: params.id } });
  if (!enquiry) return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });

  const count = await prisma.student.count();
  const studentCode = `NXG-2026-${String(count + 1).padStart(3, '0')}`;

  const student = await prisma.student.create({
    data: {
      studentCode,
      firstName: enquiry.firstName,
      lastName: enquiry.lastName,
      email: enquiry.email,
      phone: enquiry.phone,
      currentVisa: enquiry.visaSubclass || '500',
      onshoreStatus: enquiry.branchId ? 'ONSHORE' : 'OFFSHORE',
      paymentStatus: 'PENDING',
      coeStatus: target === 'ADMISSION' ? 'PENDING' : 'NA',
      branchId: enquiry.branchId,
      counsellorId: enquiry.assignedToId || user.id,
    },
  });

  if (target === 'MIGRATION') {
    const migCount = await prisma.migrationCase.count();
    await prisma.migrationCase.create({
      data: {
        caseNumber: `MIG-2026-${100 + migCount + 1}`,
        studentId: student.id,
        visaSubclass: enquiry.visaSubclass || '485',
        onshoreStatus: 'ONSHORE',
        stage: 'INTAKE',
        paymentStatus: 'PENDING',
        branchId: enquiry.branchId,
        officerId: user.id,
      },
    });
  }

  const newStatus = target === 'MIGRATION' ? 'CONVERTED_TO_MIGRATION' : 'CONVERTED_TO_ADMISSION';
  await prisma.enquiry.update({
    where: { id: enquiry.id },
    data: { status: newStatus, convertedStudentId: student.id },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CONVERT',
      entity: 'Enquiry',
      entityId: enquiry.id,
      details: `CONVERTED ENQUIRY ${enquiry.firstName} ${enquiry.lastName} TO ${target} (${student.studentCode})`,
    },
  });

  return NextResponse.json({ student, status: newStatus });
}
