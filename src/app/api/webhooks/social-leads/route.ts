import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { scoreEnquiryWithAI } from '@/lib/ai';
import { getAutomationConfig } from '@/lib/automationConfig';
import { assignNextCounsellor } from '@/lib/leadRouter';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const branch = await prisma.branch.findFirst({ where: { code: 'MELBOURNE' } });
  if (!branch) return NextResponse.json({ error: 'Default branch missing' }, { status: 500 });

  const firstName = String(body.firstName || 'SOCIAL').toUpperCase();
  const lastName = String(body.lastName || 'LEAD').toUpperCase();
  const source = String(body.source || 'Instagram');

  const interestedIn = String(body.interestedIn || 'ADMISSION').toUpperCase();
  const [ai, config] = await Promise.all([
    scoreEnquiryWithAI({
      firstName,
      lastName,
      source,
      interestedIn,
      visaSubclass: body.visaSubclass,
      notes: body.notes,
    }),
    getAutomationConfig(),
  ]);

  const assignee = config.autoAssignLeads ? await assignNextCounsellor(branch.id, interestedIn) : null;

  const enquiry = await prisma.enquiry.create({
    data: {
      firstName,
      lastName,
      email: body.email ? String(body.email).toLowerCase() : null,
      phone: String(body.phone || '+61 400 000 001'),
      source,
      status: 'NEW',
      interestedIn,
      visaSubclass: body.visaSubclass || '500',
      notes: body.notes ? String(body.notes).toUpperCase() : `CAPTURED VIA ${source.toUpperCase()} WEBHOOK.`,
      aiScore: ai.score,
      aiPriority: ai.priority,
      aiFollowUpDraft: ai.followUpDraft,
      branchId: branch.id,
      assignedToId: assignee?.id ?? null,
    },
  });

  return NextResponse.json({ ok: true, enquiryId: enquiry.id, assignedTo: assignee?.name ?? null, aiScore: ai.score }, { status: 201 });
}
