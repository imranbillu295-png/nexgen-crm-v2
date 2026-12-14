import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import { scoreEnquiryWithAI } from '@/lib/ai';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const status = req.nextUrl.searchParams.get('status');
  const source = req.nextUrl.searchParams.get('source');

  const enquiries = await prisma.enquiry.findMany({
    where: {
      ...getBranchFilter(user),
      ...(status ? { status } : {}),
      ...(source ? { source } : {}),
    },
    include: { branch: true, assignedTo: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(enquiries);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const branch =
    body.branchId ||
    user.branchId ||
    (await prisma.branch.findFirst({ where: { code: 'MELBOURNE' } }))?.id;

  if (!branch) return NextResponse.json({ error: 'Branch required' }, { status: 400 });

  const ai = await scoreEnquiryWithAI({
    firstName: String(body.firstName || '').toUpperCase(),
    lastName: String(body.lastName || '').toUpperCase(),
    source: String(body.source || 'Website'),
    interestedIn: String(body.interestedIn || 'ADMISSION').toUpperCase(),
    visaSubclass: body.visaSubclass,
    notes: body.notes,
  });

  const enquiry = await prisma.enquiry.create({
    data: {
      firstName: String(body.firstName || '').trim().toUpperCase(),
      lastName: String(body.lastName || '').trim().toUpperCase(),
      email: body.email ? String(body.email).trim().toLowerCase() : null,
      phone: String(body.phone || '').trim(),
      source: String(body.source || 'Website'),
      status: String(body.status || 'NEW').toUpperCase(),
      interestedIn: String(body.interestedIn || 'ADMISSION').toUpperCase(),
      visaSubclass: body.visaSubclass ? String(body.visaSubclass).toUpperCase() : null,
      notes: body.notes ? String(body.notes).toUpperCase() : null,
      aiScore: ai.score,
      aiPriority: ai.priority,
      aiFollowUpDraft: ai.followUpDraft,
      branchId: branch,
      assignedToId: body.assignedToId || user.id,
    },
    include: { branch: true, assignedTo: { select: { id: true, name: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'Enquiry',
      entityId: enquiry.id,
      details: `CREATED ENQUIRY ${enquiry.firstName} ${enquiry.lastName} (AI SCORE: ${ai.score})`,
    },
  });

  return NextResponse.json(enquiry, { status: 201 });
}
