import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { cancelStaleJobsForEntity, scheduleAppointmentReminder } from '@/lib/reminderQueue';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const enquiry = await prisma.enquiry.findUnique({ where: { id: params.id } });
  if (!enquiry) return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });

  const body = await req.json();
  const scheduledAt = new Date(body.scheduledAt || Date.now() + 24 * 60 * 60 * 1000);
  const mode = String(body.mode || 'IN_PERSON').toUpperCase();

  const appointment = await prisma.appointment.create({
    data: {
      title: `Consultation: ${enquiry.interestedIn}`,
      clientName: `${enquiry.firstName} ${enquiry.lastName}`.trim().toUpperCase(),
      clientPhone: enquiry.phone,
      clientEmail: enquiry.email,
      mode,
      scheduledAt,
      staffName: String(body.staffName || user.name).toUpperCase(),
      staffId: user.id,
      branchId: enquiry.branchId,
      discussionNotes: body.notes || enquiry.notes || '',
      status: 'SCHEDULED',
    },
  });

  await prisma.enquiry.update({
    where: { id: enquiry.id },
    data: {
      status: 'CONSULTATION_BOOKED',
      lastContactAt: new Date(),
      nextAction: `Consultation on ${scheduledAt.toLocaleDateString('en-AU')}`,
    },
  });

  // Auto-stop Day 1/3/7 no-response sequence & schedule 24h appointment reminder
  await cancelStaleJobsForEntity(enquiry.id, 'Consultation booked');
  await scheduleAppointmentReminder(appointment.id);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'Appointment',
      entityId: appointment.id,
      details: `1-Click Consultation booked for ${enquiry.firstName} ${enquiry.lastName} (${mode})`,
    },
  });

  return NextResponse.json({ ok: true, appointment }, { status: 201 });
}
