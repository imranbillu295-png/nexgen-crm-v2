import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { saveScannedDocsToStudent } from '@/lib/storage';
import { toTitleCase, toLowerEmail } from '@/lib/format';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const items = await prisma.skillsAssessment.findMany({
    include: { student: true },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  if (!body.firstName?.trim() || !body.authority || !body.occupation?.trim()) {
    return NextResponse.json(
      { error: 'First Name, Assessing Authority, and Nominated Occupation are required' },
      { status: 400 }
    );
  }

  const branchId = user.branchId || (await prisma.branch.findFirst())?.id;
  if (!branchId) return NextResponse.json({ error: 'Branch required' }, { status: 400 });

  const sCount = await prisma.student.count();
  const student = await prisma.student.create({
    data: {
      studentCode: `NXG-2026-${String(sCount + 1).padStart(3, '0')}`,
      firstName: toTitleCase(body.firstName),
      lastName: toTitleCase(body.lastName || ''),
      email: toLowerEmail(body.email),
      phone: String(body.phone || ''),
      dob: body.dob || null,
      nationality: body.nationality ? toTitleCase(body.nationality) : null,
      passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null,
      currentVisa: body.visaSubclass || '485',
      branchId,
      counsellorId: user.id,
    },
  });

  const created = await prisma.skillsAssessment.create({
    data: {
      studentId: student.id,
      firstName: toTitleCase(body.firstName),
      lastName: body.lastName ? toTitleCase(body.lastName) : null,
      phone: body.phone || null,
      email: toLowerEmail(body.email),
      dob: body.dob || null,
      passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null,
      nationality: body.nationality ? toTitleCase(body.nationality) : null,
      countryOfResidence: body.countryOfResidence || 'Australia',
      address: body.address ? toTitleCase(body.address) : null,
      assignedOfficer: body.assignedOfficer || user.name,
      status: body.status || 'Working',
      nextFollowUpDate: body.nextFollowUpDate || null,
      authority: body.authority,
      occupation: toTitleCase(body.occupation),
      anzscoCode: body.anzscoCode || null,
      pathwayStream: body.pathwayStream || null,
      referenceNo: body.referenceNo ? String(body.referenceNo).toUpperCase() : null,
      submittedDate: body.submittedDate || null,
      outcomeDate: body.outcomeDate || null,
      outcome: body.outcome || 'Pending',
      outcomeLetterRef: body.outcomeLetterRef || null,
      outcomeExpiry: body.outcomeExpiry || null,
      priorityProcessing: Boolean(body.priorityProcessing),
      priorityFee: Number(body.priorityFee || 0),
      portalUrl: body.portalUrl || null,
      portalUsername: body.portalUsername || null,
      portalPassword: body.portalPassword || null,
      securityQA: body.securityQA || null,
      linkedinUrl: body.linkedinUrl || null,
      qualifications: body.qualifications ? JSON.stringify(body.qualifications) : null,
      workExperience: body.workExperience ? JSON.stringify(body.workExperience) : null,
      visaSubclass: body.visaSubclass || null,
      visaExpiry: body.visaExpiry || null,
      englishTestType: body.englishTestType || null,
      englishTestDate: body.englishTestDate || null,
      overallScore: body.overallScore || null,
      listeningScore: body.listeningScore || null,
      readingScore: body.readingScore || null,
      writingScore: body.writingScore || null,
      speakingScore: body.speakingScore || null,
      trfNumber: body.trfNumber || null,
      documentChecklist: body.documentChecklist ? JSON.stringify(body.documentChecklist) : null,
      totalCharges: Number(body.totalCharges || 0),
      authorityFee: Number(body.authorityFee || 0),
      amountPaid: Number(body.amountPaid || 0),
      paymentStatus: body.paymentStatus || 'Unpaid',
      paymentDueDate: body.paymentDueDate || null,
      invoiceNumber: body.invoiceNumber || null,
      reminders: body.reminders ? JSON.stringify(body.reminders) : null,
      followUpLogs: body.followUpLogs ? JSON.stringify(body.followUpLogs) : null,
      notes: body.notes || null,
    },
    include: { student: true },
  });

  // Sync Reminders & Next Follow-up into Tasks + Follow-up Logs into CommunicationLog
  await syncSkillsFollowUps(created.id, student.id, branchId, user.id, `${created.firstName} ${created.lastName || ''}`.trim(), created.authority, body.nextFollowUpDate, body.reminders, body.followUpLogs);

  await saveScannedDocsToStudent(student.id, body.scannedDocs, user.name || 'AI_SCANNER');
  return NextResponse.json(created, { status: 201 });
}

async function syncSkillsFollowUps(
  skillsId: string,
  studentId: string,
  branchId: string,
  userId: string,
  clientName: string,
  authority: string,
  nextFollowUpDate?: string | null,
  reminders?: { date: string; text: string }[],
  followUpLogs?: { date: string; type: string; summary: string }[]
) {
  if (nextFollowUpDate) {
    const dedupeKey = `SKILLS_FU_${skillsId}_${nextFollowUpDate}`;
    const exists = await prisma.task.findUnique({ where: { dedupeKey } });
    if (!exists) {
      await prisma.task.create({
        data: {
          title: `Skills Follow-Up: ${clientName} (${authority})`,
          description: `Scheduled follow-up for ${authority} assessment.`,
          priority: 'HIGH',
          status: 'OPEN',
          dueDate: new Date(nextFollowUpDate),
          autoGenerated: true,
          dedupeKey,
          studentId,
          assignedToId: userId,
          branchId,
        },
      });
    }
  }

  if (Array.isArray(reminders)) {
    for (let i = 0; i < reminders.length; i++) {
      const r = reminders[i];
      if (!r?.text?.trim()) continue;
      const dedupeKey = `SKILLS_REM_${skillsId}_${i}_${r.date || 'NODATE'}`;
      const exists = await prisma.task.findUnique({ where: { dedupeKey } });
      if (!exists) {
        await prisma.task.create({
          data: {
            title: `Reminder (${clientName}): ${r.text.trim()}`,
            description: `${authority} Skills Assessment Reminder`,
            priority: 'HIGH',
            status: 'OPEN',
            dueDate: r.date ? new Date(r.date) : new Date(Date.now() + 86400000),
            autoGenerated: true,
            dedupeKey,
            studentId,
            assignedToId: userId,
            branchId,
          },
        });
      }
    }
  }

  if (Array.isArray(followUpLogs)) {
    for (const log of followUpLogs) {
      if (!log?.summary?.trim()) continue;
      const subject = `${authority} Skills Follow-up (${log.date || 'Today'})`;
      const summary = log.summary.trim();
      const exists = await prisma.communicationLog.findFirst({
        where: { studentId, subject, summary },
        select: { id: true },
      });
      if (exists) continue;
      await prisma.communicationLog.create({
        data: {
          studentId,
          channel: String(log.type || 'PHONE').toUpperCase(),
          direction: 'OUTBOUND',
          subject,
          summary,
          userId,
        },
      });
    }
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const updated = await prisma.skillsAssessment.update({
    where: { id: body.id },
    data: {
      ...(body.firstName !== undefined ? { firstName: toTitleCase(body.firstName) } : {}),
      ...(body.lastName !== undefined ? { lastName: body.lastName ? toTitleCase(body.lastName) : null } : {}),
      ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
      ...(body.email !== undefined ? { email: toLowerEmail(body.email) } : {}),
      ...(body.dob !== undefined ? { dob: body.dob || null } : {}),
      ...(body.passportNumber !== undefined ? { passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null } : {}),
      ...(body.nationality !== undefined ? { nationality: body.nationality ? toTitleCase(body.nationality) : null } : {}),
      ...(body.countryOfResidence !== undefined ? { countryOfResidence: body.countryOfResidence || null } : {}),
      ...(body.address !== undefined ? { address: body.address ? toTitleCase(body.address) : null } : {}),
      ...(body.assignedOfficer !== undefined ? { assignedOfficer: body.assignedOfficer || null } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.nextFollowUpDate !== undefined ? { nextFollowUpDate: body.nextFollowUpDate || null } : {}),
      ...(body.authority !== undefined ? { authority: body.authority } : {}),
      ...(body.occupation !== undefined ? { occupation: toTitleCase(body.occupation) } : {}),
      ...(body.anzscoCode !== undefined ? { anzscoCode: body.anzscoCode || null } : {}),
      ...(body.pathwayStream !== undefined ? { pathwayStream: body.pathwayStream || null } : {}),
      ...(body.referenceNo !== undefined ? { referenceNo: body.referenceNo ? String(body.referenceNo).toUpperCase() : null } : {}),
      ...(body.submittedDate !== undefined ? { submittedDate: body.submittedDate || null } : {}),
      ...(body.outcomeDate !== undefined ? { outcomeDate: body.outcomeDate || null } : {}),
      ...(body.outcome !== undefined ? { outcome: body.outcome } : {}),
      ...(body.outcomeLetterRef !== undefined ? { outcomeLetterRef: body.outcomeLetterRef || null } : {}),
      ...(body.outcomeExpiry !== undefined ? { outcomeExpiry: body.outcomeExpiry || null } : {}),
      ...(body.priorityProcessing !== undefined ? { priorityProcessing: Boolean(body.priorityProcessing) } : {}),
      ...(body.priorityFee !== undefined ? { priorityFee: Number(body.priorityFee || 0) } : {}),
      ...(body.portalUrl !== undefined ? { portalUrl: body.portalUrl || null } : {}),
      ...(body.portalUsername !== undefined ? { portalUsername: body.portalUsername || null } : {}),
      ...(body.portalPassword !== undefined ? { portalPassword: body.portalPassword || null } : {}),
      ...(body.securityQA !== undefined ? { securityQA: body.securityQA || null } : {}),
      ...(body.linkedinUrl !== undefined ? { linkedinUrl: body.linkedinUrl || null } : {}),
      ...(body.qualifications !== undefined ? { qualifications: JSON.stringify(body.qualifications) } : {}),
      ...(body.workExperience !== undefined ? { workExperience: JSON.stringify(body.workExperience) } : {}),
      ...(body.visaSubclass !== undefined ? { visaSubclass: body.visaSubclass || null } : {}),
      ...(body.visaExpiry !== undefined ? { visaExpiry: body.visaExpiry || null } : {}),
      ...(body.englishTestType !== undefined ? { englishTestType: body.englishTestType || null } : {}),
      ...(body.englishTestDate !== undefined ? { englishTestDate: body.englishTestDate || null } : {}),
      ...(body.overallScore !== undefined ? { overallScore: body.overallScore || null } : {}),
      ...(body.listeningScore !== undefined ? { listeningScore: body.listeningScore || null } : {}),
      ...(body.readingScore !== undefined ? { readingScore: body.readingScore || null } : {}),
      ...(body.writingScore !== undefined ? { writingScore: body.writingScore || null } : {}),
      ...(body.speakingScore !== undefined ? { speakingScore: body.speakingScore || null } : {}),
      ...(body.trfNumber !== undefined ? { trfNumber: body.trfNumber || null } : {}),
      ...(body.documentChecklist !== undefined ? { documentChecklist: JSON.stringify(body.documentChecklist) } : {}),
      ...(body.totalCharges !== undefined ? { totalCharges: Number(body.totalCharges || 0) } : {}),
      ...(body.authorityFee !== undefined ? { authorityFee: Number(body.authorityFee || 0) } : {}),
      ...(body.amountPaid !== undefined ? { amountPaid: Number(body.amountPaid || 0) } : {}),
      ...(body.paymentStatus !== undefined ? { paymentStatus: body.paymentStatus } : {}),
      ...(body.paymentDueDate !== undefined ? { paymentDueDate: body.paymentDueDate || null } : {}),
      ...(body.invoiceNumber !== undefined ? { invoiceNumber: body.invoiceNumber || null } : {}),
      ...(body.reminders !== undefined ? { reminders: JSON.stringify(body.reminders) } : {}),
      ...(body.followUpLogs !== undefined ? { followUpLogs: JSON.stringify(body.followUpLogs) } : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
    },
    include: { student: true },
  });

  const branchId = user.branchId || updated.student.branchId;
  await syncSkillsFollowUps(
    updated.id,
    updated.studentId,
    branchId,
    user.id,
    `${updated.firstName || updated.student.firstName} ${updated.lastName || ''}`.trim(),
    updated.authority,
    body.nextFollowUpDate,
    body.reminders,
    body.followUpLogs
  );

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Skills Assessment id required' }, { status: 400 });
  await prisma.skillsAssessment.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

