import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

const VALID_ROLES = ['SUPER_ADMIN', 'BRANCH_MANAGER', 'COUNSELLOR', 'FRONT_DESK', 'VISA_OFFICER'];

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  const [users, branches] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        branchId: true,
        createdAt: true,
        branch: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    }),
    prisma.branch.findMany({
      select: { id: true, code: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return NextResponse.json({ users, branches });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  const body = await req.json();
  const targetId = String(body.id || '');
  if (!targetId) return NextResponse.json({ error: 'User id required' }, { status: 400 });

  if (targetId === user.id && body.active === false) {
    return NextResponse.json({ error: 'Cannot deactivate your own Super Admin account' }, { status: 400 });
  }

  if (body.role !== undefined && !VALID_ROLES.includes(String(body.role))) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: targetId },
    data: {
      ...(body.role !== undefined ? { role: String(body.role) } : {}),
      ...(body.branchId !== undefined ? { branchId: body.branchId || null } : {}),
      ...(body.active !== undefined ? { active: Boolean(body.active) } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      branchId: true,
      branch: { select: { id: true, code: true, name: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'UPDATE',
      entity: 'User',
      entityId: updated.id,
      details: `Updated user ${updated.name} (${updated.email}): role=${updated.role}, active=${updated.active}, branch=${updated.branch?.name || 'NONE'}`,
    },
  });

  return NextResponse.json(updated);
}
