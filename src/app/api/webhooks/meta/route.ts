import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { scoreEnquiryWithAI } from '@/lib/ai';
import { toTitleCase, toLowerEmail } from '@/lib/format';
import { getAutomationConfig } from '@/lib/automationConfig';
import { assignNextCounsellor } from '@/lib/leadRouter';

const META_VERIFY_TOKEN = process.env.META_VERIFY_TOKEN || 'nexgen-meta-2026';

// Meta Lead Ads Webhook Verification (GET)
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('hub.mode');
  const token = req.nextUrl.searchParams.get('hub.verify_token');
  const challenge = req.nextUrl.searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === META_VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: 'Meta verification failed' }, { status: 403 });
}

// Meta Lead Ads Capture (POST)
export async function POST(req: NextRequest) {
  const body = await req.json();
  const branch = await prisma.branch.findFirst({ where: { code: 'MELBOURNE' } });
  if (!branch) return NextResponse.json({ error: 'Default branch missing' }, { status: 500 });

  const firstName = toTitleCase(body.firstName || body.full_name?.split(' ')[0] || 'Meta');
  const lastName = toTitleCase(body.lastName || body.full_name?.split(' ').slice(1).join(' ') || 'Lead');
  const source = String(body.platform || 'Facebook');

  const interestedIn = String(body.interestedIn || 'Admission');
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
      email: toLowerEmail(body.email),
      phone: String(body.phone || '+61 400 000 000'),
      source,
      status: 'NEW',
      priority: ai.priority === 'High' ? 'High' : 'Medium',
      interestedIn,
      visaSubclass: body.visaSubclass || '500',
      notes: body.notes ? toTitleCase(body.notes) : 'Captured via Meta Lead Ads Webhook.',
      aiScore: ai.score,
      aiPriority: ai.priority,
      aiFollowUpDraft: ai.followUpDraft,
      branchId: branch.id,
      assignedToId: assignee?.id ?? null,
    },
  });

  await prisma.communicationLog.create({
    data: {
      channel: source.toUpperCase(),
      direction: 'INBOUND',
      subject: `Meta Lead Ads: ${firstName} ${lastName}`,
      summary: `AI Score ${ai.score}/100 (${ai.priority})${assignee ? ` • Auto-assigned to ${assignee.name}` : ''} — ${enquiry.notes}`,
    },
  });

  return NextResponse.json({ ok: true, enquiryId: enquiry.id, assignedTo: assignee?.name ?? null, aiScore: ai.score }, { status: 201 });
}
