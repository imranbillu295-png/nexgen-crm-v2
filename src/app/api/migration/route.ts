import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const cases = await prisma.migrationCase.findMany({
    where: getBranchFilter(user),
    include: { student: true, branch: true, officer: { select: { name: true } }, notes: { orderBy: { createdAt: 'desc' } } },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json(cases);
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  if (body.note) {
    await prisma.migrationNote.create({
      data: {
        migrationCaseId: body.id,
        author: user.name,
        content: String(body.note).toUpperCase(),
      },
    });
  }
  const updated = await prisma.migrationCase.update({
    where: { id: body.id },
    data: {
      ...(body.stage ? { stage: String(body.stage).toUpperCase() } : {}),
      ...(body.paymentStatus ? { paymentStatus: String(body.paymentStatus).toUpperCase() } : {}),
    },
    include: { student: true, notes: { orderBy: { createdAt: 'desc' } } },
  });
  return NextResponse.json(updated);
}
