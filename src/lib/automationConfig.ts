import { prisma } from '@/lib/prisma';

export interface AutomationConfig {
  autoReplyWhatsApp: boolean;
  autoAssignLeads: boolean;
  autoSendUploadLinkOnConvert: boolean;
  autoAppointmentReminders: boolean;
  autoVisaExpiryReminders: boolean;
  autoPaymentReminders: boolean;
  autoStageChecklists: boolean;
  autoNotifyOnDocUpload: boolean;
  staleLeadHours: number;
}

export const DEFAULT_AUTOMATION_CONFIG: AutomationConfig = {
  autoReplyWhatsApp: true,
  autoAssignLeads: true,
  autoSendUploadLinkOnConvert: true,
  autoAppointmentReminders: true,
  autoVisaExpiryReminders: true,
  autoPaymentReminders: true,
  autoStageChecklists: true,
  autoNotifyOnDocUpload: true,
  staleLeadHours: 24,
};

export interface IntegrationStatus {
  anthropic: boolean;
  whatsapp: boolean;
  emailResend: boolean;
  supabase: boolean;
  cron: boolean;
}

export function getIntegrationStatus(): IntegrationStatus {
  return {
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    whatsapp: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    emailResend: Boolean(process.env.RESEND_API_KEY),
    supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    cron: Boolean(process.env.CRON_SECRET),
  };
}

export async function getAutomationConfig(): Promise<AutomationConfig> {
  try {
    const latest = await prisma.auditLog.findFirst({
      where: { entity: 'AutomationConfig', action: 'CONFIG' },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest?.details) return { ...DEFAULT_AUTOMATION_CONFIG };
    const parsed = JSON.parse(latest.details);
    return {
      ...DEFAULT_AUTOMATION_CONFIG,
      ...parsed,
      staleLeadHours: Number(parsed.staleLeadHours) > 0 ? Number(parsed.staleLeadHours) : 24,
    };
  } catch {
    return { ...DEFAULT_AUTOMATION_CONFIG };
  }
}

export async function saveAutomationConfig(
  patch: Partial<AutomationConfig>,
  userId?: string,
  userName = 'ADMIN'
): Promise<AutomationConfig> {
  const current = await getAutomationConfig();
  const next: AutomationConfig = {
    ...current,
    ...patch,
    staleLeadHours:
      patch.staleLeadHours !== undefined
        ? Math.max(1, Math.min(168, Number(patch.staleLeadHours) || 24))
        : current.staleLeadHours,
  };

  await prisma.auditLog.create({
    data: {
      userId: userId ?? null,
      userName,
      action: 'CONFIG',
      entity: 'AutomationConfig',
      details: JSON.stringify(next),
    },
  });

  return next;
}
