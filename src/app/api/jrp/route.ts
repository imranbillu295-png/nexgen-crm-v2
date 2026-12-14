import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const items = await prisma.jrpCase.findMany({
    include: { student: true },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json(items);
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const updated = await prisma.jrpCase.update({
    where: { id: body.id },
    data: {
      ...(body.currentStep ? { currentStep: String(body.currentStep).toUpperCase() } : {}),
      ...(body.psaStatus ? { psaStatus: body.psaStatus } : {}),
      ...(body.jreStatus ? { jreStatus: body.jreStatus } : {}),
      ...(body.jrwaStatus ? { jrwaStatus: body.jrwaStatus } : {}),
      ...(body.jrfaStatus ? { jrfaStatus: body.jrfaStatus } : {}),
    },
    include: { student: true },
  });
  return NextResponse.json(updated);
}
