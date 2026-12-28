import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { saveScannedDocsToStudent } from '@/lib/storage';
import { toTitleCase, toLowerEmail } from '@/lib/format';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const items = await prisma.artCase.findMany({
    include: { student: true },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  if (!body.firstName?.trim() || !body.visaRefused) {
    return NextResponse.json({ error: 'First Name and Appealed Visa Subclass are required' }, { status: 400 });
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
      currentVisa: String(body.visaRefused),
      branchId,
      counsellorId: user.id,
    },
  });

  const aCount = await prisma.artCase.count();
  const tribunalRef = body.tribunalRef?.trim()
    ? String(body.tribunalRef).toUpperCase()
    : `ART-2026-${4500 + aCount + 1}`;

  const created = await prisma.artCase.create({
    data: {
      studentId: student.id,
      tribunalRef,
      firstName: toTitleCase(body.firstName),
      lastName: body.lastName ? toTitleCase(body.lastName) : null,
      phone: body.phone || null,
      email: toLowerEmail(body.email),
      dob: body.dob || null,
      passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null,
      nationality: body.nationality ? toTitleCase(body.nationality) : null,
      currentVisaStatus: body.currentVisaStatus || null,
      visaExpiryDate: body.visaExpiryDate || null,
      assignedStaff: body.assignedStaff || user.name,
      highestQualification: body.highestQualification || null,
      institution: body.institution ? toTitleCase(body.institution) : null,
      yearCompleted: body.yearCompleted || null,
      englishTestType: body.englishTestType || null,
      englishScore: body.englishScore || null,
      englishTestDate: body.englishTestDate || null,
      streetAddress: body.streetAddress ? toTitleCase(body.streetAddress) : null,
      suburb: body.suburb ? toTitleCase(body.suburb) : null,
      state: body.state || null,
      postcode: body.postcode || null,
      country: body.country || 'Australia',
      visaRefused: String(body.visaRefused),
      familyComposition: body.familyComposition || null,
      originalAppDate: body.originalAppDate || null,
      refusalDate: body.refusalDate || null,
      lodgementDate: body.lodgementDate || new Date().toISOString().slice(0, 10),
      hearingDate: body.hearingDate || null,
      submissionDeadline: body.submissionDeadline || null,
      hearingLocation: body.hearingLocation || 'Melbourne',
      stage: body.stage || 'Lodged',
      appealOutcome: body.appealOutcome || 'Pending',
      representative: body.representative ? toTitleCase(body.representative) : null,
      groundsOfAppeal: body.groundsOfAppeal || null,
      nextFollowUpDate: body.nextFollowUpDate || null,
      totalCharges: Number(body.totalCharges || 0),
      amountPaid: Number(body.amountPaid || 0),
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
  const updated = await prisma.artCase.update({
    where: { id: body.id },
    data: {
      ...(body.firstName !== undefined ? { firstName: toTitleCase(body.firstName) } : {}),
      ...(body.lastName !== undefined ? { lastName: body.lastName ? toTitleCase(body.lastName) : null } : {}),
      ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
      ...(body.email !== undefined ? { email: toLowerEmail(body.email) } : {}),
      ...(body.dob !== undefined ? { dob: body.dob || null } : {}),
      ...(body.passportNumber !== undefined ? { passportNumber: body.passportNumber ? String(body.passportNumber).toUpperCase() : null } : {}),
      ...(body.nationality !== undefined ? { nationality: body.nationality ? toTitleCase(body.nationality) : null } : {}),
      ...(body.currentVisaStatus !== undefined ? { currentVisaStatus: body.currentVisaStatus || null } : {}),
      ...(body.visaExpiryDate !== undefined ? { visaExpiryDate: body.visaExpiryDate || null } : {}),
      ...(body.assignedStaff !== undefined ? { assignedStaff: body.assignedStaff || null } : {}),
      ...(body.highestQualification !== undefined ? { highestQualification: body.highestQualification || null } : {}),
      ...(body.institution !== undefined ? { institution: body.institution ? toTitleCase(body.institution) : null } : {}),
      ...(body.yearCompleted !== undefined ? { yearCompleted: body.yearCompleted || null } : {}),
      ...(body.englishTestType !== undefined ? { englishTestType: body.englishTestType || null } : {}),
      ...(body.englishScore !== undefined ? { englishScore: body.englishScore || null } : {}),
      ...(body.englishTestDate !== undefined ? { englishTestDate: body.englishTestDate || null } : {}),
      ...(body.streetAddress !== undefined ? { streetAddress: body.streetAddress ? toTitleCase(body.streetAddress) : null } : {}),
      ...(body.suburb !== undefined ? { suburb: body.suburb ? toTitleCase(body.suburb) : null } : {}),
      ...(body.state !== undefined ? { state: body.state || null } : {}),
      ...(body.postcode !== undefined ? { postcode: body.postcode || null } : {}),
      ...(body.country !== undefined ? { country: body.country || 'Australia' } : {}),
      ...(body.visaRefused !== undefined ? { visaRefused: String(body.visaRefused) } : {}),
      ...(body.familyComposition !== undefined ? { familyComposition: body.familyComposition || null } : {}),
      ...(body.tribunalRef !== undefined ? { tribunalRef: String(body.tribunalRef).toUpperCase() } : {}),
      ...(body.originalAppDate !== undefined ? { originalAppDate: body.originalAppDate || null } : {}),
      ...(body.refusalDate !== undefined ? { refusalDate: body.refusalDate || null } : {}),
      ...(body.lodgementDate !== undefined ? { lodgementDate: body.lodgementDate } : {}),
      ...(body.hearingDate !== undefined ? { hearingDate: body.hearingDate || null } : {}),
      ...(body.submissionDeadline !== undefined ? { submissionDeadline: body.submissionDeadline || null } : {}),
      ...(body.hearingLocation !== undefined ? { hearingLocation: body.hearingLocation || null } : {}),
      ...(body.stage !== undefined ? { stage: body.stage } : {}),
      ...(body.appealOutcome !== undefined ? { appealOutcome: body.appealOutcome } : {}),
      ...(body.representative !== undefined ? { representative: body.representative ? toTitleCase(body.representative) : null } : {}),
      ...(body.groundsOfAppeal !== undefined ? { groundsOfAppeal: body.groundsOfAppeal || null } : {}),
      ...(body.nextFollowUpDate !== undefined ? { nextFollowUpDate: body.nextFollowUpDate || null } : {}),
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
  if (!id) return NextResponse.json({ error: 'ART id required' }, { status: 400 });
  await prisma.artCase.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
