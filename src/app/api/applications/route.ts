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
