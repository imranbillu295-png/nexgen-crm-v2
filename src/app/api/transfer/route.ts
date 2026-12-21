import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const direction = String(body.direction || '').toUpperCase();

  if (direction === 'TO_MIGRATION') {
    const studentId = String(body.studentId || '');
    if (!studentId) return NextResponse.json({ error: 'studentId required' }, { status: 400 });

    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 });

    const migSuffix = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
    const caseNumber = `MIG-2026-${migSuffix}`;
    const migCase = await prisma.migrationCase.create({
      data: {
        caseNumber,
        studentId: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
        dob: student.dob,
        gender: student.gender,
        maritalStatus: student.maritalStatus,
        nationality: student.nationality,
        email: student.email,
        mobile: student.phone,
        passportNumber: student.passportNumber,
        passportExpiryDate: student.passportExpiry,
        abnNumber: student.abnNumber,
        visaSubclass: student.currentVisa || '485',
        visaExpiryDate: student.visaExpiry,
        onshoreStatus: student.onshoreStatus || 'ONSHORE',
        stage: 'INTAKE',
        paymentStatus: 'PENDING',
        fullCharges: 0,
        depositPaid: 0,
        caseNotes: student.admissionNotes,
        branchId: student.branchId,
        officerId: user.id,
        caseOfficerName: user.name,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        action: 'CONVERT',
        entity: 'MigrationCase',
        entityId: migCase.id,
        details: `1-Click sent Admission student ${student.firstName} ${student.lastName} to Migration (${caseNumber})`,
      },
    });

    return NextResponse.json({ ok: true, migrationCase: migCase });
  }

  if (direction === 'TO_ADMISSION') {
    const migrationCaseId = String(body.migrationCaseId || '');
    if (!migrationCaseId) return NextResponse.json({ error: 'migrationCaseId required' }, { status: 400 });

    const mig = await prisma.migrationCase.findUnique({
      where: { id: migrationCaseId },
      include: { student: true },
    });
    if (!mig) return NextResponse.json({ error: 'Migration case not found' }, { status: 404 });

    let admissionStudent = mig.student;
    const isSynthetic =
      mig.studentId.startsWith('mig_stu_') ||
      mig.studentId.startsWith('art_stu_') ||
      mig.studentId.startsWith('jrp_stu_') ||
      mig.studentId.startsWith('skills_stu_');

    if (isSynthetic) {
      const stuSuffix = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
      const studentCode = `NXG-2026-${stuSuffix}`;
      admissionStudent = await prisma.student.create({
        data: {
          studentCode,
          firstName: mig.firstName || mig.student.firstName,
          lastName: mig.lastName || mig.student.lastName,
          email: mig.email || mig.student.email,
          phone: mig.mobile || mig.student.phone || '',
          dob: mig.dob || mig.student.dob,
          gender: mig.gender || mig.student.gender,
          maritalStatus: mig.maritalStatus || mig.student.maritalStatus,
          nationality: mig.nationality || mig.student.nationality,
          passportNumber: mig.passportNumber || mig.student.passportNumber,
          passportExpiry: mig.passportExpiryDate || mig.student.passportExpiry,
          abnNumber: mig.abnNumber || mig.student.abnNumber,
          currentVisa: mig.visaSubclass || '500',
          visaExpiry: mig.visaExpiryDate || mig.student.visaExpiry,
          onshoreStatus: mig.onshoreStatus || 'ONSHORE',
          paymentStatus: 'PENDING',
          coeStatus: 'PENDING',
          admissionStatus: 'Conditional Offer',
          admissionNotes: mig.caseNotes || mig.student.admissionNotes,
          branchId: mig.branchId,
          counsellorId: mig.officerId || user.id,
        },
      });
    } else {
      await prisma.student.update({
        where: { id: mig.studentId },
        data: {
          admissionStatus: mig.student.admissionStatus === 'ALL' ? 'Conditional Offer' : mig.student.admissionStatus,
          coeStatus: mig.student.coeStatus === 'NA' ? 'PENDING' : mig.student.coeStatus,
        },
      });
    }

    // Remove accidental migration case (and synthetic student if applicable)
    await prisma.migrationCase.delete({ where: { id: mig.id } });
    if (isSynthetic) {
      await prisma.student.deleteMany({ where: { id: mig.studentId } });
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        action: 'CONVERT',
        entity: 'Student',
        entityId: admissionStudent.id,
        details: `Moved ${admissionStudent.firstName} ${admissionStudent.lastName} from Migration (${mig.caseNumber}) back to Admission`,
      },
    });

    return NextResponse.json({ ok: true, student: admissionStudent });
  }

  return NextResponse.json({ error: 'Invalid direction' }, { status: 400 });
}
