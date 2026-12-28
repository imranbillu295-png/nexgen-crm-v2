import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { toTitleCase, toLowerEmail } from '@/lib/format';
import { saveScannedDocsToStudent } from '@/lib/storage';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const items = await prisma.jrpCase.findMany({
    include: { student: true },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  if (!body.firstName?.trim()) {
    return NextResponse.json({ error: 'First Name is required' }, { status: 400 });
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
      currentVisa: body.currentVisa || '485',
      branchId,
      counsellorId: user.id,
    },
  });

  const jCount = await prisma.jrpCase.count();
  const traRef = body.traRef?.trim()
    ? String(body.traRef).toUpperCase()
    : `TRA-JRP-${883000 + jCount + 1}`;

  const created = await prisma.jrpCase.create({
    data: {
      studentId: student.id,
      traRef,
      firstName: toTitleCase(body.firstName),
      lastName: body.lastName ? toTitleCase(body.lastName) : null,
      phone: body.phone || null,
      email: toLowerEmail(body.email),
      dob: body.dob || null,
      passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null,
      nationality: body.nationality ? toTitleCase(body.nationality) : null,
      assignedStaff: body.assignedStaff || user.name,
      candidateStatus: body.candidateStatus || 'Active',
      branchName: body.branchName || 'Melbourne',
      nextFollowUpDate: body.nextFollowUpDate || null,
      highestQualification: body.highestQualification || null,
      institution: body.institution ? toTitleCase(body.institution) : null,
      yearCompleted: body.yearCompleted || null,
      englishTestType: body.englishTestType || null,
      englishScore: body.englishScore || null,
      englishTestDate: body.englishTestDate || null,
      traUsername: body.traUsername || null,
      traPassword: body.traPassword || null,
      streetAddress: body.streetAddress ? toTitleCase(body.streetAddress) : null,
      suburb: body.suburb ? toTitleCase(body.suburb) : null,
      state: body.state || null,
      postcode: body.postcode || null,
      country: body.country || 'Australia',
      currentVisa: body.currentVisa || '485',
      visaExpiry: body.visaExpiry || null,
      occupation: body.occupation || 'Chef (351311)',
      employer: body.employer ? toTitleCase(body.employer) : null,
      employerAbn: body.employerAbn || null,
      employerAddress: body.employerAddress ? toTitleCase(body.employerAddress) : null,
      jobStartDate: body.jobStartDate || null,
      hoursPerWeek: body.hoursPerWeek || null,
      supervisorInfo: body.supervisorInfo ? toTitleCase(body.supervisorInfo) : null,
      psaDate: body.psaDate || null,
      psaStatus: body.psaStatus || 'Pending',
      evrDate: body.evrDate || null,
      jreStatus: body.jreStatus || 'Not Submitted',
      jrwaDate: body.jrwaDate || null,
      jrwaStatus: body.jrwaStatus || 'Not Submitted',
      fsaDate: body.fsaDate || null,
      jrfaStatus: body.jrfaStatus || 'Not Submitted',
      jrwaAssessmentDate: body.jrwaAssessmentDate || null,
      assessorName: body.assessorName ? toTitleCase(body.assessorName) : null,
      workplaceVisitNotes: body.workplaceVisitNotes || null,
      totalCharges: Number(body.totalCharges ?? 1500),
      amountPaid: Number(body.amountPaid ?? 0),
      paymentStatus: body.paymentStatus || 'Unpaid',
      paymentDueDate: body.paymentDueDate || null,
      notes: body.notes || null,
    },
    include: { student: true },
  });

  await saveScannedDocsToStudent(student.id, body.scannedDocs, user.name || 'AI_SCANNER');
  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();

  const updated = await prisma.jrpCase.update({
    where: { id: body.id },
    data: {
      ...(body.firstName !== undefined ? { firstName: toTitleCase(body.firstName) } : {}),
      ...(body.lastName !== undefined ? { lastName: body.lastName ? toTitleCase(body.lastName) : null } : {}),
      ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
      ...(body.email !== undefined ? { email: toLowerEmail(body.email) } : {}),
      ...(body.dob !== undefined ? { dob: body.dob || null } : {}),
      ...(body.passportNumber !== undefined ? { passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null } : {}),
      ...(body.nationality !== undefined ? { nationality: body.nationality ? toTitleCase(body.nationality) : null } : {}),
      ...(body.assignedStaff !== undefined ? { assignedStaff: body.assignedStaff || null } : {}),
      ...(body.candidateStatus !== undefined ? { candidateStatus: body.candidateStatus } : {}),
      ...(body.branchName !== undefined ? { branchName: body.branchName } : {}),
      ...(body.nextFollowUpDate !== undefined ? { nextFollowUpDate: body.nextFollowUpDate || null } : {}),
      ...(body.highestQualification !== undefined ? { highestQualification: body.highestQualification || null } : {}),
      ...(body.englishTestType !== undefined ? { englishTestType: body.englishTestType || null } : {}),
      ...(body.state !== undefined ? { state: body.state || null } : {}),
      ...(body.traUsername !== undefined ? { traUsername: body.traUsername || null } : {}),
      ...(body.traPassword !== undefined ? { traPassword: body.traPassword || null } : {}),
      ...(body.currentVisa !== undefined ? { currentVisa: body.currentVisa } : {}),
      ...(body.visaExpiry !== undefined ? { visaExpiry: body.visaExpiry || null } : {}),
      ...(body.occupation !== undefined ? { occupation: body.occupation } : {}),
      ...(body.employer !== undefined ? { employer: body.employer ? toTitleCase(body.employer) : null } : {}),
      ...(body.employerAbn !== undefined ? { employerAbn: body.employerAbn || null } : {}),
      ...(body.employerAddress !== undefined ? { employerAddress: body.employerAddress ? toTitleCase(body.employerAddress) : null } : {}),
      ...(body.jobStartDate !== undefined ? { jobStartDate: body.jobStartDate || null } : {}),
      ...(body.hoursPerWeek !== undefined ? { hoursPerWeek: body.hoursPerWeek || null } : {}),
      ...(body.supervisorInfo !== undefined ? { supervisorInfo: body.supervisorInfo ? toTitleCase(body.supervisorInfo) : null } : {}),
      ...(body.currentStep !== undefined ? { currentStep: String(body.currentStep).toUpperCase() } : {}),
      ...(body.psaDate !== undefined ? { psaDate: body.psaDate || null } : {}),
      ...(body.psaStatus !== undefined ? { psaStatus: body.psaStatus } : {}),
      ...(body.evrDate !== undefined ? { evrDate: body.evrDate || null } : {}),
      ...(body.jreStatus !== undefined ? { jreStatus: body.jreStatus } : {}),
      ...(body.jrwaDate !== undefined ? { jrwaDate: body.jrwaDate || null } : {}),
      ...(body.jrwaStatus !== undefined ? { jrwaStatus: body.jrwaStatus } : {}),
      ...(body.fsaDate !== undefined ? { fsaDate: body.fsaDate || null } : {}),
      ...(body.jrfaStatus !== undefined ? { jrfaStatus: body.jrfaStatus } : {}),
      ...(body.jrwaAssessmentDate !== undefined ? { jrwaAssessmentDate: body.jrwaAssessmentDate || null } : {}),
      ...(body.assessorName !== undefined ? { assessorName: body.assessorName ? toTitleCase(body.assessorName) : null } : {}),
      ...(body.workplaceVisitNotes !== undefined ? { workplaceVisitNotes: body.workplaceVisitNotes || null } : {}),
      ...(body.totalCharges !== undefined ? { totalCharges: Number(body.totalCharges) } : {}),
      ...(body.amountPaid !== undefined ? { amountPaid: Number(body.amountPaid) } : {}),
      ...(body.paymentStatus !== undefined ? { paymentStatus: body.paymentStatus } : {}),
      ...(body.paymentDueDate !== undefined ? { paymentDueDate: body.paymentDueDate || null } : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
    },
    include: { student: true },
  });
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'JRP id required' }, { status: 400 });
  await prisma.jrpCase.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
