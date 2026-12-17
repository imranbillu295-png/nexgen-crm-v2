import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdminRole } from '@/lib/rbac';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const items = await prisma.application.findMany({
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
