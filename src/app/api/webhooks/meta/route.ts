import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { scoreEnquiryWithAI } from '@/lib/ai';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const branch = await prisma.branch.findFirst({ where: { code: 'MELBOURNE' } });
  if (!branch) return NextResponse.json({ error: 'Default branch missing' }, { status: 500 });

  const firstName = String(body.firstName || body.full_name?.split(' ')[0] || 'META').toUpperCase();
  const lastName = String(body.lastName || body.full_name?.split(' ').slice(1).join(' ') || 'LEAD').toUpperCase();
  const source = String(body.platform || 'Facebook');

  const ai = await scoreEnquiryWithAI({
    firstName,
    lastName,
    source,
    interestedIn: String(body.interestedIn || 'ADMISSION').toUpperCase(),
    visaSubclass: body.visaSubclass,
    notes: body.notes,
  });

  const enquiry = await prisma.enquiry.create({
    data: {
      firstName,
      lastName,
      email: body.email ? String(body.email).toLowerCase() : null,
      phone: String(body.phone || '+61 400 000 000'),
      source,
      status: 'NEW',
      interestedIn: String(body.interestedIn || 'ADMISSION').toUpperCase(),
      visaSubclass: body.visaSubclass || '500',
      notes: body.notes ? String(body.notes).toUpperCase() : 'CAPTURED VIA META WEBHOOK.',
      aiScore: ai.score,
      aiPriority: ai.priority,
      aiFollowUpDraft: ai.followUpDraft,
      branchId: branch.id,
    },
  });

  return NextResponse.json({ ok: true, enquiryId: enquiry.id, aiScore: ai.score }, { status: 201 });
}
