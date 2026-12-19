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
  const branch =
    (await prisma.branch.findFirst({ where: { code: { startsWith: 'MELBOURNE' } } })) ||
    (await prisma.branch.findFirst());
  if (!branch) return NextResponse.json({ error: 'Default branch missing' }, { status: 500 });

  let rawFullName = body.full_name || '';
  let rawFirstName = body.firstName || '';
  let rawLastName = body.lastName || '';
  let rawEmail = body.email || '';
  let rawPhone = body.phone || body.phone_number || '';
  let rawNotes = body.notes || '';
  const source = String(body.platform || (body?.entry?.[0] ? 'Facebook' : 'Facebook'));

  // Handle real Meta Lead Ads Webhook payload (contains leadgen_id)
  const leadgenValue = body?.entry?.[0]?.changes?.[0]?.value;
  const leadgenId = leadgenValue?.leadgen_id;
  if (leadgenId) {
    const pageToken = process.env.META_PAGE_ACCESS_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN;
    if (pageToken) {
      try {
        const graphRes = await fetch(
          `https://graph.facebook.com/v20.0/${leadgenId}?fields=full_name,email,phone_number,field_data&access_token=${encodeURIComponent(pageToken)}`
        );
        if (graphRes.ok) {
          const leadData = await graphRes.json();
          const fieldMap: Record<string, string> = {};
          if (Array.isArray(leadData.field_data)) {
            for (const f of leadData.field_data) {
              if (f?.name && Array.isArray(f.values) && f.values[0]) {
                fieldMap[String(f.name).toLowerCase()] = String(f.values[0]);
              }
            }
          }
          rawFullName = leadData.full_name || fieldMap.full_name || fieldMap.name || rawFullName;
          rawFirstName = fieldMap.first_name || rawFirstName;
          rawLastName = fieldMap.last_name || rawLastName;
          rawEmail = leadData.email || fieldMap.email || rawEmail;
          rawPhone = leadData.phone_number || fieldMap.phone_number || fieldMap.phone || rawPhone;
          rawNotes = `Meta Leadgen ID: ${leadgenId}` + (fieldMap.course || fieldMap.visa ? ` (${fieldMap.course || fieldMap.visa})` : '');
        }
      } catch (err) {
        console.warn('Meta Graph API lead fetch failed:', err);
      }
    } else {
      rawNotes = `Meta Leadgen ID: ${leadgenId} (Set META_PAGE_ACCESS_TOKEN to fetch contact details)`;
    }
  }

  const firstName = toTitleCase(rawFirstName || rawFullName.split(' ')[0] || 'Meta');
  const lastName = toTitleCase(rawLastName || rawFullName.split(' ').slice(1).join(' ') || 'Lead');

  const interestedIn = String(body.interestedIn || 'Admission');
  const [ai, config] = await Promise.all([
    scoreEnquiryWithAI({
      firstName,
      lastName,
      source,
      interestedIn,
      visaSubclass: body.visaSubclass,
      notes: rawNotes,
    }),
    getAutomationConfig(),
  ]);

  const assignee = config.autoAssignLeads ? await assignNextCounsellor(branch.id, interestedIn) : null;

  const enquiry = await prisma.enquiry.create({
    data: {
      firstName,
      lastName,
      email: toLowerEmail(rawEmail),
      phone: String(rawPhone || '+61 400 000 000'),
      source,
      status: 'NEW',
      priority: ai.priority === 'High' ? 'High' : 'Medium',
      interestedIn,
      visaSubclass: body.visaSubclass || '500',
      notes: rawNotes ? toTitleCase(rawNotes) : 'Captured via Meta Lead Ads Webhook.',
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
