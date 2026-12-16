import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { scoreEnquiryWithAI } from '@/lib/ai';
import { toTitleCase } from '@/lib/format';

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || 'nexgen-whatsapp-2026';

// Meta WhatsApp Webhook Verification (GET)
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('hub.mode');
  const token = req.nextUrl.searchParams.get('hub.verify_token');
  const challenge = req.nextUrl.searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: 'Verification failed' }, { status: 403 });
}

// Incoming WhatsApp Message -> Enquiry + WhatsAppQuery + CommunicationLog (POST)
export async function POST(req: NextRequest) {
  const body = await req.json();

  // Support both Meta Cloud API payload and direct JSON test payload
  let phone = '';
  let senderName = 'WhatsApp Lead';
  let messageText = '';

  const entryMsg = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  const entryContact = body?.entry?.[0]?.changes?.[0]?.value?.contacts?.[0];

  if (entryMsg) {
    phone = String(entryMsg.from || '');
    senderName = String(entryContact?.profile?.name || 'WhatsApp Lead');
    messageText = String(entryMsg.text?.body || entryMsg.button?.text || 'WhatsApp Enquiry');
  } else {
    phone = String(body.phone || body.from || '');
    senderName = String(body.name || body.clientName || 'WhatsApp Lead');
    messageText = String(body.message || body.queryText || 'WhatsApp Enquiry');
  }

  if (!phone) {
    return NextResponse.json({ ok: true, ignored: 'No message/phone in payload' });
  }

  const branch = await prisma.branch.findFirst({ where: { code: 'MELBOURNE' } });
  if (!branch) return NextResponse.json({ error: 'Default branch missing' }, { status: 500 });

  const parts = senderName.trim().split(/\s+/);
  const firstName = toTitleCase(parts[0] || 'WhatsApp');
  const lastName = toTitleCase(parts.slice(1).join(' ') || 'Lead');

  // Check if phone already belongs to an existing Student or Enquiry (prevent duplicate leads)
  const [existingStudent, existingEnquiry] = await Promise.all([
    prisma.student.findFirst({ where: { phone } }),
    prisma.enquiry.findFirst({ where: { phone } }),
  ]);

  if (existingStudent || existingEnquiry) {
    await prisma.communicationLog.create({
      data: {
        studentId: existingStudent?.id ?? null,
        channel: 'WHATSAPP',
        direction: 'INBOUND',
        subject: `WhatsApp Follow-up: ${existingStudent ? `${existingStudent.firstName} ${existingStudent.lastName}` : `${existingEnquiry!.firstName} ${existingEnquiry!.lastName}`}`,
        summary: messageText,
      },
    });
    return NextResponse.json({
      ok: true,
      deduplicated: true,
      enquiryId: existingEnquiry?.id ?? null,
      studentId: existingStudent?.id ?? null,
    });
  }

  const ai = await scoreEnquiryWithAI({
    firstName,
    lastName,
    source: 'WhatsApp',
    interestedIn: 'Admission',
    notes: messageText,
  });

  // 1. Save in Enquiries (shows in Enquiries, Pipeline & Notifications Bell)
  const enquiry = await prisma.enquiry.create({
    data: {
      firstName,
      lastName,
      phone,
      source: 'WhatsApp',
      status: 'NEW',
      priority: ai.priority === 'High' ? 'High' : 'Medium',
      interestedIn: 'Admission',
      notes: toTitleCase(messageText),
      aiScore: ai.score,
      aiPriority: ai.priority,
      aiFollowUpDraft: ai.followUpDraft,
      branchId: branch.id,
    },
  });

  // 2. Also log in WhatsAppQuery table
  await prisma.whatsAppQuery.create({
    data: {
      clientName: `${firstName} ${lastName}`.trim(),
      phone,
      queryText: messageText,
      quickNotes: `Auto-captured via WhatsApp Webhook (AI Score: ${ai.score})`,
      status: 'NEW',
      assignedTo: 'Sabrina',
      branchCode: 'HYDERABAD',
    },
  });

  // 3. Log in CommunicationLog
  await prisma.communicationLog.create({
    data: {
      channel: 'WHATSAPP',
      direction: 'INBOUND',
      subject: `WhatsApp Lead: ${firstName} ${lastName}`,
      summary: messageText,
    },
  });

  // 4. Optional Auto-Reply via Meta WhatsApp Cloud API if token is configured
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (accessToken && phoneNumberId && entryMsg) {
    try {
      await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone,
          type: 'text',
          text: {
            body: `Hi ${firstName}, thanks for messaging NexGen Education & Migration Consultants! Our counsellor has received your query and will contact you shortly.`,
          },
        }),
      });
    } catch (err) {
      console.warn('WhatsApp auto-reply failed:', err);
    }
  }

  return NextResponse.json({
    ok: true,
    enquiryId: enquiry.id,
    aiScore: ai.score,
    aiPriority: ai.priority,
  }, { status: 201 });
}
