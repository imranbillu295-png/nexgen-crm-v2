import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdminRole } from '@/lib/rbac';
import { sendCoeReceivedOnboarding } from '@/lib/onboardingAutomation';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const branchWhere =
    user.role === 'SUPER_ADMIN' || !user.branchId ? {} : { student: { branchId: user.branchId } };
  const items = await prisma.application.findMany({
    where: branchWhere,
    include: { student: true, provider: true, course: true, intake: true },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const studentId = String(body.studentId || '').trim();
  const providerName = String(body.providerName || '').trim();
  const courseName = String(body.courseName || '').trim();

  if (!studentId || !providerName || !courseName) {
    return NextResponse.json({ error: 'Student, College/Provider, and Course are required' }, { status: 400 });
  }

  let provider = await prisma.provider.findFirst({
    where: { name: { equals: providerName, mode: 'insensitive' } },
  });
  if (!provider) {
    provider = await prisma.provider.create({
      data: { name: providerName, city: 'Melbourne', state: 'VIC' },
    });
  }

  let course = await prisma.course.findFirst({
    where: { providerId: provider.id, name: { equals: courseName, mode: 'insensitive' } },
  });
  if (!course) {
    course = await prisma.course.create({
      data: {
        providerId: provider.id,
        name: courseName,
        level: 'Diploma',
        durationWks: 52,
        tuitionFee: 0,
      },
    });
  }

  let intakeId: string | null = null;
  const intakeLabel = String(body.intakeLabel || '').trim();
  if (intakeLabel) {
    let intake = await prisma.intake.findFirst({
      where: { courseId: course.id, label: { equals: intakeLabel, mode: 'insensitive' } },
    });
    if (!intake) {
      intake = await prisma.intake.create({
        data: { courseId: course.id, label: intakeLabel.toUpperCase(), startDate: new Date().toISOString().slice(0, 10) },
      });
    }
    intakeId = intake.id;
  }

  const offerStatus = String(body.offerStatus || 'APPLIED').toUpperCase();
  const coeStatus = String(body.coeStatus || 'PENDING').toUpperCase();
  const tuitionStatus = String(body.tuitionStatus || 'PENDING').toUpperCase();

  const created = await prisma.application.create({
    data: {
      studentId,
      providerId: provider.id,
      courseId: course.id,
      intakeId,
      offerStatus,
      coeStatus,
      tuitionStatus,
      referenceNo: body.referenceNo ? String(body.referenceNo).trim().toUpperCase() : null,
    },
    include: { student: true, provider: true, course: true, intake: true },
  });

  if (coeStatus === 'RECEIVED') {
    try {
      await sendCoeReceivedOnboarding({
        studentId: created.studentId,
        firstName: created.student.firstName,
        lastName: created.student.lastName,
        phone: created.student.phone,
        email: created.student.email,
        collegeProvider: created.provider.name,
        courseName: created.course.name,
        coeNumber: created.referenceNo,
      });
    } catch {}
  }

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAdminRole(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin or Branch Manager access required' }, { status: 403 });
  }
  const body = await req.json();
  const updated = await prisma.application.update({
    where: { id: body.id },
    data: {
      ...(body.offerStatus ? { offerStatus: String(body.offerStatus).toUpperCase() } : {}),
      ...(body.coeStatus ? { coeStatus: String(body.coeStatus).toUpperCase() } : {}),
      ...(body.tuitionStatus ? { tuitionStatus: String(body.tuitionStatus).toUpperCase() } : {}),
    },
    include: { student: true, provider: true, course: true, intake: true },
  });
  if (updated.coeStatus === 'RECEIVED') {
    await sendCoeReceivedOnboarding({
      studentId: updated.studentId,
      firstName: updated.student.firstName,
      lastName: updated.student.lastName,
      phone: updated.student.phone,
      email: updated.student.email,
      collegeProvider: updated.provider.name,
      courseName: updated.course.name,
      coeNumber: updated.referenceNo,
    });
  }

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAdminRole(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin or Branch Manager access required' }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Application id required' }, { status: 400 });
  await prisma.application.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
