import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { qualifyWhatsAppLeadWithAI, scoreEnquiryWithAI } from '@/lib/ai';
import { toTitleCase } from '@/lib/format';
import { getAutomationConfig } from '@/lib/automationConfig';
import { assignNextCounsellor } from '@/lib/leadRouter';
import { sendWhatsAppMessage } from '@/lib/messaging';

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

  const digitsOnly = phone.replace(/\D/g, '');
  const phoneKey = digitsOnly.length >= 8 ? digitsOnly.slice(-9) : phone;
  const phoneWhere =
    digitsOnly.length >= 8
      ? { OR: [{ phone }, { phone: { endsWith: phoneKey } }] }
      : { phone };

  // Deduplicate Meta webhook retries by message ID (wamid)
  const wamid = entryMsg?.id ? String(entryMsg.id) : null;
  if (wamid) {
    const dupMsg = await prisma.communicationLog.findFirst({
      where: { channel: 'WHATSAPP', subject: { contains: wamid } },
    });
    if (dupMsg) {
      return NextResponse.json({ ok: true, deduplicated: true, reason: 'Duplicate wamid' });
    }
  }

  const branch =
    (await prisma.branch.findFirst({ where: { code: { startsWith: 'MELBOURNE' } } })) ||
    (await prisma.branch.findFirst());
  if (!branch) return NextResponse.json({ error: 'Default branch missing' }, { status: 500 });

  const parts = senderName.trim().split(/\s+/);
  const firstName = toTitleCase(parts[0] || 'there');
  const lastName = toTitleCase(parts.slice(1).join(' ') || '');

  // Check if phone already belongs to an existing Student, Enquiry, WhatsAppQuery, or already received an auto-reply
  const [existingStudent, existingEnquiry, existingWaQuery, alreadyReplied] = await Promise.all([
    prisma.student.findFirst({ where: phoneWhere }),
    prisma.enquiry.findFirst({ where: phoneWhere }),
    prisma.whatsAppQuery.findFirst({ where: phoneWhere }),
    prisma.communicationLog.findFirst({
      where: {
        channel: 'WHATSAPP',
        direction: 'OUTBOUND',
        subject: { contains: phoneKey },
      },
    }),
  ]);

  if (existingStudent || existingEnquiry || existingWaQuery || alreadyReplied) {
    await prisma.communicationLog.create({
      data: {
        studentId: existingStudent?.id ?? null,
        channel: 'WHATSAPP',
        direction: 'INBOUND',
        subject: `WhatsApp Follow-up (${phoneKey})${wamid ? ` [${wamid}]` : ''}: ${existingStudent ? `${existingStudent.firstName} ${existingStudent.lastName}` : existingEnquiry ? `${existingEnquiry.firstName} ${existingEnquiry.lastName}` : senderName}`,
        summary: messageText,
      },
    });

    // Two-way smart qualification for existing Enquiries
    if (existingEnquiry && !existingStudent) {
      const [config, recentLogs] = await Promise.all([
        getAutomationConfig(),
        prisma.communicationLog.findMany({
          where: { channel: 'WHATSAPP', subject: { contains: existingEnquiry.firstName } },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
      ]);

      const qual = await qualifyWhatsAppLeadWithAI({
        senderName: `${existingEnquiry.firstName} ${existingEnquiry.lastName}`,
        messageText,
        existingNotes: existingEnquiry.notes,
        existingInterestedIn: existingEnquiry.interestedIn,
        existingVisaSubclass: existingEnquiry.visaSubclass,
        recentHistory: recentLogs.map((l) => `${l.direction}: ${l.summary}`),
      });

      const noteLine = qual.summaryNote || `WA: ${messageText}`;
      const updatedNotes = [existingEnquiry.notes, noteLine].filter(Boolean).join('\n');

      await prisma.enquiry.update({
        where: { id: existingEnquiry.id },
        data: {
          ...(qual.interestedIn ? { interestedIn: qual.interestedIn } : {}),
          ...(qual.visaSubclass && !existingEnquiry.visaSubclass ? { visaSubclass: qual.visaSubclass } : {}),
          ...(qual.qualified && existingEnquiry.status === 'NEW' ? { status: 'QUALIFIED' } : {}),
          notes: updatedNotes,
        },
      });

      // Auto-reply is sent only once on the initial WhatsApp message; skip follow-up auto-replies.
    }

    return NextResponse.json({
      ok: true,
      deduplicated: true,
      enquiryId: existingEnquiry?.id ?? null,
      studentId: existingStudent?.id ?? null,
    });
  }

  const qual = await qualifyWhatsAppLeadWithAI({
    senderName: firstName,
    messageText,
  });

  // Filter out unrelated / casual messages so they do not create CRM leads or trigger auto-replies
  if (!qual.isRelevantLead) {
    return NextResponse.json({
      ok: true,
      filtered: true,
      reason: 'Message not related to CRM services (Student Visa / JRP / Migration / Admissions / ART / Skills Assessment)',
    });
  }

  const [ai, config] = await Promise.all([
    scoreEnquiryWithAI({
      firstName,
      lastName,
      source: 'WhatsApp',
      interestedIn: qual.interestedIn || 'Admission',
      notes: messageText,
    }),
    getAutomationConfig(),
  ]);

  const interestedIn = qual.interestedIn || 'Admission';
  const assignee = config.autoAssignLeads ? await assignNextCounsellor(branch.id, interestedIn) : null;
  const qualNotes = [toTitleCase(messageText), qual.summaryNote].filter(Boolean).join('\n');

  // 1. Save in Enquiries (shows in Enquiries, Pipeline & Notifications Bell)
  const enquiry = await prisma.enquiry.create({
    data: {
      firstName,
      lastName,
      phone,
      source: 'WhatsApp',
      status: qual.qualified ? 'QUALIFIED' : 'NEW',
      priority: ai.priority === 'High' ? 'High' : 'Medium',
      interestedIn,
      visaSubclass: qual.visaSubclass || null,
      notes: qualNotes,
      aiScore: ai.score,
      aiPriority: ai.priority,
      aiFollowUpDraft: qual.reply || ai.followUpDraft,
      branchId: branch.id,
      assignedToId: assignee?.id ?? null,
    },
  });

  // 2. Also log in WhatsAppQuery table
  await prisma.whatsAppQuery.create({
    data: {
      clientName: `${firstName} ${lastName}`.trim(),
      phone,
      queryText: messageText,
      quickNotes: `AI Qualified (${interestedIn}${qual.visaSubclass ? ` / ${qual.visaSubclass}` : ''}, Score: ${ai.score}${assignee ? `, Assigned: ${assignee.name}` : ''})`,
      status: 'NEW',
      assignedTo: assignee?.name || 'Front Desk',
      branchCode: 'HYDERABAD',
    },
  });

  // 3. Log in CommunicationLog
  await prisma.communicationLog.create({
    data: {
      channel: 'WHATSAPP',
      direction: 'INBOUND',
      subject: `WhatsApp Lead (${phoneKey})${wamid ? ` [${wamid}]` : ''}: ${firstName} ${lastName}`,
      summary: messageText,
    },
  });

  // 4. Smart Two-Way AI Qualification Reply via Meta WhatsApp Cloud API (sent ONLY once for new leads)
  if (config.autoReplyWhatsApp && entryMsg) {
    const replyText =
      qual.reply ||
      `Hi ${firstName}, thank you for contacting NexGen Education & Migration Consultants!\n\nPlease share your course or visa requirements and whether you are currently in Australia or overseas. Our team will be happy to assist you.`;
    await sendWhatsAppMessage({
      to: phone,
      message: replyText,
      subject: `WhatsApp AI Reply (${phoneKey}): ${firstName} ${lastName}`,
    });
  }

  return NextResponse.json({
    ok: true,
    enquiryId: enquiry.id,
    assignedTo: assignee?.name ?? null,
    aiScore: ai.score,
    aiPriority: ai.priority,
  }, { status: 201 });
}
