import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const updated = await prisma.enquiry.update({
    where: { id: params.id },
    data: {
      ...(body.status !== undefined ? { status: String(body.status).toUpperCase() } : {}),
      ...(body.notes !== undefined ? { notes: String(body.notes).toUpperCase() } : {}),
      ...(body.assignedToId !== undefined ? { assignedToId: body.assignedToId } : {}),
    },
    include: { branch: true, assignedTo: { select: { id: true, name: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'UPDATE',
      entity: 'Enquiry',
      entityId: updated.id,
      details: `UPDATED ENQUIRY ${updated.firstName} ${updated.lastName} -> ${updated.status}`,
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await prisma.enquiry.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
