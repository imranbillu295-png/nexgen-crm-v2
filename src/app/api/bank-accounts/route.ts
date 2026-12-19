import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessFinancials } from '@/lib/rbac';
import { toTitleCase } from '@/lib/format';

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !canAccessFinancials(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const accounts = await prisma.bankAccount.findMany({
    include: { _count: { select: { invoices: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json(accounts);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !canAccessFinancials(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const created = await prisma.bankAccount.create({
    data: {
      bankName: toTitleCase(body.bankName),
      accountName: toTitleCase(body.accountName),
      bsbOrIfsc: String(body.bsbOrIfsc || '').trim().toUpperCase(),
      accountNumber: String(body.accountNumber || '').trim(),
      payId: body.payId ? String(body.payId).trim().toLowerCase() : null,
      currency: String(body.currency || 'AUD').toUpperCase(),
      status: String(body.status || 'LINKED').toUpperCase(),
      balance: Number(body.balance) || 0,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'BankAccount',
      entityId: created.id,
      details: `Linked bank account ${created.bankName} (${created.accountNumber})`,
    },
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !canAccessFinancials(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const updated = await prisma.bankAccount.update({
    where: { id: body.id },
    data: {
      ...(body.bankName !== undefined ? { bankName: toTitleCase(body.bankName) } : {}),
      ...(body.accountName !== undefined ? { accountName: toTitleCase(body.accountName) } : {}),
      ...(body.bsbOrIfsc !== undefined ? { bsbOrIfsc: String(body.bsbOrIfsc).toUpperCase() } : {}),
      ...(body.accountNumber !== undefined ? { accountNumber: String(body.accountNumber) } : {}),
      ...(body.payId !== undefined ? { payId: body.payId ? String(body.payId).toLowerCase() : null } : {}),
      ...(body.status !== undefined ? { status: String(body.status).toUpperCase() } : {}),
      ...(body.balance !== undefined ? { balance: Number(body.balance) } : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !canAccessFinancials(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'BankAccount id required' }, { status: 400 });

  await prisma.bankAccount.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
