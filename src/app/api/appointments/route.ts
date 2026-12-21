import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import { scheduleAppointmentReminder } from '@/lib/reminderQueue';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const appointments = await prisma.appointment.findMany({
    where: getBranchFilter(user),
    include: { branch: true },
    orderBy: { scheduledAt: 'asc' },
  });
  return NextResponse.json(appointments);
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

  const created = await prisma.appointment.create({
    data: {
      clientName: String(body.clientName || '').toUpperCase(),
      clientPhone: String(body.clientPhone || ''),
      clientEmail: body.clientEmail ? String(body.clientEmail).toLowerCase() : null,
      mode: String(body.mode || 'IN_PERSON').toUpperCase(),
      scheduledAt: new Date(body.scheduledAt || Date.now()),
      staffName: String(body.staffName || 'ADMIN').toUpperCase(),
      staffId: user.id,
      branchId,
      discussionNotes: body.discussionNotes ? String(body.discussionNotes).toUpperCase() : '',
    },
  });

  await scheduleAppointmentReminder(created.id);

  return NextResponse.json(created, { status: 201 });
}
