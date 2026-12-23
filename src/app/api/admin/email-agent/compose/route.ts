import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/rbac';
import { draftDepartmentEmailWithAI, sendEmailViaMailbox } from '@/lib/emailAgent';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const action = String(body.action || 'draft');
    const mailboxId = String(body.mailboxId || '').trim();
    const studentId = body.studentId ? String(body.studentId).trim() : null;

    if (!mailboxId) {
      return NextResponse.json({ error: 'Select a department mailbox first' }, { status: 400 });
    }

    const mailbox = await prisma.departmentMailbox.findUnique({ where: { id: mailboxId } });
    if (!mailbox) return NextResponse.json({ error: 'Mailbox not found' }, { status: 404 });

    if (action === 'draft') {
      const purpose = String(body.purpose || 'COLLEGE_APPLY');
      const recipientEmail = String(body.recipientEmail || '').trim() || 'admissions@college.edu.au';
      let studentSummary = 'General enquiry / follow-up.';

      if (studentId) {
        const student = await prisma.student.findUnique({
          where: { id: studentId },
          include: {
            applications: {
              take: 1,
              orderBy: { updatedAt: 'desc' },
              include: { provider: true, course: true, intake: true },
            },
            documents: { select: { category: true, fileName: true, fileUrl: true } },
          },
        });

        if (student) {
          const latestApp = student.applications[0];
          const docLines = student.documents
            .map((d) => `- [${d.category}] ${d.fileName}: ${d.fileUrl}`)
            .join('\n');
          studentSummary = [
            `Student: ${student.firstName} ${student.lastName} (${student.studentCode})`,
            `Email: ${student.email || 'N/A'} | Phone: ${student.phone} | DOB: ${student.dob || 'N/A'}`,
            `Nationality: ${student.nationality || 'N/A'} | Passport: ${student.passportNumber || 'N/A'}`,
            `English: ${student.englishTestType || 'N/A'} ${student.overallScore || ''}`.trim(),
            latestApp
              ? `Application: ${latestApp.provider.name} — ${latestApp.course.name} (${latestApp.intake?.label || 'Next Intake'}), Offer: ${latestApp.offerStatus}, CoE: ${latestApp.coeStatus}`
              : `Provider: ${student.collegeProvider || 'N/A'} | Course: ${student.courseName || 'N/A'}`,
            latestApp?.driveLink ? `Google Drive Folder/Docs Link: ${latestApp.driveLink}` : '',
            docLines ? `Uploaded Documents:\n${docLines}` : 'Uploaded Documents: None attached yet',
          ]
            .filter(Boolean)
            .join('\n');
        }
      }

      const draft = await draftDepartmentEmailWithAI({
        department: mailbox.department,
        senderName: mailbox.displayName,
        senderEmail: mailbox.email,
        learnedStyle: mailbox.learnedStyle,
        signature: mailbox.signature,
        purpose,
        recipientEmail,
        studentSummary,
        customNotes: body.customNotes ? String(body.customNotes) : undefined,
      });

      return NextResponse.json(draft);
    }

    if (action === 'send') {
      const to = String(body.to || '').trim();
      const subject = String(body.subject || '').trim();
      const emailBody = String(body.body || '').trim();
      if (!to || !subject || !emailBody) {
        return NextResponse.json({ error: 'To, Subject, and Body are required' }, { status: 400 });
      }

      const sent = await sendEmailViaMailbox({
        mailboxId: mailbox.id,
        to,
        subject,
        body: emailBody,
      });

      await prisma.communicationLog.create({
        data: {
          studentId: studentId || null,
          channel: 'EMAIL',
          direction: 'OUTBOUND',
          subject: `[${mailbox.department}] ${subject}`,
          summary: `Sent from ${mailbox.email} to ${to} via ${sent.via}.\n${emailBody.slice(0, 500)}`,
          userId: user.id,
        },
      });

      return NextResponse.json({ ok: true, via: sent.via });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Email Agent failed';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
