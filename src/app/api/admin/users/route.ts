import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/rbac';
import bcrypt from 'bcryptjs';
import { toLowerEmail, toTitleCase } from '@/lib/format';

const VALID_ROLES = ['SUPER_ADMIN', 'BRANCH_MANAGER', 'COUNSELLOR', 'FRONT_DESK', 'VISA_OFFICER'];

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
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

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  const body = await req.json();
  const name = toTitleCase(String(body.name || '').trim());
  const email = toLowerEmail(String(body.email || '').trim());
  const password = String(body.password || '');
  const role = String(body.role || 'COUNSELLOR');
  const branchId = body.branchId ? String(body.branchId) : null;

  if (!name || !email || password.length < 6) {
    return NextResponse.json(
      { error: 'Name, valid email, and password (min 6 characters) are required.' },
      { status: 400 }
    );
  }
  if (!VALID_ROLES.includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: 'A staff account with this email already exists.' }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const created = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
      branchId,
      active: true,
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
      action: 'CREATE',
      entity: 'User',
      entityId: created.id,
      details: `Added new staff ${created.name} (${created.email}) as ${created.role}`,
    },
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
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

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  const targetId = req.nextUrl.searchParams.get('id');
  if (!targetId) return NextResponse.json({ error: 'User id required' }, { status: 400 });
  if (targetId === user.id) {
    return NextResponse.json({ error: 'Cannot delete your own Super Admin account' }, { status: 400 });
  }

  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, name: true, email: true },
  });
  if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  await prisma.$transaction([
    prisma.enquiry.updateMany({ where: { assignedToId: targetId }, data: { assignedToId: null } }),
    prisma.student.updateMany({ where: { counsellorId: targetId }, data: { counsellorId: null } }),
    prisma.migrationCase.updateMany({ where: { officerId: targetId }, data: { officerId: null } }),
    prisma.appointment.updateMany({ where: { staffId: targetId }, data: { staffId: null } }),
    prisma.task.updateMany({ where: { assignedToId: targetId }, data: { assignedToId: null } }),
    prisma.auditLog.updateMany({ where: { userId: targetId }, data: { userId: null } }),
    prisma.communicationLog.updateMany({ where: { userId: targetId }, data: { userId: null } }),
    prisma.user.delete({ where: { id: targetId } }),
  ]);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'DELETE',
      entity: 'User',
      entityId: target.id,
      details: `Deleted staff account ${target.name} (${target.email})`,
    },
  });

  return NextResponse.json({ ok: true });
}
