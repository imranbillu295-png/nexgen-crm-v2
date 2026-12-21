import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { toTitleCase, toLowerEmail } from '@/lib/format';
import { cancelStaleJobsForEntity } from '@/lib/reminderQueue';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const updated = await prisma.enquiry.update({
    where: { id: params.id },
    data: {
      ...(body.firstName !== undefined ? { firstName: toTitleCase(body.firstName) } : {}),
      ...(body.lastName !== undefined ? { lastName: toTitleCase(body.lastName) } : {}),
      ...(body.dob !== undefined ? { dob: body.dob || null } : {}),
      ...(body.gender !== undefined ? { gender: body.gender || null } : {}),
      ...(body.maritalStatus !== undefined ? { maritalStatus: body.maritalStatus || null } : {}),
      ...(body.nationality !== undefined ? { nationality: body.nationality ? toTitleCase(body.nationality) : null } : {}),
      ...(body.passportNumber !== undefined ? { passportNumber: body.passportNumber ? String(body.passportNumber).trim().toUpperCase() : null } : {}),
      ...(body.email !== undefined ? { email: toLowerEmail(body.email) } : {}),
      ...(body.phone !== undefined ? { phone: String(body.phone || '').trim() } : {}),
      ...(body.alternatePhone !== undefined ? { alternatePhone: body.alternatePhone ? String(body.alternatePhone).trim() : null } : {}),
      ...(body.address !== undefined ? { address: body.address ? toTitleCase(body.address) : null } : {}),
      ...(body.preferredContactMethod !== undefined ? { preferredContactMethod: body.preferredContactMethod || null } : {}),
      ...(body.interestedIn !== undefined ? { interestedIn: String(body.interestedIn) } : {}),
      ...(body.visaSubclass !== undefined ? { visaSubclass: body.visaSubclass ? toTitleCase(body.visaSubclass) : null } : {}),
      ...(body.source !== undefined ? { source: String(body.source) } : {}),
      ...(body.priority !== undefined ? { priority: String(body.priority) } : {}),
      ...(body.followUpDate !== undefined ? { followUpDate: body.followUpDate || null } : {}),
      ...(body.status !== undefined ? { status: String(body.status).toUpperCase() } : {}),
      ...(body.notes !== undefined ? { notes: body.notes ? toTitleCase(body.notes) : null } : {}),
      ...(body.assignedToId !== undefined ? { assignedToId: body.assignedToId || null } : {}),
      ...(body.lostReason !== undefined ? { lostReason: body.lostReason || null } : {}),
      ...(body.nextAction !== undefined ? { nextAction: body.nextAction || null } : {}),
      ...(body.consentStatus !== undefined ? { consentStatus: String(body.consentStatus).toUpperCase(), ...(String(body.consentStatus).toUpperCase() === 'OPTED_OUT' ? { optedOutAt: new Date() } : {}) } : {}),
      ...(body.markContacted ? { lastContactAt: new Date() } : {}),
    },
    include: { branch: true, assignedTo: { select: { id: true, name: true } } },
  });

  const stUpper = updated.status.toUpperCase();
  if (
    updated.consentStatus === 'OPTED_OUT' ||
    ['CONVERTED', 'CONVERTED_TO_ADMISSION', 'CONVERTED_TO_MIGRATION', 'CONVERTED_TO_ART', 'CONVERTED_TO_JRP', 'CONVERTED_TO_SKILLS', 'CONSULTATION_BOOKED', 'NOT_ELIGIBLE', 'NOT_PROCEEDING', 'LOST', 'DO_NOT_CONTACT'].includes(stUpper)
  ) {
    await cancelStaleJobsForEntity(updated.id, `Status=${updated.status}, Consent=${updated.consentStatus}`);
  }

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'UPDATE',
      entity: 'Enquiry',
      entityId: updated.id,
      details: `Updated enquiry ${updated.firstName} ${updated.lastName}`,
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!['SUPER_ADMIN', 'BRANCH_MANAGER'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden: Only Admin or Branch Manager can delete enquiries' }, { status: 403 });
  }

  await prisma.enquiry.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
