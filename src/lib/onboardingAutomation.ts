import { prisma } from '@/lib/prisma';
import { dispatchClientNotification } from '@/lib/messaging';

export async function sendCoeReceivedOnboarding(params: {
  studentId: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  email?: string | null;
  collegeProvider?: string | null;
  courseName?: string | null;
  coeNumber?: string | null;
}): Promise<boolean> {
  const dedupeId = `ONBOARD_COE_${params.studentId}`;
  const existing = await prisma.auditLog.findFirst({
    where: { entity: 'AutomationReminder', entityId: dedupeId },
  });
  if (existing) return false;

  const coursePart = params.courseName ? ` for ${params.courseName}` : '';
  const providerPart = params.collegeProvider ? ` at ${params.collegeProvider}` : '';
  const coePart = params.coeNumber ? ` (CoE: ${params.coeNumber})` : '';

  const message =
    `Congratulations ${params.firstName}! Your Confirmation of Enrolment (CoE)${coePart}${coursePart}${providerPart} has been received.\n\n` +
    `Next Steps Checklist:\n` +
    `1. Prepare Student Visa (Subclass 500) lodgement documents\n` +
    `2. Confirm OSHC health cover activation\n` +
    `3. Review orientation date & TFN/bank account setup\n\n` +
    `Our NexGen Consultants team will guide you through each step!`;

  await dispatchClientNotification({
    phone: params.phone,
    email: params.email,
    studentId: params.studentId,
    subject: `Congratulations! CoE Received — Next Steps (${params.firstName} ${params.lastName})`,
    message,
  });

  await prisma.auditLog.create({
    data: {
      userName: 'AUTOPILOT',
      action: 'REMINDER',
      entity: 'AutomationReminder',
      entityId: dedupeId,
      details: `CoE Received onboarding message sent to ${params.firstName} ${params.lastName}`,
    },
  });

  return true;
}

export async function sendVisaGrantOnboarding(params: {
  migrationCaseId: string;
  studentId?: string | null;
  firstName: string;
  lastName: string;
  phone?: string | null;
  email?: string | null;
  visaSubclass?: string | null;
}): Promise<boolean> {
  const dedupeId = `ONBOARD_VISA_${params.migrationCaseId}`;
  const existing = await prisma.auditLog.findFirst({
    where: { entity: 'AutomationReminder', entityId: dedupeId },
  });
  if (existing) return false;

  const subclassPart = params.visaSubclass ? ` (Subclass ${params.visaSubclass})` : '';
  const message =
    `Congratulations ${params.firstName}! Your Australian Visa${subclassPart} has been GRANTED!\n\n` +
    `Post-Grant Onboarding Checklist:\n` +
    `1. Verify visa conditions & expiry date in VEVO\n` +
    `2. Activate/update OSHC or Medicare (if eligible)\n` +
    `3. Set up your TFN, Australian bank account & Superannuation\n` +
    `4. Keep NexGen Consultants updated on any address or work changes\n\n` +
    `Wishing you all the best from NexGen Education & Migration Consultants!`;

  await dispatchClientNotification({
    phone: params.phone,
    email: params.email,
    studentId: params.studentId,
    subject: `Congratulations! Visa${subclassPart} Granted — Onboarding Checklist`,
    message,
  });

  await prisma.auditLog.create({
    data: {
      userName: 'AUTOPILOT',
      action: 'REMINDER',
      entity: 'AutomationReminder',
      entityId: dedupeId,
      details: `Visa Grant onboarding message sent to ${params.firstName} ${params.lastName}`,
    },
  });

  return true;
}
