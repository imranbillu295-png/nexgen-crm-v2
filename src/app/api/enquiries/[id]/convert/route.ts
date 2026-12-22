import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getAutomationConfig } from '@/lib/automationConfig';
import { dispatchClientNotification } from '@/lib/messaging';
import { cancelStaleJobsForEntity } from '@/lib/reminderQueue';
import crypto from 'crypto';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { target } = await req.json(); // ADMISSION | MIGRATION | ART | JRP | SKILLS_ASSESSMENT
  const enquiry = await prisma.enquiry.findUnique({ where: { id: params.id } });
  if (!enquiry) return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });

  const uniqueSuffix = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const studentCode = `NXG-2026-${uniqueSuffix}`;
  const prefixMap: Record<string, string> = {
    MIGRATION: 'mig_stu_',
    ART: 'art_stu_',
    JRP: 'jrp_stu_',
    SKILLS_ASSESSMENT: 'skills_stu_',
  };
  const customStudentId = prefixMap[target] ? `${prefixMap[target]}${enquiry.id}` : undefined;

  const student = customStudentId
    ? await prisma.student.upsert({
        where: { id: customStudentId },
        update: {},
        create: {
          id: customStudentId,
          studentCode,
          firstName: enquiry.firstName,
          lastName: enquiry.lastName,
          dob: enquiry.dob,
          gender: enquiry.gender,
          maritalStatus: enquiry.maritalStatus,
          nationality: enquiry.nationality,
          passportNumber: enquiry.passportNumber,
          email: enquiry.email,
          phone: enquiry.phone,
          currentVisa: enquiry.visaSubclass || '500',
          onshoreStatus: 'ONSHORE',
          paymentStatus: 'PENDING',
          coeStatus: target === 'ADMISSION' ? 'PENDING' : 'NA',
          admissionStatus: target === 'ADMISSION' ? 'Conditional Offer' : 'ALL',
          admissionNotes: enquiry.notes,
          branchId: enquiry.branchId,
          counsellorId: enquiry.assignedToId || user.id,
        },
      })
    : await prisma.student.create({
        data: {
          studentCode,
          firstName: enquiry.firstName,
          lastName: enquiry.lastName,
          dob: enquiry.dob,
          gender: enquiry.gender,
          maritalStatus: enquiry.maritalStatus,
          nationality: enquiry.nationality,
          passportNumber: enquiry.passportNumber,
          email: enquiry.email,
          phone: enquiry.phone,
          currentVisa: enquiry.visaSubclass || '500',
          onshoreStatus: 'ONSHORE',
          paymentStatus: 'PENDING',
          coeStatus: target === 'ADMISSION' ? 'PENDING' : 'NA',
          admissionStatus: target === 'ADMISSION' ? 'Conditional Offer' : 'ALL',
          admissionNotes: enquiry.notes,
          branchId: enquiry.branchId,
          counsellorId: enquiry.assignedToId || user.id,
        },
      });

  let newStatus = 'CONVERTED_TO_ADMISSION';

  if (target === 'MIGRATION') {
    const migSuffix = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
    await prisma.migrationCase.create({
      data: {
        caseNumber: `MIG-2026-${migSuffix}`,
        studentId: student.id,
        firstName: enquiry.firstName,
        lastName: enquiry.lastName,
        email: enquiry.email,
        mobile: enquiry.phone,
        visaSubclass: enquiry.visaSubclass || '485',
        onshoreStatus: 'ONSHORE',
        stage: 'INTAKE',
        paymentStatus: 'PENDING',
        caseNotes: enquiry.notes,
        branchId: enquiry.branchId,
        officerId: user.id,
        caseOfficerName: user.name,
      },
    });
    newStatus = 'CONVERTED_TO_MIGRATION';
  } else if (target === 'ART') {
    const artCount = await prisma.artCase.count();
    await prisma.artCase.create({
      data: {
        studentId: student.id,
        tribunalRef: `ART-2026-${4500 + artCount + 1}`,
        firstName: enquiry.firstName,
        lastName: enquiry.lastName,
        phone: enquiry.phone,
        email: enquiry.email,
        dob: enquiry.dob,
        passportNumber: enquiry.passportNumber,
        nationality: enquiry.nationality,
        assignedStaff: user.name,
        visaRefused: enquiry.visaSubclass || '500',
        lodgementDate: new Date().toISOString().slice(0, 10),
        stage: 'Lodged',
        notes: enquiry.notes,
      },
    });
    newStatus = 'CONVERTED_TO_ART';
  } else if (target === 'JRP') {
    const jrpCount = await prisma.jrpCase.count();
    await prisma.jrpCase.create({
      data: {
        studentId: student.id,
        traRef: `TRA-JRP-${883000 + jrpCount + 1}`,
        firstName: enquiry.firstName,
        lastName: enquiry.lastName,
        phone: enquiry.phone,
        email: enquiry.email,
        dob: enquiry.dob,
        passportNumber: enquiry.passportNumber,
        nationality: enquiry.nationality,
        assignedStaff: user.name,
        occupation: enquiry.visaSubclass || 'Chef (351311)',
        currentStep: 'PSA',
        notes: enquiry.notes,
      },
    });
    newStatus = 'CONVERTED_TO_JRP';
  } else if (target === 'SKILLS_ASSESSMENT') {
    await prisma.skillsAssessment.create({
      data: {
        studentId: student.id,
        firstName: enquiry.firstName,
        lastName: enquiry.lastName,
        phone: enquiry.phone,
        email: enquiry.email,
        dob: enquiry.dob,
        passportNumber: enquiry.passportNumber,
        nationality: enquiry.nationality,
        assignedOfficer: user.name,
        authority: 'ACS',
        occupation: enquiry.visaSubclass || 'Software Engineer',
        status: 'Working',
        notes: enquiry.notes,
      },
    });
    newStatus = 'CONVERTED_TO_SKILLS';
  }

  // Cancel any pending enquiry follow-up reminders & permanently remove from Enquiries
  await cancelStaleJobsForEntity(enquiry.id, `Converted to ${target}`);
  await prisma.enquiry.delete({ where: { id: enquiry.id } });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CONVERT',
      entity: 'Enquiry',
      entityId: enquiry.id,
      details: `Converted enquiry ${enquiry.firstName} ${enquiry.lastName} to ${target} (${student.studentCode})`,
    },
  });

  const config = await getAutomationConfig();
  let uploadLink: string | null = null;

  if (config.autoSendUploadLinkOnConvert) {
    const token = crypto.randomBytes(16).toString('hex');
    await prisma.uploadToken.create({
      data: {
        token,
        studentId: student.id,
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    });
    const baseUrl = process.env.NEXTAUTH_URL || 'https://crm.nexgenconsultants.com.au';
    uploadLink = `${baseUrl.replace(/\/$/, '')}/upload/${token}`;
    try {
      await dispatchClientNotification({
        phone: student.phone,
        email: student.email,
        studentId: student.id,
        subject: `NexGen Portal: Upload Your ${target} Documents`,
        message: `Hi ${student.firstName}, welcome to NexGen Consultants! Please upload your required documents securely using this link (valid 14 days): ${uploadLink}`,
      });
    } catch (err) {
      console.warn('Notification dispatch skipped during convert:', err);
    }
  }

  if (config.autoStageChecklists) {
    const dedupeKey = `AUTO_ONBOARD_${student.id}`;
    const existingTask = await prisma.task.findUnique({ where: { dedupeKey } });
    if (!existingTask) {
      await prisma.task.create({
        data: {
          title: `Onboarding Checklist: ${student.firstName} ${student.lastName} (${target})`,
          description: `Verify passport, English test, academic transcripts, and initial payment for ${student.studentCode}.`,
          priority: 'HIGH',
          status: 'OPEN',
          dueDate: new Date(Date.now() + 48 * 60 * 60 * 1000),
          autoGenerated: true,
          dedupeKey,
          studentId: student.id,
          assignedToId: student.counsellorId,
          branchId: student.branchId,
        },
      });
    }
  }

  return NextResponse.json({ student, status: newStatus, uploadLink });
}
