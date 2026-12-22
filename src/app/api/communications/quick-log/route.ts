import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const channel = String(body.channel || 'PHONE').toUpperCase();
  const studentId = body.studentId ? String(body.studentId) : null;
  const enquiryId = body.enquiryId ? String(body.enquiryId) : null;
  const clientName = String(body.clientName || 'Client').trim();
  const phone = String(body.phone || '').trim();

  await prisma.communicationLog.create({
    data: {
      studentId,
      channel,
      direction: 'OUTBOUND',
      subject: `1-Click ${channel}: ${clientName}`,
      summary: `Staff (${user.name}) initiated 1-click ${channel} to ${phone || 'client'}.`,
      userId: user.id,
    },
  });

  if (enquiryId) {
    await prisma.enquiry.update({
      where: { id: enquiryId },
      data: { lastContactAt: new Date() },
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
