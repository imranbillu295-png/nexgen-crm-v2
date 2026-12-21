import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const tasks = await prisma.task.findMany({
    where: getBranchFilter(user),
    include: { student: true, assignedTo: { select: { name: true } }, branch: true },
    orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
  });
  return NextResponse.json(tasks);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const branchId = body.branchId || user.branchId || (await prisma.branch.findFirst())?.id;
  if (!branchId) return NextResponse.json({ error: 'Branch required' }, { status: 400 });

  const task = await prisma.task.create({
    data: {
      title: String(body.title || '').toUpperCase(),
      description: body.description ? String(body.description).toUpperCase() : null,
      priority: String(body.priority || 'MEDIUM').toUpperCase(),
      status: 'OPEN',
      dueDate: new Date(body.dueDate || Date.now() + 86400000),
      studentId: body.studentId || null,
      enquiryId: body.enquiryId || null,
      nextAction: body.nextAction || null,
      assignedToId: body.assignedToId !== undefined ? (body.assignedToId || null) : user.id,
      branchId,
    },
  });
  return NextResponse.json(task, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const updated = await prisma.task.update({
    where: { id: body.id },
    data: {
      ...(body.status ? { status: String(body.status).toUpperCase() } : {}),
      ...(body.title ? { title: String(body.title).trim() } : {}),
      ...(body.priority ? { priority: String(body.priority).toUpperCase() } : {}),
      ...(body.dueDate ? { dueDate: new Date(body.dueDate) } : {}),
      ...(body.outcome !== undefined ? { outcome: body.outcome || null } : {}),
      ...(body.nextAction !== undefined ? { nextAction: body.nextAction || null } : {}),
      ...(body.assignedToId !== undefined ? { assignedToId: body.assignedToId || null } : {}),
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Task id required' }, { status: 400 });
  await prisma.task.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
