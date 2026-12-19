import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canEditRecord } from '@/lib/rbac';
import { dispatchClientNotification } from '@/lib/messaging';
import crypto from 'crypto';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const student = await prisma.student.findUnique({ where: { id: params.id } });
  if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 });
  if (!canEditRecord(user, student.branchId)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const template = String(body.template || '').toUpperCase();
  const origin = req.nextUrl.origin || process.env.NEXTAUTH_URL || '';

  let link: string | undefined;
  let subject = `Update from NexGen Consultants — ${student.firstName}`;
  let message = '';

  if (template === 'UPLOAD_LINK' || template === 'STATUS_PORTAL') {
    let tok = await prisma.uploadToken.findFirst({
      where: { studentId: student.id, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!tok) {
      tok = await prisma.uploadToken.create({
        data: {
          token: crypto.randomBytes(16).toString('hex'),
          studentId: student.id,
          expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });
    }
    if (template === 'UPLOAD_LINK') {
      link = `${origin}/upload/${tok.token}`;
      subject = `Upload Pending Documents — NexGen Consultants`;
      message = `Hi ${student.firstName}, please upload your pending documents using this secure link: ${link}`;
    } else {
      link = `${origin}/portal/${tok.token}`;
      subject = `Your Live Application & Visa Portal — NexGen Consultants`;
      message = `Hi ${student.firstName}, you can check your live CoE, Visa & Document status anytime here: ${link}`;
    }
  } else if (template === 'COE_UPDATE') {
    subject = `CoE Status Update — ${student.firstName} ${student.lastName}`;
    message = `Hi ${student.firstName}, your CoE status is currently ${student.coeStatus}${
      student.coeNumber ? ` (CoE: ${student.coeNumber})` : ''
    }${student.courseName ? ` for ${student.courseName}` : ''}${
      student.collegeProvider ? ` at ${student.collegeProvider}` : ''
    }. Reply if you have any questions!`;
  } else if (template === 'VISA_REMINDER') {
    subject = `Visa Expiry Reminder — ${student.firstName} ${student.lastName}`;
    message = `Hi ${student.firstName}, reminder regarding your Subclass ${student.currentVisa || '--'} visa${
      student.visaExpiry ? ` expiring on ${student.visaExpiry}` : ''
    }. Please contact NexGen Consultants to prepare your next visa steps.`;
  } else {
    return NextResponse.json({ error: 'Invalid notification template' }, { status: 400 });
  }

  const results = await dispatchClientNotification({
    phone: student.phone,
    email: student.email,
    studentId: student.id,
    subject,
    message,
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'REMINDER',
      entity: 'Student',
      entityId: student.id,
      details: `1-Click ${template} sent to ${student.firstName} ${student.lastName}`,
    },
  });

  return NextResponse.json({ ok: true, results, link });
}
