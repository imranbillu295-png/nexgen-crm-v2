import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { target } = await req.json(); // ADMISSION | MIGRATION | ART | JRP | SKILLS_ASSESSMENT
  const enquiry = await prisma.enquiry.findUnique({ where: { id: params.id } });
  if (!enquiry) return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });

  const count = await prisma.student.count();
  const studentCode = `NXG-2026-${String(count + 1).padStart(3, '0')}`;

  const student = await prisma.student.create({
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
    const migCount = await prisma.migrationCase.count();
    await prisma.migrationCase.create({
      data: {
        caseNumber: `MIG-2026-${100 + migCount + 1}`,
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

  await prisma.enquiry.update({
    where: { id: enquiry.id },
    data: { status: newStatus, convertedStudentId: student.id },
  });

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

  return NextResponse.json({ student, status: newStatus });
}
