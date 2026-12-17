import { prisma } from '@/lib/prisma';

export interface SendMessageResult {
  channel: 'WHATSAPP' | 'EMAIL';
  delivered: boolean;
  mode: 'live' | 'logged-only';
  error?: string;
}

export async function sendWhatsAppMessage(params: {
  to: string;
  message: string;
  studentId?: string | null;
  subject?: string;
}): Promise<SendMessageResult> {
  const phone = params.to.replace(/[^0-9+]/g, '');
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  let delivered = false;
  let mode: 'live' | 'logged-only' = 'logged-only';
  let error: string | undefined;

  if (accessToken && phoneNumberId && phone) {
    try {
      const res = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone.replace(/^\+/, ''),
          type: 'text',
          text: { body: params.message },
        }),
      });
      if (res.ok) {
        delivered = true;
        mode = 'live';
      } else {
        error = await res.text();
      }
    } catch (err) {
      error = String(err);
    }
  }

  await prisma.communicationLog.create({
    data: {
      studentId: params.studentId ?? null,
      channel: 'WHATSAPP',
      direction: 'OUTBOUND',
      subject: params.subject || `WhatsApp Auto-Message (${mode === 'live' ? 'Sent' : 'Queued/Logged'})`,
      summary: error ? `${params.message} [Delivery note: ${error.slice(0, 120)}]` : params.message,
    },
  });

  return { channel: 'WHATSAPP', delivered, mode, error };
}

export async function sendEmailMessage(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  studentId?: string | null;
}): Promise<SendMessageResult> {
  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.EMAIL_FROM || 'NexGen CRM <noreply@nexgenconsultants.com.au>';

  let delivered = false;
  let mode: 'live' | 'logged-only' = 'logged-only';
  let error: string | undefined;

  if (resendKey && params.to) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          text: params.text,
          html: params.html || `<p>${params.text.replace(/\n/g, '<br/>')}</p>`,
        }),
      });
      if (res.ok) {
        delivered = true;
        mode = 'live';
      } else {
        error = await res.text();
      }
    } catch (err) {
      error = String(err);
    }
  }

  await prisma.communicationLog.create({
    data: {
      studentId: params.studentId ?? null,
      channel: 'EMAIL',
      direction: 'OUTBOUND',
      subject: `${params.subject} (${mode === 'live' ? 'Sent' : 'Logged'})`,
      summary: error ? `${params.text} [Delivery note: ${error.slice(0, 120)}]` : params.text,
    },
  });

  return { channel: 'EMAIL', delivered, mode, error };
}

export async function dispatchClientNotification(params: {
  phone?: string | null;
  email?: string | null;
  subject: string;
  message: string;
  studentId?: string | null;
}): Promise<SendMessageResult[]> {
  const results: SendMessageResult[] = [];
  if (params.phone) {
    results.push(
      await sendWhatsAppMessage({
        to: params.phone,
        message: params.message,
        studentId: params.studentId,
        subject: params.subject,
      })
    );
  }
  if (params.email) {
    results.push(
      await sendEmailMessage({
        to: params.email,
        subject: params.subject,
        text: params.message,
        studentId: params.studentId,
      })
    );
  }
  return results;
}
