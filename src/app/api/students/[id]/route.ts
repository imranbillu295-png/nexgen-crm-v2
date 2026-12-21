import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { toTitleCase, toLowerEmail } from '@/lib/format';
import { getAutomationConfig } from '@/lib/automationConfig';
import { sendCoeReceivedOnboarding } from '@/lib/onboardingAutomation';
import crypto from 'crypto';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const student = await prisma.student.findUnique({
    where: { id: params.id },
    include: {
      branch: true,
      counsellor: { select: { id: true, name: true } },
      counsellingNotes: { orderBy: { createdAt: 'desc' } },
      applications: { include: { provider: true, course: true, intake: true } },
      documents: { orderBy: { createdAt: 'desc' } },
      uploadTokens: { orderBy: { createdAt: 'desc' }, take: 3 },
      migrationCases: { include: { notes: true } },
      visaRecords: true,
      artCases: true,
      jrpCases: true,
      skillsAssessments: true,
      tasks: { orderBy: { dueDate: 'asc' } },
      invoices: { include: { items: true } },
      communicationLogs: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!student) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(student);
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  if (body.action === 'ADD_NOTE') {
    const note = await prisma.counsellingNote.create({
      data: {
        studentId: params.id,
        author: user.name,
        content: String(body.content || '').toUpperCase(),
      },
    });
    return NextResponse.json(note, { status: 201 });
  }

  if (body.action === 'GENERATE_UPLOAD_TOKEN') {
    const token = crypto.randomBytes(16).toString('hex');
    const created = await prisma.uploadToken.create({
      data: {
        token,
        studentId: params.id,
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    });
    return NextResponse.json(created, { status: 201 });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  let admissionStatus = body.admissionStatus;
  if (!admissionStatus && (body.coeStatus || body.offerStatus)) {
    const coeStat = String(body.coeStatus || '').toLowerCase();
    const offStat = String(body.offerStatus || '').toLowerCase();
    if (coeStat === 'enrolled') admissionStatus = 'Enrolled';
    else if (coeStat === 'cancelled') admissionStatus = 'Cancelled';
    else if (coeStat === 'deferred') admissionStatus = 'Deferred';
    else if (coeStat === 'received') admissionStatus = 'COE';
    else if (offStat === 'voe') admissionStatus = 'VOE';
    else if (offStat === 'conditional offer') admissionStatus = 'Conditional Offer';
  }

  const updated = await prisma.student.update({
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
      ...(body.phone !== undefined ? { phone: String(body.phone || '') } : {}),
      ...(body.whatsapp !== undefined ? { whatsapp: body.whatsapp ? String(body.whatsapp).trim() : null } : {}),
      ...(body.abnNumber !== undefined ? { abnNumber: body.abnNumber ? String(body.abnNumber).trim() : null } : {}),
      ...(body.usiNumber !== undefined ? { usiNumber: body.usiNumber ? String(body.usiNumber).trim().toUpperCase() : null } : {}),
      ...(body.emergencyContactName !== undefined ? { emergencyContactName: body.emergencyContactName ? toTitleCase(body.emergencyContactName) : null } : {}),
      ...(body.emergencyContactPhone !== undefined ? { emergencyContactPhone: body.emergencyContactPhone ? String(body.emergencyContactPhone).trim() : null } : {}),
      ...(body.emergencyContactRelation !== undefined ? { emergencyContactRelation: body.emergencyContactRelation ? toTitleCase(body.emergencyContactRelation) : null } : {}),
      ...(body.streetAddress !== undefined ? { streetAddress: body.streetAddress ? toTitleCase(body.streetAddress) : null } : {}),
      ...(body.city !== undefined ? { city: body.city ? toTitleCase(body.city) : null } : {}),
      ...(body.state !== undefined ? { state: body.state ? toTitleCase(body.state) : null } : {}),
      ...(body.postcode !== undefined ? { postcode: body.postcode ? String(body.postcode).trim().toUpperCase() : null } : {}),
      ...(body.broughtInBy !== undefined ? { broughtInBy: body.broughtInBy || null } : {}),
      ...(body.highestQualification !== undefined ? { highestQualification: body.highestQualification || null } : {}),
      ...(body.previousInstitution !== undefined ? { previousInstitution: body.previousInstitution ? toTitleCase(body.previousInstitution) : null } : {}),
      ...(body.graduationYear !== undefined ? { graduationYear: body.graduationYear || null } : {}),
      ...(body.educationHistory !== undefined ? { educationHistory: Array.isArray(body.educationHistory) ? JSON.stringify(body.educationHistory) : (body.educationHistory || null) } : {}),
      ...(body.gpaPercentage !== undefined ? { gpaPercentage: body.gpaPercentage || null } : {}),
      ...(body.englishTestType !== undefined ? { englishTestType: body.englishTestType || null } : {}),
      ...(body.overallScore !== undefined ? { overallScore: body.overallScore || null } : {}),
      ...(body.listeningScore !== undefined ? { listeningScore: body.listeningScore || null } : {}),
      ...(body.readingScore !== undefined ? { readingScore: body.readingScore || null } : {}),
      ...(body.writingScore !== undefined ? { writingScore: body.writingScore || null } : {}),
      ...(body.speakingScore !== undefined ? { speakingScore: body.speakingScore || null } : {}),
      ...(body.englishTestDate !== undefined ? { englishTestDate: body.englishTestDate || null } : {}),
      ...(body.collegeProvider !== undefined ? { collegeProvider: body.collegeProvider ? toTitleCase(body.collegeProvider) : null } : {}),
      ...(body.courseName !== undefined ? { courseName: body.courseName ? toTitleCase(body.courseName) : null } : {}),
      ...(body.campusLocation !== undefined ? { campusLocation: body.campusLocation ? toTitleCase(body.campusLocation) : null } : {}),
      ...(body.intakeLabel !== undefined ? { intakeLabel: body.intakeLabel ? toTitleCase(body.intakeLabel) : null } : {}),
      ...(body.courseStartDate !== undefined ? { courseStartDate: body.courseStartDate || null } : {}),
      ...(body.courseEndDate !== undefined ? { courseEndDate: body.courseEndDate || null } : {}),
      ...(body.tuitionFee !== undefined ? { tuitionFee: body.tuitionFee ? Number(body.tuitionFee) : null } : {}),
      ...(body.initialDeposit !== undefined ? { initialDeposit: body.initialDeposit ? Number(body.initialDeposit) : null } : {}),
      ...(body.scholarship !== undefined ? { scholarship: body.scholarship ? Number(body.scholarship) : null } : {}),
      ...(body.offerStatus !== undefined ? { offerStatus: body.offerStatus || null } : {}),
      ...(body.offerDate !== undefined ? { offerDate: body.offerDate || null } : {}),
      ...(body.coeNumber !== undefined ? { coeNumber: body.coeNumber ? String(body.coeNumber).trim().toUpperCase() : null } : {}),
      ...(body.coeStatus !== undefined ? { coeStatus: String(body.coeStatus).toUpperCase() } : {}),
      ...(body.coeDate !== undefined ? { coeDate: body.coeDate || null } : {}),
      ...(body.paymentStatus !== undefined ? { paymentStatus: String(body.paymentStatus).toUpperCase() } : {}),
      ...(body.paymentMethod !== undefined ? { paymentMethod: body.paymentMethod || null } : {}),
      ...(body.paymentDate !== undefined ? { paymentDate: body.paymentDate || null } : {}),
      ...(body.invoiceNumber !== undefined ? { invoiceNumber: body.invoiceNumber ? String(body.invoiceNumber).trim().toUpperCase() : null } : {}),
      ...(body.voeStatus !== undefined ? { voeStatus: body.voeStatus || null } : {}),
      ...(body.driveLink !== undefined ? { driveLink: body.driveLink ? String(body.driveLink).trim() : null } : {}),
      ...(body.applicationSentTo !== undefined ? { applicationSentTo: body.applicationSentTo ? toTitleCase(body.applicationSentTo) : null } : {}),
      ...(body.applicationReceivedFrom !== undefined ? { applicationReceivedFrom: body.applicationReceivedFrom ? toTitleCase(body.applicationReceivedFrom) : null } : {}),
      ...(body.processedBy !== undefined ? { processedBy: body.processedBy ? toTitleCase(body.processedBy) : null } : {}),
      ...(body.admissionNotes !== undefined ? { admissionNotes: body.admissionNotes ? String(body.admissionNotes) : null } : {}),
      ...(admissionStatus ? { admissionStatus } : {}),
      ...(body.onshoreStatus ? { onshoreStatus: String(body.onshoreStatus).toUpperCase() } : {}),
      ...(body.currentVisa !== undefined ? { currentVisa: body.currentVisa ? String(body.currentVisa).toUpperCase() : null } : {}),
      ...(body.visaGrantDate !== undefined ? { visaGrantDate: body.visaGrantDate || null } : {}),
      ...(body.visaExpiry !== undefined ? { visaExpiry: body.visaExpiry || null } : {}),
    },
  });

  if (admissionStatus && ['Conditional Offer', 'COE', 'Enrolled', 'VOE'].includes(admissionStatus)) {
    const config = await getAutomationConfig();
    if (config.autoStageChecklists) {
      const stageKey = admissionStatus.toUpperCase().replace(/\s+/g, '_');
      const dedupeKey = `AUTO_STAGE_${updated.id}_${stageKey}`;
      const existing = await prisma.task.findUnique({ where: { dedupeKey } });
      if (!existing) {
        const descMap: Record<string, string> = {
          'Conditional Offer': 'Collect OSHC, initial tuition deposit, and GS/GTE conditions to request CoE.',
          VOE: 'Verify Offer of Enrolment details and confirm tuition payment schedule.',
          COE: 'CoE received — prepare Student Visa (Subclass 500) lodgement checklist.',
          Enrolled: 'Confirm student orientation, OSHC activation, and first-term check-in.',
        };
        await prisma.task.create({
          data: {
            title: `Stage Checklist (${admissionStatus}): ${updated.firstName} ${updated.lastName}`,
            description: descMap[admissionStatus] || `Complete ${admissionStatus} stage requirements.`,
            priority: 'HIGH',
            status: 'OPEN',
            dueDate: new Date(Date.now() + 48 * 60 * 60 * 1000),
            autoGenerated: true,
            dedupeKey,
            studentId: updated.id,
            assignedToId: updated.counsellorId,
            branchId: updated.branchId,
          },
        });
      }
    }
  }

  if (updated.coeStatus === 'RECEIVED' || updated.admissionStatus === 'COE') {
    await sendCoeReceivedOnboarding({
      studentId: updated.id,
      firstName: updated.firstName,
      lastName: updated.lastName,
      phone: updated.phone,
      email: updated.email,
      collegeProvider: updated.collegeProvider,
      courseName: updated.courseName,
      coeNumber: updated.coeNumber,
    });
  }

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!['SUPER_ADMIN', 'BRANCH_MANAGER'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden: Only Admin or Branch Manager can delete students' }, { status: 403 });
  }

  await prisma.student.delete({ where: { id: params.id } });
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'DELETE',
      entity: 'Student',
      entityId: params.id,
      details: `Deleted student ${params.id}`,
    },
  });
  return NextResponse.json({ ok: true });
}
