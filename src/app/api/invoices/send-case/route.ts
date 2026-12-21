import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessFinancials } from '@/lib/rbac';
import { dispatchClientNotification } from '@/lib/messaging';

type CaseModule = 'MIGRATION' | 'JRP' | 'ART' | 'SKILLS';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!canAccessFinancials(user)) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  const body = await req.json();
  const moduleName = String(body.module || '').toUpperCase() as CaseModule;
  const caseId = String(body.caseId || '');
  const channel = String(body.channel || 'WHATSAPP').toUpperCase() as 'WHATSAPP' | 'EMAIL';

  if (!caseId || !['MIGRATION', 'JRP', 'ART', 'SKILLS'].includes(moduleName)) {
    return NextResponse.json({ error: 'Valid module and caseId required' }, { status: 400 });
  }

  let studentId = '';
  let branchId = user!.branchId || '';
  let clientName = '';
  let phone = '';
  let email = '';
  let serviceLabel = '';
  let totalCharges = 0;
  let paidAmount = 0;
  let existingInvNo = '';

  if (moduleName === 'MIGRATION') {
    const c = await prisma.migrationCase.findUnique({ where: { id: caseId }, include: { student: true } });
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    studentId = c.studentId;
    branchId = c.branchId;
    clientName = `${c.firstName || c.student.firstName} ${c.lastName || c.student.lastName}`.trim();
    phone = c.mobile || c.student.phone || '';
    email = c.email || c.student.email || '';
    serviceLabel = `Migration Case (${c.caseNumber}) — Visa Subclass ${c.visaSubclass}`;
    totalCharges = Number(c.fullCharges || 0);
    paidAmount = Number(c.depositPaid || 0);
    existingInvNo = c.invoiceNumber || `INV-MIG-${c.id.slice(-6).toUpperCase()}`;
  } else if (moduleName === 'JRP') {
    const c = await prisma.jrpCase.findUnique({ where: { id: caseId }, include: { student: true } });
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    studentId = c.studentId;
    branchId = c.student.branchId;
    clientName = `${c.firstName || c.student.firstName} ${c.lastName || c.student.lastName}`.trim();
    phone = c.phone || c.student.phone || '';
    email = c.email || c.student.email || '';
    serviceLabel = `Job Ready Program (${c.traRef}) — ${c.occupation}`;
    totalCharges = Number(c.totalCharges || 0);
    paidAmount = Number(c.amountPaid || 0);
    existingInvNo = c.invoiceNumber || `INV-JRP-${c.id.slice(-6).toUpperCase()}`;
  } else if (moduleName === 'ART') {
    const c = await prisma.artCase.findUnique({ where: { id: caseId }, include: { student: true } });
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    studentId = c.studentId;
    branchId = c.student.branchId;
    clientName = `${c.firstName || c.student.firstName} ${c.lastName || c.student.lastName}`.trim();
    phone = c.phone || c.student.phone || '';
    email = c.email || c.student.email || '';
    serviceLabel = `ART Appeal (${c.tribunalRef}) — Subclass ${c.visaRefused}`;
    totalCharges = Number(c.totalCharges || 0);
    paidAmount = Number(c.amountPaid || 0);
    existingInvNo = `INV-ART-${c.id.slice(-6).toUpperCase()}`;
  } else {
    const c = await prisma.skillsAssessment.findUnique({ where: { id: caseId }, include: { student: true } });
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    studentId = c.studentId;
    branchId = c.student.branchId;
    clientName = `${c.firstName || c.student.firstName} ${c.lastName || c.student.lastName}`.trim();
    phone = c.phone || c.student.phone || '';
    email = c.email || c.student.email || '';
    serviceLabel = `Skills Assessment (${c.authority}) — ${c.occupation}`;
    totalCharges = Number(c.totalCharges || 0);
    paidAmount = Number(c.amountPaid || 0);
    existingInvNo = c.invoiceNumber || `INV-SKL-${c.id.slice(-6).toUpperCase()}`;
  }

  const today = new Date().toISOString().slice(0, 10);
  const balanceDue = Math.max(0, totalCharges - paidAmount);
  const invStatus = totalCharges > 0 && paidAmount >= totalCharges ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';

  // Ensure Invoice record exists (strictly WITHOUT bankAccountId / bank details)
  const invoice = await prisma.invoice.upsert({
    where: { invoiceNumber: existingInvNo },
    update: {
      totalAmount: totalCharges,
      paidAmount,
      status: invStatus,
      bankAccountId: null,
    },
    create: {
      invoiceNumber: existingInvNo,
      studentId,
      branchId,
      status: invStatus,
      dueDate: today,
      totalAmount: totalCharges,
      paidAmount,
      bankAccountId: null,
      notes: `${serviceLabel} (No bank details included)`,
      items: {
        create: [
          {
            description: serviceLabel,
            quantity: 1,
            unitPrice: totalCharges,
            amount: totalCharges,
          },
        ],
      },
    },
  });

  // Mark invoiceSent on MigrationCase / JrpCase
  if (moduleName === 'MIGRATION') {
    await prisma.migrationCase.update({
      where: { id: caseId },
      data: { invoiceSent: true, invoiceDate: today, invoiceNumber: existingInvNo },
    });
  } else if (moduleName === 'JRP') {
    await prisma.jrpCase.update({
      where: { id: caseId },
      data: { invoiceSent: true, invoiceDate: today, invoiceNumber: existingInvNo },
    });
  } else if (moduleName === 'SKILLS') {
    await prisma.skillsAssessment.update({
      where: { id: caseId },
      data: { invoiceNumber: existingInvNo },
    });
  }

  // Invoice message strictly WITHOUT bank details
  const invoiceMessage = [
    `Hello ${clientName},`,
    `Please find your invoice summary from NexGen Education & Migration Consultants:`,
    ``,
    `Invoice #: ${invoice.invoiceNumber}`,
    `Service: ${serviceLabel}`,
    `Total Charges: $${totalCharges.toFixed(2)} AUD`,
    `Amount Paid: $${paidAmount.toFixed(2)} AUD`,
    `Balance Due: $${balanceDue.toFixed(2)} AUD`,
    `Status: ${invStatus}`,
    ``,
    `Thank you for choosing NexGen Consultants.`,
  ].join('\n');

  if (channel === 'EMAIL') {
    if (!email) {
      return NextResponse.json({ error: 'Client email is missing on this record.' }, { status: 400 });
    }
    await dispatchClientNotification({
      studentId,
      email,
      subject: `Invoice ${invoice.invoiceNumber} — NexGen Consultants`,
      message: invoiceMessage,
    });
  } else {
    await prisma.communicationLog.create({
      data: {
        studentId,
        channel: 'WHATSAPP',
        direction: 'OUTBOUND',
        subject: `Invoice ${invoice.invoiceNumber}`,
        summary: `1-Click WhatsApp Invoice (${invoice.invoiceNumber}) — $${totalCharges.toFixed(2)} AUD (No bank details).`,
        userId: user!.id,
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      userId: user!.id,
      userName: user!.name,
      action: 'EXPORT',
      entity: 'Invoice',
      entityId: invoice.id,
      details: `ADMIN SENT INVOICE ${invoice.invoiceNumber} VIA ${channel} (${moduleName}, NO BANK DETAILS)`,
    },
  });

  const digits = String(phone || '').replace(/[^\d]/g, '');
  const normalizedPhone = digits.startsWith('0') ? `61${digits.slice(1)}` : digits;
  const whatsappUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(invoiceMessage)}`
    : null;

  return NextResponse.json({
    ok: true,
    invoiceNumber: invoice.invoiceNumber,
    whatsappUrl,
  });
}
