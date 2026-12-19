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

  const invoices = await prisma.invoice.findMany({
    include: { student: true, branch: true, items: true, bankAccount: true },
    orderBy: { createdAt: 'desc' },
  });

  // Compute Monthly Revenue Breakdown
  const monthlyMap = new Map<string, { month: string; billed: number; collected: number; pending: number }>();
  let totalBilled = 0;
  let totalCollected = 0;
  let totalPending = 0;

  for (const inv of invoices) {
    if (inv.status === 'VOID') continue;
    const monthKey = new Date(inv.createdAt).toLocaleDateString('en-AU', {
      month: 'short',
      year: 'numeric',
    });
    const entry = monthlyMap.get(monthKey) ?? { month: monthKey, billed: 0, collected: 0, pending: 0 };
    const due = Math.max(0, inv.totalAmount - inv.paidAmount);
    entry.billed += inv.totalAmount;
    entry.collected += inv.paidAmount;
    entry.pending += due;
    monthlyMap.set(monthKey, entry);

    totalBilled += inv.totalAmount;
    totalCollected += inv.paidAmount;
    totalPending += due;
  }

  return NextResponse.json({
    invoices,
    summary: {
      totalBilled,
      totalCollected,
      totalPending,
      monthlyBreakdown: Array.from(monthlyMap.values()),
    },
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !canAccessFinancials(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const student = await prisma.student.findUnique({ where: { id: body.studentId } });
  if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 });

  const rawItems: { description: string; quantity: number; unitPrice: number }[] = body.items || [];
  if (rawItems.length === 0) {
    return NextResponse.json({ error: 'At least one invoice item is required' }, { status: 400 });
  }

  const items = rawItems.map((it) => {
    const qty = Math.max(1, Number(it.quantity) || 1);
    const price = Math.max(0, Number(it.unitPrice) || 0);
    return {
      description: toTitleCase(it.description),
      quantity: qty,
      unitPrice: price,
      amount: qty * price,
    };
  });

  const totalAmount = items.reduce((sum, it) => sum + it.amount, 0);
  const paidAmount = Math.min(totalAmount, Math.max(0, Number(body.paidAmount) || 0));
  const status = paidAmount >= totalAmount ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';

  const count = await prisma.invoice.count();
  const invoiceNumber = `INV-2026-${String(count + 1).padStart(4, '0')}`;

  const created = await prisma.invoice.create({
    data: {
      invoiceNumber,
      studentId: student.id,
      branchId: student.branchId,
      status,
      dueDate: body.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      totalAmount,
      paidAmount,
      bankAccountId: body.bankAccountId || null,
      notes: body.notes ? toTitleCase(body.notes) : null,
      items: { create: items },
    },
    include: { student: true, branch: true, items: true, bankAccount: true },
  });

  if (paidAmount > 0 && body.bankAccountId) {
    await prisma.bankAccount.update({
      where: { id: body.bankAccountId },
      data: { balance: { increment: paidAmount } },
    });
  }

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'Invoice',
      entityId: created.id,
      details: `Created invoice ${invoiceNumber} for $${totalAmount.toFixed(2)}`,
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
  const existing = await prisma.invoice.findUnique({ where: { id: body.id } });
  if (!existing) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });

  const newPaid = body.paidAmount !== undefined ? Number(body.paidAmount) : existing.paidAmount;
  const newStatus =
    body.status ||
    (newPaid >= existing.totalAmount ? 'PAID' : newPaid > 0 ? 'PARTIAL' : 'UNPAID');

  const updated = await prisma.invoice.update({
    where: { id: body.id },
    data: {
      paidAmount: newPaid,
      status: newStatus,
      ...(body.dueDate !== undefined ? { dueDate: body.dueDate } : {}),
      ...(body.bankAccountId !== undefined ? { bankAccountId: body.bankAccountId || null } : {}),
      ...(body.notes !== undefined ? { notes: body.notes ? toTitleCase(body.notes) : null } : {}),
    },
    include: { student: true, branch: true, items: true, bankAccount: true },
  });

  const delta = newPaid - existing.paidAmount;
  if (delta > 0 && (body.bankAccountId || existing.bankAccountId)) {
    await prisma.bankAccount.update({
      where: { id: body.bankAccountId || existing.bankAccountId! },
      data: { balance: { increment: delta } },
    });
  }

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !canAccessFinancials(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Invoice id required' }, { status: 400 });

  await prisma.invoice.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
