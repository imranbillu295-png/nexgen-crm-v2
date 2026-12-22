import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdminRole } from '@/lib/rbac';

function normPhone(p?: string | null): string {
  const d = String(p || '').replace(/\D/g, '');
  return d.length >= 8 ? d.slice(-8) : '';
}

export async function GET() {
  const user = await getCurrentUser();
  if (!isAdminRole(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [students, enquiries] = await Promise.all([
    prisma.student.findMany({
      where: {
        AND: [
          { id: { not: { startsWith: 'mig_stu_' } } },
          { id: { not: { startsWith: 'jrp_stu_' } } },
          { id: { not: { startsWith: 'art_stu_' } } },
          { id: { not: { startsWith: 'skills_stu_' } } },
        ],
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.enquiry.findMany({ orderBy: { createdAt: 'asc' } }),
  ]);

  const studentGroups = new Map<string, typeof students>();
  for (const s of students) {
    const ph = normPhone(s.phone);
    const em = s.email ? s.email.trim().toLowerCase() : '';
    const key = ph ? `ph:${ph}` : em ? `em:${em}` : '';
    if (!key) continue;
    if (String(s.admissionNotes || '').includes('[KEEP_SEPARATE]')) continue;
    const arr = studentGroups.get(key) || [];
    arr.push(s);
    studentGroups.set(key, arr);
  }

  const enquiryGroups = new Map<string, typeof enquiries>();
  for (const e of enquiries) {
    const ph = normPhone(e.phone);
    const em = e.email ? e.email.trim().toLowerCase() : '';
    const key = ph ? `ph:${ph}` : em ? `em:${em}` : '';
    if (!key) continue;
    if (String(e.notes || '').includes('[KEEP_SEPARATE]')) continue;
    const arr = enquiryGroups.get(key) || [];
    arr.push(e);
    enquiryGroups.set(key, arr);
  }

  return NextResponse.json({
    studentDuplicates: Array.from(studentGroups.values()).filter((g) => g.length > 1),
    enquiryDuplicates: Array.from(enquiryGroups.values()).filter((g) => g.length > 1),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!isAdminRole(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const action = String(body.action || '').toUpperCase();
  const type = String(body.type || 'STUDENT').toUpperCase();

  if (action === 'KEEP_SEPARATE') {
    const id = String(body.id || '');
    if (type === 'STUDENT') {
      const s = await prisma.student.findUnique({ where: { id } });
      if (s) {
        await prisma.student.update({
          where: { id },
          data: { admissionNotes: [s.admissionNotes, '[KEEP_SEPARATE] Family member sharing contact'].filter(Boolean).join('\n') },
        });
      }
    } else {
      const e = await prisma.enquiry.findUnique({ where: { id } });
      if (e) {
        await prisma.enquiry.update({
          where: { id },
          data: { notes: [e.notes, '[KEEP_SEPARATE] Family member sharing contact'].filter(Boolean).join('\n') },
        });
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (action === 'MERGE') {
    const primaryId = String(body.primaryId || '');
    const duplicateId = String(body.duplicateId || '');
    if (!primaryId || !duplicateId || primaryId === duplicateId) {
      return NextResponse.json({ error: 'Valid primaryId and duplicateId required' }, { status: 400 });
    }

    if (type === 'STUDENT') {
      const [primary, dup] = await Promise.all([
        prisma.student.findUnique({ where: { id: primaryId } }),
        prisma.student.findUnique({ where: { id: duplicateId } }),
      ]);
      if (!primary || !dup) return NextResponse.json({ error: 'Student not found' }, { status: 404 });

      await Promise.all([
        prisma.application.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.document.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.uploadToken.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.migrationCase.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.visaRecord.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.artCase.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.jrpCase.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.skillsAssessment.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.task.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.invoice.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.communicationLog.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
        prisma.counsellingNote.updateMany({ where: { studentId: duplicateId }, data: { studentId: primaryId } }),
      ]);

      await prisma.student.update({
        where: { id: primaryId },
        data: {
          email: primary.email || dup.email,
          dob: primary.dob || dup.dob,
          nationality: primary.nationality || dup.nationality,
          passportNumber: primary.passportNumber || dup.passportNumber,
          visaExpiry: primary.visaExpiry || dup.visaExpiry,
          courseName: primary.courseName || dup.courseName,
          collegeProvider: primary.collegeProvider || dup.collegeProvider,
          admissionNotes: [primary.admissionNotes, dup.admissionNotes].filter(Boolean).join('\n---\n') || null,
        },
      });

      await prisma.student.delete({ where: { id: duplicateId } });
      await prisma.auditLog.create({
        data: {
          userId: user!.id,
          userName: user!.name,
          action: 'UPDATE',
          entity: 'Student',
          entityId: primaryId,
          details: `Merged duplicate student ${dup.firstName} ${dup.lastName} (${dup.studentCode}) into ${primary.studentCode}`,
        },
      });
      return NextResponse.json({ ok: true });
    }

    const [primary, dup] = await Promise.all([
      prisma.enquiry.findUnique({ where: { id: primaryId } }),
      prisma.enquiry.findUnique({ where: { id: duplicateId } }),
    ]);
    if (!primary || !dup) return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });

    await prisma.enquiry.update({
      where: { id: primaryId },
      data: {
        email: primary.email || dup.email,
        notes: [primary.notes, `Merged (${dup.source}): ${dup.notes || ''}`].filter(Boolean).join('\n'),
      },
    });
    await prisma.enquiry.delete({ where: { id: duplicateId } });
    await prisma.auditLog.create({
      data: {
        userId: user!.id,
        userName: user!.name,
        action: 'UPDATE',
        entity: 'Enquiry',
        entityId: primaryId,
        details: `Merged duplicate enquiry ${dup.firstName} ${dup.lastName} (${dup.phone})`,
      },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
