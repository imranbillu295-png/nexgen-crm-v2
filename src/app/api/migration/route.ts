import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { saveScannedDocsToStudent } from '@/lib/storage';
import { getBranchFilter } from '@/lib/rbac';
import { toTitleCase, toLowerEmail } from '@/lib/format';
import { runAutoFollowUpEngine } from '@/lib/followUpEngine';
import { findDuplicates } from '@/lib/duplicateCheck';
import { sendVisaGrantOnboarding } from '@/lib/onboardingAutomation';
import crypto from 'crypto';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const cases = await prisma.migrationCase.findMany({
    where: getBranchFilter(user),
    include: {
      student: true,
      branch: true,
      officer: { select: { name: true } },
      notes: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json(cases);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  if (!body.firstName?.trim() || !body.lastName?.trim() || !body.email?.trim() || !body.visaSubclass) {
    return NextResponse.json(
      { error: 'First Name, Last Name, Email, and Visa Subclass Type are required' },
      { status: 400 }
    );
  }

  const branchId =
    body.branchId ||
    user.branchId ||
    (await prisma.branch.findFirst({ where: { code: 'MELBOURNE' } }))?.id;
  if (!branchId) return NextResponse.json({ error: 'Branch required' }, { status: 400 });

  if (!body.forceCreate) {
    const matches = await findDuplicates({
      phone: body.mobile,
      email: body.email,
      passportNumber: body.passportNumber,
    });
    if (matches.length > 0) {
      return NextResponse.json(
        { duplicate: true, message: 'Duplicate client found in CRM.', matches },
        { status: 409 }
      );
    }
  }

  const uniqueSuffix = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const studentCode = `NXG-2026-${uniqueSuffix}`;

  const fullCharges = body.fullCharges !== '' && body.fullCharges !== undefined && body.fullCharges !== null ? Number(body.fullCharges) : 0;
  const depositPaid = body.depositPaid !== '' && body.depositPaid !== undefined && body.depositPaid !== null ? Number(body.depositPaid) : 0;
  const paymentStatus =
    fullCharges > 0 && depositPaid >= fullCharges ? 'PAID' : depositPaid > 0 ? 'PARTIAL' : 'PENDING';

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
      passportExpiry: body.passportExpiryDate || null,
      email: toLowerEmail(body.email),
      phone: String(body.mobile || ''),
      currentVisa: String(body.visaSubclass).split(' - ')[0],
      visaExpiry: body.visaExpiryDate || null,
      onshoreStatus: 'ONSHORE',
      paymentStatus,
      coeStatus: 'NA',
      branchId,
      counsellorId: user.id,
    },
  });

  const migSuffix = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const caseNumber = `MIG-2026-${migSuffix}`;

  const created = await prisma.migrationCase.create({
    data: {
      caseNumber,
      studentId: student.id,
      visaSubclass: String(body.visaSubclass),
      visaCategory: body.visaCategory || null,
      visaStatus: body.visaStatus || 'Working',
      visaExpiryDate: body.visaExpiryDate || null,
      visaExpiryText: body.visaExpiryText || null,
      visaGrantDate: body.visaGrantDate || null,
      visaRefusalDate: body.visaRefusalDate || null,
      visaLodgementDate: body.visaLodgementDate || null,
      decisionDate: body.decisionDate || null,
      trnNumber: body.trnNumber ? String(body.trnNumber).toUpperCase() : null,
      immiUsername: body.immiUsername || null,
      immiPassword: body.immiPassword || null,
      traPortalId: body.traPortalId || null,
      traPassword: body.traPassword || null,
      caseOfficerName: body.caseOfficerName || user.name,
      processedBy: body.processedBy || null,
      acknowledgement: body.acknowledgement || null,
      abnNumber: body.abnNumber || null,
      highestQualification: body.highestQualification || (Array.isArray(body.educationHistory) && body.educationHistory[0]?.qualification) || null,
      institution: body.institution || (Array.isArray(body.educationHistory) && body.educationHistory[0]?.institution) || null,
      graduationYear: body.graduationYear || (Array.isArray(body.educationHistory) && body.educationHistory[0]?.graduationYear) || null,
      educationHistory: body.educationHistory ? JSON.stringify(body.educationHistory) : null,
      healthInsuranceApplicantName: body.healthInsuranceApplicantName || null,
      healthInsuranceType: body.healthInsuranceType || null,
      healthInsurerName: body.healthInsurerName || null,
      travelHistory: body.travelHistory ? JSON.stringify(body.travelHistory) : null,
      invoiceSent: Boolean(body.invoiceSent),
      invoiceDate: body.invoiceDate || null,
      invoiceNumber: body.invoiceNumber || null,
      firstName: String(body.firstName).trim().toUpperCase(),
      middleName: body.middleName ? String(body.middleName).trim().toUpperCase() : null,
      lastName: String(body.lastName).trim().toUpperCase(),
      dob: body.dob || null,
      gender: body.gender || null,
      maritalStatus: body.maritalStatus || null,
      nationality: body.nationality || null,
      email: String(body.email).trim().toLowerCase(),
      mobile: body.mobile || null,
      alternatePhone: body.alternatePhone || null,
      passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null,
      passportCountry: body.passportCountry || null,
      passportExpiryDate: body.passportExpiryDate || null,
      idType: body.idType || null,
      idNumber: body.idNumber ? String(body.idNumber).toUpperCase() : null,
      addressHistory: body.addressHistory ? JSON.stringify(body.addressHistory) : null,
      employmentHistory: body.employmentHistory ? JSON.stringify(body.employmentHistory) : null,
      spouseDetails: body.spouseDetails ? JSON.stringify(body.spouseDetails) : null,
      dependents: body.dependents ? JSON.stringify(body.dependents) : null,
      fullCharges,
      depositPaid,
      paymentMode: body.paymentMode || null,
      paymentDate: body.paymentDate || null,
      paymentNotes: body.paymentNotes ? String(body.paymentNotes).toUpperCase() : null,
      documentChecklist: body.documentChecklist ? JSON.stringify(body.documentChecklist) : null,
      caseNotes: body.caseNotes ? String(body.caseNotes).toUpperCase() : null,
      onshoreStatus: 'ONSHORE',
      stage: 'INTAKE',
      paymentStatus,
      branchId,
      officerId: user.id,
    },
    include: { student: true, notes: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'MigrationCase',
      entityId: created.id,
      details: `CREATED MIGRATION APPLICATION ${caseNumber} FOR ${student.firstName} ${student.lastName} (${created.visaSubclass})`,
    },
  });

  // Auto-Workflow: Generate upload token, log communication, and run followUpEngine
  await prisma.uploadToken.create({
    data: {
      token: crypto.randomBytes(16).toString('hex'),
      studentId: student.id,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });
  await prisma.communicationLog.create({
    data: {
      studentId: student.id,
      channel: 'EMAIL',
      direction: 'OUTBOUND',
      subject: `Migration Case ${caseNumber} Created`,
      summary: `Welcome & Document Upload Portal link generated for ${created.visaSubclass}.`,
      userId: user.id,
    },
  });
  await saveScannedDocsToStudent(student.id, body.scannedDocs, user.name || 'AI_SCANNER');
  await runAutoFollowUpEngine(branchId);

  return NextResponse.json(created, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Migration id required' }, { status: 400 });
  await prisma.migrationCase.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  if (body.note) {
    await prisma.migrationNote.create({
      data: {
        migrationCaseId: body.id,
        author: user.name,
        content: String(body.note).toUpperCase(),
      },
    });
  }
  const fullCharges = body.fullCharges !== undefined && body.fullCharges !== '' ? Number(body.fullCharges) : undefined;
  const depositPaid = body.depositPaid !== undefined && body.depositPaid !== '' ? Number(body.depositPaid) : undefined;
  let paymentStatus = body.paymentStatus ? String(body.paymentStatus).toUpperCase() : undefined;
  if (fullCharges !== undefined && depositPaid !== undefined) {
    paymentStatus = fullCharges > 0 && depositPaid >= fullCharges ? 'PAID' : depositPaid > 0 ? 'PARTIAL' : 'PENDING';
  }

  const updated = await prisma.migrationCase.update({
    where: { id: body.id },
    data: {
      ...(body.stage ? { stage: String(body.stage).toUpperCase() } : {}),
      ...(paymentStatus ? { paymentStatus } : {}),
      ...(body.visaSubclass ? { visaSubclass: String(body.visaSubclass) } : {}),
      ...(body.visaCategory !== undefined ? { visaCategory: body.visaCategory || null } : {}),
      ...(body.visaStatus ? { visaStatus: body.visaStatus } : {}),
      ...(body.visaExpiryDate !== undefined ? { visaExpiryDate: body.visaExpiryDate || null } : {}),
      ...(body.visaExpiryText !== undefined ? { visaExpiryText: body.visaExpiryText || null } : {}),
      ...(body.visaGrantDate !== undefined ? { visaGrantDate: body.visaGrantDate || null } : {}),
      ...(body.visaRefusalDate !== undefined ? { visaRefusalDate: body.visaRefusalDate || null } : {}),
      ...(body.visaLodgementDate !== undefined ? { visaLodgementDate: body.visaLodgementDate || null } : {}),
      ...(body.decisionDate !== undefined ? { decisionDate: body.decisionDate || null } : {}),
      ...(body.trnNumber !== undefined ? { trnNumber: body.trnNumber ? String(body.trnNumber).toUpperCase() : null } : {}),
      ...(body.immiUsername !== undefined ? { immiUsername: body.immiUsername || null } : {}),
      ...(body.immiPassword !== undefined ? { immiPassword: body.immiPassword || null } : {}),
      ...(body.traPortalId !== undefined ? { traPortalId: body.traPortalId || null } : {}),
      ...(body.traPassword !== undefined ? { traPassword: body.traPassword || null } : {}),
      ...(body.caseOfficerName !== undefined ? { caseOfficerName: body.caseOfficerName || null } : {}),
      ...(body.processedBy !== undefined ? { processedBy: body.processedBy || null } : {}),
      ...(body.acknowledgement !== undefined ? { acknowledgement: body.acknowledgement || null } : {}),
      ...(body.abnNumber !== undefined ? { abnNumber: body.abnNumber || null } : {}),
      ...(body.educationHistory !== undefined ? { educationHistory: JSON.stringify(body.educationHistory) } : {}),
      ...(body.healthInsuranceApplicantName !== undefined ? { healthInsuranceApplicantName: body.healthInsuranceApplicantName || null } : {}),
      ...(body.healthInsuranceType !== undefined ? { healthInsuranceType: body.healthInsuranceType || null } : {}),
      ...(body.healthInsurerName !== undefined ? { healthInsurerName: body.healthInsurerName || null } : {}),
      ...(body.travelHistory !== undefined ? { travelHistory: JSON.stringify(body.travelHistory) } : {}),
      ...(body.invoiceSent !== undefined ? { invoiceSent: Boolean(body.invoiceSent) } : {}),
      ...(body.invoiceDate !== undefined ? { invoiceDate: body.invoiceDate || null } : {}),
      ...(body.invoiceNumber !== undefined ? { invoiceNumber: body.invoiceNumber || null } : {}),
      ...(body.firstName !== undefined ? { firstName: toTitleCase(body.firstName) } : {}),
      ...(body.middleName !== undefined ? { middleName: body.middleName ? toTitleCase(body.middleName) : null } : {}),
      ...(body.lastName !== undefined ? { lastName: toTitleCase(body.lastName) } : {}),
      ...(body.dob !== undefined ? { dob: body.dob || null } : {}),
      ...(body.gender !== undefined ? { gender: body.gender || null } : {}),
      ...(body.maritalStatus !== undefined ? { maritalStatus: body.maritalStatus || null } : {}),
      ...(body.nationality !== undefined ? { nationality: body.nationality ? toTitleCase(body.nationality) : null } : {}),
      ...(body.email !== undefined ? { email: toLowerEmail(body.email) } : {}),
      ...(body.mobile !== undefined ? { mobile: body.mobile || null } : {}),
      ...(body.alternatePhone !== undefined ? { alternatePhone: body.alternatePhone || null } : {}),
      ...(body.passportNumber !== undefined ? { passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null } : {}),
      ...(body.passportCountry !== undefined ? { passportCountry: body.passportCountry || null } : {}),
      ...(body.passportExpiryDate !== undefined ? { passportExpiryDate: body.passportExpiryDate || null } : {}),
      ...(body.idType !== undefined ? { idType: body.idType || null } : {}),
      ...(body.idNumber !== undefined ? { idNumber: body.idNumber ? String(body.idNumber).toUpperCase() : null } : {}),
      ...(fullCharges !== undefined ? { fullCharges } : {}),
      ...(depositPaid !== undefined ? { depositPaid } : {}),
      ...(body.paymentMode !== undefined ? { paymentMode: body.paymentMode || null } : {}),
      ...(body.paymentDate !== undefined ? { paymentDate: body.paymentDate || null } : {}),
      ...(body.paymentNotes !== undefined ? { paymentNotes: body.paymentNotes || null } : {}),
      ...(body.caseNotes !== undefined ? { caseNotes: body.caseNotes ? String(body.caseNotes) : null } : {}),
      ...(body.addressHistory !== undefined ? { addressHistory: JSON.stringify(body.addressHistory) } : {}),
      ...(body.employmentHistory !== undefined ? { employmentHistory: JSON.stringify(body.employmentHistory) } : {}),
      ...(body.spouseDetails !== undefined ? { spouseDetails: JSON.stringify(body.spouseDetails) } : {}),
      ...(body.dependents !== undefined ? { dependents: JSON.stringify(body.dependents) } : {}),
      ...(body.documentChecklist !== undefined ? { documentChecklist: JSON.stringify(body.documentChecklist) } : {}),
    },
    include: { student: true, notes: { orderBy: { createdAt: 'desc' } } },
  });

  if (
    updated.stage === 'GRANTED' ||
    updated.visaStatus?.toLowerCase() === 'grant' ||
    updated.visaStatus?.toLowerCase() === 'granted'
  ) {
    await sendVisaGrantOnboarding({
      migrationCaseId: updated.id,
      studentId: updated.studentId,
      firstName: updated.firstName || updated.student.firstName,
      lastName: updated.lastName || updated.student.lastName,
      phone: updated.mobile || updated.student.phone,
      email: updated.email || updated.student.email,
      visaSubclass: updated.visaSubclass,
    });
  }

  return NextResponse.json(updated);
}
