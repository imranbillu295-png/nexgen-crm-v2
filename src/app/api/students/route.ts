import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import { toTitleCase, toLowerEmail } from '@/lib/format';
import { runAutoFollowUpEngine } from '@/lib/followUpEngine';
import { findDuplicates } from '@/lib/duplicateCheck';
import { saveScannedDocsToStudent } from '@/lib/storage';
import crypto from 'crypto';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const q = req.nextUrl.searchParams.get('q')?.trim();
  const tab = req.nextUrl.searchParams.get('tab');

  const students = await prisma.student.findMany({
    where: {
      ...getBranchFilter(user),
      AND: [
        { id: { not: { startsWith: 'mig_stu_' } } },
        { id: { not: { startsWith: 'jrp_stu_' } } },
        { id: { not: { startsWith: 'art_stu_' } } },
        { id: { not: { startsWith: 'skills_stu_' } } },
      ],
      ...(tab && tab !== 'All Students' ? { admissionStatus: tab } : {}),
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: 'insensitive' } },
              { lastName: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { studentCode: { contains: q, mode: 'insensitive' } },
              { passportNumber: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      branch: true,
      counsellor: { select: { id: true, name: true } },
      _count: { select: { applications: true, documents: true, migrationCases: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(students);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  if (!body.firstName?.trim() || !body.lastName?.trim()) {
    return NextResponse.json({ error: 'First Name and Last Name are required' }, { status: 400 });
  }

  const branchId =
    body.branchId ||
    user.branchId ||
    (await prisma.branch.findFirst({ where: { code: 'MELBOURNE' } }))?.id;
  if (!branchId) return NextResponse.json({ error: 'Branch required' }, { status: 400 });

  if (!body.forceCreate) {
    const matches = await findDuplicates({
      phone: body.phone,
      email: body.email,
      passportNumber: body.passportNumber,
    });
    if (matches.length > 0) {
      return NextResponse.json(
        { duplicate: true, message: 'Duplicate student/lead found in CRM.', matches },
        { status: 409 }
      );
    }
  }

  const uniqueSuffix = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const studentCode = `NXG-2026-${uniqueSuffix}`;

  // Derive Admission Tab status cleanly from Offer/COE statuses
  let admissionStatus = body.admissionStatus || 'Conditional Offer';
  const coeStat = String(body.coeStatus || 'Pending');
  const offStat = String(body.offerStatus || '');
  if (coeStat === 'Enrolled') admissionStatus = 'Enrolled';
  else if (coeStat === 'Cancelled') admissionStatus = 'Cancelled';
  else if (coeStat === 'Deferred') admissionStatus = 'Deferred';
  else if (coeStat === 'Received') admissionStatus = 'COE';
  else if (offStat === 'VOE') admissionStatus = 'VOE';
  else if (offStat === 'Conditional Offer') admissionStatus = 'Conditional Offer';

  const student = await prisma.student.create({
    data: {
      studentCode,
      firstName: toTitleCase(body.firstName),
      lastName: toTitleCase(body.lastName),
      dob: body.dob || null,
      gender: body.gender || null,
      maritalStatus: body.maritalStatus || null,
      nationality: body.nationality ? toTitleCase(body.nationality) : null,
      passportNumber: body.passportNumber ? String(body.passportNumber).trim().toUpperCase() : null,
      email: toLowerEmail(body.email),
      phone: String(body.phone || ''),
      whatsapp: body.whatsapp ? String(body.whatsapp).trim() : null,
      abnNumber: body.abnNumber ? String(body.abnNumber).trim() : null,
      usiNumber: body.usiNumber ? String(body.usiNumber).trim().toUpperCase() : null,
      emergencyContactName: body.emergencyContactName ? toTitleCase(body.emergencyContactName) : null,
      emergencyContactPhone: body.emergencyContactPhone ? String(body.emergencyContactPhone).trim() : null,
      emergencyContactRelation: body.emergencyContactRelation ? toTitleCase(body.emergencyContactRelation) : null,
      streetAddress: body.streetAddress ? toTitleCase(body.streetAddress) : null,
      city: body.city ? toTitleCase(body.city) : null,
      state: body.state ? toTitleCase(body.state) : null,
      postcode: body.postcode ? String(body.postcode).trim().toUpperCase() : null,
      broughtInBy: body.broughtInBy || null,
      highestQualification: body.highestQualification || (Array.isArray(body.educationHistory) && body.educationHistory[0]?.qualification) || null,
      previousInstitution: body.previousInstitution ? toTitleCase(body.previousInstitution) : (Array.isArray(body.educationHistory) && body.educationHistory[0]?.institution ? toTitleCase(body.educationHistory[0].institution) : null),
      graduationYear: body.graduationYear || (Array.isArray(body.educationHistory) && body.educationHistory[0]?.graduationYear) || null,
      educationHistory: Array.isArray(body.educationHistory) ? JSON.stringify(body.educationHistory) : (typeof body.educationHistory === 'string' ? body.educationHistory : null),
      gpaPercentage: body.gpaPercentage || null,
      englishTestType: body.englishTestType || null,
      overallScore: body.overallScore || null,
      listeningScore: body.listeningScore || null,
      readingScore: body.readingScore || null,
      writingScore: body.writingScore || null,
      speakingScore: body.speakingScore || null,
      englishTestDate: body.englishTestDate || null,
      collegeProvider: body.collegeProvider ? toTitleCase(body.collegeProvider) : null,
      courseName: body.courseName ? toTitleCase(body.courseName) : null,
      campusLocation: body.campusLocation ? toTitleCase(body.campusLocation) : null,
      intakeLabel: body.intakeLabel ? toTitleCase(body.intakeLabel) : null,
      courseStartDate: body.courseStartDate || null,
      courseEndDate: body.courseEndDate || null,
      tuitionFee: body.tuitionFee ? Number(body.tuitionFee) : null,
      initialDeposit: body.initialDeposit ? Number(body.initialDeposit) : null,
      scholarship: body.scholarship ? Number(body.scholarship) : null,
      offerStatus: offStat || null,
      offerDate: body.offerDate || null,
      coeNumber: body.coeNumber ? String(body.coeNumber).trim().toUpperCase() : null,
      coeStatus: coeStat.toUpperCase(),
      coeDate: body.coeDate || null,
      paymentStatus: String(body.paymentStatus || 'PENDING').toUpperCase(),
      paymentMethod: body.paymentMethod || null,
      paymentDate: body.paymentDate || null,
      invoiceNumber: body.invoiceNumber ? String(body.invoiceNumber).trim().toUpperCase() : null,
      voeStatus: body.voeStatus || null,
      driveLink: body.driveLink ? String(body.driveLink).trim() : null,
      applicationSentTo: body.applicationSentTo ? toTitleCase(body.applicationSentTo) : null,
      applicationReceivedFrom: body.applicationReceivedFrom ? toTitleCase(body.applicationReceivedFrom) : null,
      processedBy: body.processedBy ? toTitleCase(body.processedBy) : user.name,
      admissionNotes: body.admissionNotes ? toTitleCase(body.admissionNotes) : null,
      admissionStatus,
      currentVisa: body.currentVisa ? String(body.currentVisa).trim().toUpperCase() : '500',
      visaGrantDate: body.visaGrantDate || null,
      visaExpiry: body.visaExpiry || null,
      onshoreStatus: String(body.onshoreStatus || 'ONSHORE').toUpperCase(),
      branchId,
      counsellorId: user.id,
    },
  });

  // Auto-Workflow: Generate Client Document Portal link & auto-create follow-up tasks if Payment/CoE pending
  await saveScannedDocsToStudent(student.id, body.scannedDocs, user.name || 'AI_SCANNER');
  await prisma.uploadToken.create({
    data: {
      token: crypto.randomBytes(16).toString('hex'),
      studentId: student.id,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });
  await runAutoFollowUpEngine(branchId);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'Student',
      entityId: student.id,
      details: `CREATED ADMISSION ${student.studentCode} (${student.firstName} ${student.lastName})`,
    },
  });

  return NextResponse.json(student, { status: 201 });
}
