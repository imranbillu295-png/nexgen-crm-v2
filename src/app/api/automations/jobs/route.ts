import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isMelbourneBusinessHours, processDueAutomationJobs, cancelStaleJobsForEntity } from '@/lib/reminderQueue';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [jobs, consents] = await Promise.all([
    prisma.automationJob.findMany({
      orderBy: [{ status: 'asc' }, { scheduledAt: 'asc' }],
      take: 100,
    }),
    prisma.consentRecord.findMany({
      where: { status: 'OPT_OUT' },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    }),
  ]);

  return NextResponse.json({
    jobs,
    optOuts: consents,
    melbourneBusinessHours: isMelbourneBusinessHours(),
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const action = String(body.action || '').toUpperCase();

  if (action === 'RUN_DUE') {
    const res = await processDueAutomationJobs(Boolean(body.force));
    return NextResponse.json(res);
  }

  if (action === 'RETRY_FAILED') {
    await prisma.automationJob.updateMany({
      where: { status: 'FAILED' },
      data: { status: 'PENDING', attempts: 0, lastError: null, scheduledAt: new Date() },
    });
    const res = await processDueAutomationJobs(true);
    return NextResponse.json(res);
  }

  const id = String(body.id || '');
  if (!id) return NextResponse.json({ error: 'Job id required' }, { status: 400 });

  if (action === 'RETRY') {
    await prisma.automationJob.update({
      where: { id },
      data: { status: 'PENDING', attempts: 0, lastError: null, scheduledAt: new Date() },
    });
    const res = await processDueAutomationJobs(true);
    return NextResponse.json(res);
  }

  if (action === 'PAUSE') {
    const updated = await prisma.automationJob.update({ where: { id }, data: { status: 'PAUSED' } });
    return NextResponse.json(updated);
  }
  if (action === 'RESUME') {
    const updated = await prisma.automationJob.update({ where: { id }, data: { status: 'PENDING' } });
    return NextResponse.json(updated);
  }
  if (action === 'CANCEL') {
    const updated = await prisma.automationJob.update({
      where: { id },
      data: { status: 'CANCELLED', cancelReason: `Cancelled by ${user.name}` },
    });
    return NextResponse.json(updated);
  }
  if (action === 'RESCHEDULE' && body.scheduledAt) {
    const updated = await prisma.automationJob.update({
      where: { id },
      data: { scheduledAt: new Date(body.scheduledAt), status: 'PENDING' },
    });
    return NextResponse.json(updated);
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const entityId = String(body.entityId || '');
  const entityType = String(body.entityType || 'ENQUIRY').toUpperCase();
  const channel = String(body.channel || 'WHATSAPP').toUpperCase();

  const record = await prisma.consentRecord.create({
    data: {
      entityType,
      entityId: entityId || 'MANUAL',
      phone: body.phone || null,
      email: body.email ? String(body.email).toLowerCase() : null,
      channel,
      scope: body.scope || 'ALL',
      status: 'OPT_OUT',
      source: `Staff (${user.name})`,
      withdrawnAt: new Date(),
    },
  });

  if (entityType === 'ENQUIRY' && entityId) {
    await prisma.enquiry.update({
      where: { id: entityId },
      data: { consentStatus: 'OPTED_OUT', optedOutAt: new Date(), status: 'DO_NOT_CONTACT' },
    });
    await cancelStaleJobsForEntity(entityId, 'Client opted out');
  }

  return NextResponse.json(record, { status: 201 });
}
