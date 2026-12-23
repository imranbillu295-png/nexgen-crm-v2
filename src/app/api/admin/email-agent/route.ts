import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/rbac';
import { toLowerEmail } from '@/lib/format';
import { isGoogleOAuthConfigured } from '@/lib/emailAgent';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }

  const [mailboxes, students] = await Promise.all([
    prisma.departmentMailbox.findMany({ orderBy: { createdAt: 'asc' } }),
    prisma.student.findMany({
      take: 50,
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        studentCode: true,
        firstName: true,
        lastName: true,
        email: true,
        collegeProvider: true,
        courseName: true,
        applications: {
          take: 1,
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            driveLink: true,
            offerStatus: true,
            coeStatus: true,
            provider: { select: { name: true } },
            course: { select: { name: true } },
          },
        },
        documents: {
          select: { id: true, category: true, fileName: true, fileUrl: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    googleOAuthConfigured: isGoogleOAuthConfigured(),
    mailboxes: mailboxes.map((m) => ({
      id: m.id,
      department: m.department,
      displayName: m.displayName,
      email: m.email,
      provider: m.provider,
      isConnected: Boolean(m.refreshToken),
      signature: m.signature,
      sampleEmails: m.sampleEmails,
      learnedStyle: m.learnedStyle,
      autoFollowUpEnabled: m.autoFollowUpEnabled,
      isActive: m.isActive,
      lastSyncedAt: m.lastSyncedAt,
    })),
    students,
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }

  const body = await req.json();
  const email = toLowerEmail(body.email);
  const displayName = String(body.displayName || '').trim();
  const department = String(body.department || 'ADMIN').trim().toUpperCase();

  if (!email || !displayName) {
    return NextResponse.json({ error: 'Department Name and Email are required' }, { status: 400 });
  }

  const created = await prisma.departmentMailbox.create({
    data: {
      department,
      displayName,
      email,
      signature: body.signature ? String(body.signature) : null,
      sampleEmails: body.sampleEmails ? String(body.sampleEmails) : null,
      autoFollowUpEnabled: Boolean(body.autoFollowUpEnabled),
    },
  });

  return NextResponse.json({ ...created, accessToken: undefined, refreshToken: undefined }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }

  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: 'Mailbox id required' }, { status: 400 });

  const updated = await prisma.departmentMailbox.update({
    where: { id: String(body.id) },
    data: {
      ...(body.department !== undefined ? { department: String(body.department).toUpperCase() } : {}),
      ...(body.displayName !== undefined ? { displayName: String(body.displayName).trim() } : {}),
      ...(body.signature !== undefined ? { signature: body.signature || null } : {}),
      ...(body.sampleEmails !== undefined ? { sampleEmails: body.sampleEmails || null } : {}),
      ...(body.learnedStyle !== undefined ? { learnedStyle: body.learnedStyle || null } : {}),
      ...(body.autoFollowUpEnabled !== undefined
        ? { autoFollowUpEnabled: Boolean(body.autoFollowUpEnabled) }
        : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
    },
  });

  return NextResponse.json({ ...updated, accessToken: undefined, refreshToken: undefined });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Mailbox id required' }, { status: 400 });
  await prisma.departmentMailbox.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
