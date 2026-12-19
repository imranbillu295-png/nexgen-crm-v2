import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@/lib/prisma';
import { sendEmailMessage, sendWhatsAppMessage } from '@/lib/messaging';

export async function sendDailyMorningBriefing(force = false): Promise<{
  sent: boolean;
  recipients: number;
  summary: string;
}> {
  const now = new Date();
  const dayKey = now.toISOString().slice(0, 10);
  const dedupeId = `MORNING_BRIEFING_${dayKey}`;

  if (!force) {
    const existing = await prisma.auditLog.findFirst({
      where: { entity: 'AutomationReminder', entityId: dedupeId },
    });
    if (existing) {
      return { sent: false, recipients: 0, summary: 'Already sent today.' };
    }
  }

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    appointmentsToday,
    newLeads24h,
    highPriorityLeads,
    overdueTasks,
    pendingCoes,
    expiringVisas,
    managers,
  ] = await Promise.all([
    prisma.appointment.findMany({
      where: { scheduledAt: { gte: todayStart, lt: todayEnd }, status: 'SCHEDULED' },
      select: { clientName: true, scheduledAt: true, staffName: true, mode: true },
    }),
    prisma.enquiry.count({ where: { createdAt: { gte: yesterday } } }),
    prisma.enquiry.count({ where: { priority: { in: ['High', 'Urgent'] }, status: 'NEW' } }),
    prisma.task.count({ where: { status: { not: 'DONE' }, dueDate: { lt: now } } }),
    prisma.application.count({ where: { coeStatus: { equals: 'PENDING', mode: 'insensitive' } } }),
    prisma.visaRecord.findMany({
      where: { status: { in: ['ACTIVE', 'EXPIRING_SOON', 'BRIDGING'] } },
      include: { student: { select: { firstName: true, lastName: true } } },
    }),
    prisma.user.findMany({
      where: { active: true, role: { in: ['SUPER_ADMIN', 'BRANCH_MANAGER'] } },
      select: { name: true, email: true },
    }),
  ]);

  const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const urgentVisas = expiringVisas.filter((v) => {
    const d = new Date(v.expiryDate);
    return !isNaN(d.getTime()) && d <= in14Days;
  });

  const rawMetrics = {
    date: dayKey,
    appointmentsToday: appointmentsToday.length,
    appointmentList: appointmentsToday.slice(0, 5),
    newLeads24h,
    highPriorityNewLeads: highPriorityLeads,
    overdueTasks,
    pendingCoes,
    visasExpiringIn14Days: urgentVisas.length,
  };

  let summary =
    `NexGen CRM Morning Briefing (${dayKey})\n` +
    `• Today's Appointments: ${appointmentsToday.length}\n` +
    `• New Leads (24h): ${newLeads24h} (High-Priority New: ${highPriorityLeads})\n` +
    `• Pending CoEs: ${pendingCoes}\n` +
    `• Overdue Tasks: ${overdueTasks}\n` +
    `• Visas Expiring <=14 Days: ${urgentVisas.length}`;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (apiKey) {
    try {
      const client = new Anthropic({ apiKey });
      const msg = await client.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 350,
        messages: [
          {
            role: 'user',
            content: `Write a crisp, executive 5-bullet Morning Briefing for the Consultancy Director based on these live CRM stats:\n${JSON.stringify(rawMetrics)}`,
          },
        ],
      });
      const text = msg.content[0]?.type === 'text' ? msg.content[0].text.trim() : '';
      if (text) summary = text;
    } catch {
      // keep deterministic summary
    }
  }

  let recipients = 0;
  for (const m of managers) {
    if (m.email) {
      await sendEmailMessage({
        to: m.email,
        subject: `NexGen CRM Morning Briefing — ${dayKey}`,
        text: summary,
      });
      recipients++;
    }
  }

  if (process.env.OWNER_WHATSAPP_PHONE) {
    await sendWhatsAppMessage({
      to: process.env.OWNER_WHATSAPP_PHONE,
      message: summary,
      subject: `Owner Morning Briefing (${dayKey})`,
    });
    recipients++;
  }

  await prisma.auditLog.create({
    data: {
      userName: 'AUTOPILOT',
      action: 'REMINDER',
      entity: 'AutomationReminder',
      entityId: dedupeId,
      details: `Morning briefing dispatched to ${recipients} manager/owner recipients`,
    },
  });

  return { sent: true, recipients, summary };
}
