import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { dispatchClientNotification } from '@/lib/messaging';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const studentId = body.studentId ? String(body.studentId) : null;
  const channel = String(body.channel || 'WHATSAPP').toUpperCase() as 'WHATSAPP' | 'EMAIL';
  const message = String(body.message || '').trim();
  const subject = String(body.subject || 'Message from NexGen Consultants').trim();
  const phone = body.phone ? String(body.phone) : null;
  const email = body.email ? String(body.email) : null;

  if (!message) return NextResponse.json({ error: 'Message is required' }, { status: 400 });

  if (channel === 'EMAIL') {
    if (!email) return NextResponse.json({ error: 'Client email is missing' }, { status: 400 });
    await dispatchClientNotification({ studentId, email, subject, message });
    return NextResponse.json({ ok: true, sent: 'EMAIL' });
  }

  await prisma.communicationLog.create({
    data: {
      studentId,
      channel: 'WHATSAPP',
      direction: 'OUTBOUND',
      subject,
      summary: message,
      userId: user.id,
    },
  });

  const digits = String(phone || '').replace(/[^\d]/g, '');
  const normalized = digits.startsWith('0') ? `61${digits.slice(1)}` : digits;
  const whatsappUrl = normalized ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}` : null;

  return NextResponse.json({ ok: true, sent: 'WHATSAPP', whatsappUrl });
}
