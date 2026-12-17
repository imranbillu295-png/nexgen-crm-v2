import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessWhatsAppOffshore } from '@/lib/rbac';

export async function GET() {
  const user = await getCurrentUser();
  if (!canAccessWhatsAppOffshore(user)) {
    return NextResponse.json({ error: 'Offshore Hyderabad Access Only' }, { status: 403 });
  }
  const items = await prisma.whatsAppQuery.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!canAccessWhatsAppOffshore(user)) {
    return NextResponse.json({ error: 'Offshore Hyderabad Access Only' }, { status: 403 });
  }
  const body = await req.json();
  const created = await prisma.whatsAppQuery.create({
    data: {
      clientName: String(body.clientName || '').toUpperCase(),
      phone: String(body.phone || ''),
      queryText: String(body.queryText || '').toUpperCase(),
      quickNotes: body.quickNotes ? String(body.quickNotes).toUpperCase() : null,
      status: String(body.status || 'NEW').toUpperCase(),
      assignedTo: user?.name || 'FRONT DESK',
      branchCode: 'HYDERABAD',
    },
  });
  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!canAccessWhatsAppOffshore(user)) {
    return NextResponse.json({ error: 'Offshore Hyderabad Access Only' }, { status: 403 });
  }
  const body = await req.json();
  const updated = await prisma.whatsAppQuery.update({
    where: { id: body.id },
    data: {
      ...(body.status ? { status: String(body.status).toUpperCase() } : {}),
      ...(body.quickNotes !== undefined ? { quickNotes: String(body.quickNotes).toUpperCase() } : {}),
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!canAccessWhatsAppOffshore(user)) {
    return NextResponse.json({ error: 'Offshore Hyderabad Access Only' }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Query id required' }, { status: 400 });
  await prisma.whatsAppQuery.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
