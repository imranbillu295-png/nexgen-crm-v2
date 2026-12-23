import { prisma } from '@/lib/prisma';
import {
  draftDepartmentEmailWithAI,
  fetchRecentInboxEmailsFromGmail,
  getValidGmailAccessToken,
  isGoogleOAuthConfigured,
  sendEmailViaMailbox,
} from '@/lib/emailAgent';
import { isOptedOut } from '@/lib/reminderQueue';
import { extractDriveUrls } from '@/lib/driveIntake';
import { processAdmissionIntake } from '@/lib/admissionIntake';

export interface EmailAutopilotResult {
  mailboxesChecked: number;
  inboxProcessed: number;
  autoRepliesSent: number;
  autoFollowUpsSent: number;
  intakesCreated: number;
  errors: string[];
}

/**
 * Runs full Email Agent automation across all active DepartmentMailboxes:
 * 1) Reads unread Gmail inbox messages, logs them, processes Drive admission links, and auto-replies in learned style.
 * 2) Sends automated follow-up emails for pending CoEs, pending docs, and expiring visas when enabled.
 */
export async function runEmailAgentAutopilot(): Promise<EmailAutopilotResult> {
  const result: EmailAutopilotResult = {
    mailboxesChecked: 0,
    inboxProcessed: 0,
    autoRepliesSent: 0,
    autoFollowUpsSent: 0,
    intakesCreated: 0,
    errors: [],
  };

  const mailboxes = await prisma.departmentMailbox.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
  });

  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

  for (const mailbox of mailboxes) {
    result.mailboxesChecked++;

    // 1. Sync unread inbox emails if Google Workspace OAuth is connected
    if (mailbox.refreshToken && isGoogleOAuthConfigured()) {
      try {
        const accessToken = await getValidGmailAccessToken(mailbox.id);
        const inbox = await fetchRecentInboxEmailsFromGmail(accessToken, 8);

        for (const msg of inbox) {
          const marker = `[GMAIL_ID:${msg.id}]`;
          const alreadyLogged = await prisma.communicationLog.findFirst({
            where: { subject: { contains: marker } },
            select: { id: true },
          });
          if (alreadyLogged) continue;

          result.inboxProcessed++;

          const matchedStudent = await prisma.student.findFirst({
            where: { email: msg.fromEmail },
            select: { id: true, firstName: true, lastName: true, studentCode: true },
          });

          await prisma.communicationLog.create({
            data: {
              studentId: matchedStudent?.id || null,
              channel: 'EMAIL',
              direction: 'INBOUND',
              subject: `${marker} [${mailbox.department}] ${msg.subject}`.slice(0, 240),
              summary: `From: ${msg.from}\n${msg.body.slice(0, 600)}`,
            },
          });

          // If email contains Google Drive links and looks like admission documents, auto-intake!
          const driveUrls = extractDriveUrls(msg.body);
          if (driveUrls.length > 0 && mailbox.department === 'ADMISSIONS') {
            try {
              await processAdmissionIntake({
                driveUrls,
                emailFrom: msg.fromEmail,
                emailSubject: msg.subject,
                emailBody: msg.body,
                userName: 'EMAIL_AUTOPILOT',
              });
              result.intakesCreated++;
            } catch (intakeErr) {
              result.errors.push(
                `Intake (${msg.fromEmail}): ${intakeErr instanceof Error ? intakeErr.message : 'failed'}`
              );
            }
          }

          // Auto-reply in learned department style when autoFollowUpEnabled is ON
          if (mailbox.autoFollowUpEnabled && process.env.ANTHROPIC_API_KEY) {
            const optedOut = await isOptedOut({ email: msg.fromEmail, channel: 'EMAIL' });
            if (!optedOut) {
              try {
                const draft = await draftDepartmentEmailWithAI({
                  department: mailbox.department,
                  senderName: mailbox.displayName,
                  senderEmail: mailbox.email,
                  learnedStyle: mailbox.learnedStyle,
                  signature: mailbox.signature,
                  purpose: 'AUTO_REPLY_ACKNOWLEDGEMENT',
                  recipientEmail: msg.fromEmail,
                  studentSummary: matchedStudent
                    ? `Existing Student: ${matchedStudent.firstName} ${matchedStudent.lastName} (${matchedStudent.studentCode})`
                    : `Sender: ${msg.from}`,
                  customNotes: `Reply politely acknowledging this incoming email and confirming next steps.\nIncoming Subject: ${msg.subject}\nIncoming Message:\n${msg.body.slice(0, 800)}`,
                });

                await sendEmailViaMailbox({
                  mailboxId: mailbox.id,
                  to: msg.fromEmail,
                  subject: draft.subject.startsWith('Re:') ? draft.subject : `Re: ${msg.subject}`,
                  body: draft.body,
                });

                await prisma.communicationLog.create({
                  data: {
                    studentId: matchedStudent?.id || null,
                    channel: 'EMAIL',
                    direction: 'OUTBOUND',
                    subject: `[AUTO-REPLY ${mailbox.department}] Re: ${msg.subject}`.slice(0, 240),
                    summary: draft.body.slice(0, 600),
                  },
                });
                result.autoRepliesSent++;
              } catch (replyErr) {
                result.errors.push(
                  `Auto-reply (${msg.fromEmail}): ${replyErr instanceof Error ? replyErr.message : 'failed'}`
                );
              }
            }
          }
        }
      } catch (inboxErr) {
        result.errors.push(
          `Inbox sync (${mailbox.email}): ${inboxErr instanceof Error ? inboxErr.message : 'failed'}`
        );
      }
    }

    // 2. Automated Follow-up Emails when autoFollowUpEnabled is ON
    if (!mailbox.autoFollowUpEnabled || !process.env.ANTHROPIC_API_KEY) continue;

    try {
      if (mailbox.department === 'ADMISSIONS') {
        const pendingStudents = await prisma.student.findMany({
          where: {
            coeStatus: 'PENDING',
            email: { not: null },
            createdAt: { lt: threeDaysAgo },
          },
          take: 5,
          orderBy: { updatedAt: 'asc' },
        });

        for (const s of pendingStudents) {
          if (!s.email) continue;
          if (await isOptedOut({ entityId: s.id, email: s.email, channel: 'EMAIL' })) continue;

          const recentEmail = await prisma.communicationLog.findFirst({
            where: {
              studentId: s.id,
              channel: 'EMAIL',
              direction: 'OUTBOUND',
              createdAt: { gte: threeDaysAgo },
            },
            select: { id: true },
          });
          if (recentEmail) continue;

          const draft = await draftDepartmentEmailWithAI({
            department: mailbox.department,
            senderName: mailbox.displayName,
            senderEmail: mailbox.email,
            learnedStyle: mailbox.learnedStyle,
            signature: mailbox.signature,
            purpose: 'COE_AND_ADMISSION_FOLLOWUP',
            recipientEmail: s.email,
            studentSummary: `Student: ${s.firstName} ${s.lastName} (${s.studentCode}), Provider: ${s.collegeProvider || 'N/A'}, Course: ${s.courseName || 'N/A'}, CoE Status: ${s.coeStatus}`,
          });

          await sendEmailViaMailbox({
            mailboxId: mailbox.id,
            to: s.email,
            subject: draft.subject,
            body: draft.body,
          });

          await prisma.communicationLog.create({
            data: {
              studentId: s.id,
              channel: 'EMAIL',
              direction: 'OUTBOUND',
              subject: `[AUTO-FOLLOWUP ${mailbox.department}] ${draft.subject}`.slice(0, 240),
              summary: draft.body.slice(0, 600),
            },
          });
          result.autoFollowUpsSent++;
        }
      } else if (mailbox.department === 'VISA' || mailbox.department === 'MIGRATION') {
        const pendingCases = await prisma.migrationCase.findMany({
          where: {
            stage: { notIn: ['GRANTED', 'REFUSED'] },
            createdAt: { lt: fiveDaysAgo },
          },
          include: { student: true },
          take: 5,
          orderBy: { updatedAt: 'asc' },
        });

        for (const m of pendingCases) {
          const targetEmail = m.email || m.student.email;
          if (!targetEmail) continue;
          if (await isOptedOut({ entityId: m.studentId, email: targetEmail, channel: 'EMAIL' })) continue;

          const recentEmail = await prisma.communicationLog.findFirst({
            where: {
              studentId: m.studentId,
              channel: 'EMAIL',
              direction: 'OUTBOUND',
              createdAt: { gte: fiveDaysAgo },
            },
            select: { id: true },
          });
          if (recentEmail) continue;

          const draft = await draftDepartmentEmailWithAI({
            department: mailbox.department,
            senderName: mailbox.displayName,
            senderEmail: mailbox.email,
            learnedStyle: mailbox.learnedStyle,
            signature: mailbox.signature,
            purpose: 'VISA_MIGRATION_FOLLOWUP',
            recipientEmail: targetEmail,
            studentSummary: `Client: ${m.student.firstName} ${m.student.lastName}, Case: ${m.caseNumber}, Visa Subclass: ${m.visaSubclass}, Stage: ${m.stage}`,
          });

          await sendEmailViaMailbox({
            mailboxId: mailbox.id,
            to: targetEmail,
            subject: draft.subject,
            body: draft.body,
          });

          await prisma.communicationLog.create({
            data: {
              studentId: m.studentId,
              channel: 'EMAIL',
              direction: 'OUTBOUND',
              subject: `[AUTO-FOLLOWUP ${mailbox.department}] ${draft.subject}`.slice(0, 240),
              summary: draft.body.slice(0, 600),
            },
          });
          result.autoFollowUpsSent++;
        }
      }
    } catch (fuErr) {
      result.errors.push(
        `Follow-ups (${mailbox.email}): ${fuErr instanceof Error ? fuErr.message : 'failed'}`
      );
    }
  }

  return result;
}
