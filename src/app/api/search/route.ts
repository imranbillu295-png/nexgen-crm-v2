import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';

function normalizeDigits(val: string | null | undefined): string {
  return (val || '').replace(/\D/g, '');
}

function matchesQuery(q: string, qDigits: string, fields: (string | null | undefined)[]): boolean {
  const normalized = q.trim().toLowerCase().replace(/\s+/g, ' ');
  const tokens = normalized.split(' ').filter(Boolean);
  const joinedFields = fields.filter(Boolean).join(' ').toLowerCase().replace(/\s+/g, ' ');

  if (joinedFields.includes(normalized)) return true;
  if (tokens.length > 1 && tokens.every((t) => joinedFields.includes(t))) return true;

  for (const f of fields) {
    if (!f) continue;
    if (f.toLowerCase().includes(normalized)) return true;
    if (qDigits.length >= 4) {
      const fDigits = normalizeDigits(f);
      if (fDigits.includes(qDigits)) return true;
      // Handle AU 04xxxxxxxx vs +614xxxxxxxx
      const qNoZero = qDigits.replace(/^0+/, '').replace(/^61/, '');
      const fNoZero = fDigits.replace(/^0+/, '').replace(/^61/, '');
      if (qNoZero.length >= 6 && fNoZero.includes(qNoZero)) return true;
    }
  }
  return false;
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const q = req.nextUrl.searchParams.get('q')?.trim() || '';
  if (!q) {
    return NextResponse.json({
      query: '',
      total: 0,
      students: [],
      enquiries: [],
      migrations: [],
      arts: [],
      jrps: [],
      skills: [],
      appointments: [],
      whatsappQueries: [],
    });
  }

  const qDigits = normalizeDigits(q);
  const branchWhere = getBranchFilter(user);
  const studentRelationFilter =
    user.role === 'SUPER_ADMIN' || !user.branchId ? {} : { student: { branchId: user.branchId } };

  // Fetch branch-scoped candidates (fast, capped) and match robustly (handles spaces, +61 vs 04, case)
  const [students, enquiries, migrations, arts, jrps, skills, appointments, whatsappQueries] =
    await Promise.all([
      prisma.student.findMany({
        where: branchWhere,
        select: {
          id: true,
          studentCode: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          passportNumber: true,
          coeStatus: true,
          currentVisa: true,
          collegeProvider: true,
          courseName: true,
        },
        orderBy: { updatedAt: 'desc' },
        take: 2000,
      }),
      prisma.enquiry.findMany({
        where: branchWhere,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          alternatePhone: true,
          email: true,
          passportNumber: true,
          source: true,
          status: true,
          interestedIn: true,
          visaSubclass: true,
        },
        orderBy: { updatedAt: 'desc' },
        take: 2000,
      }),
      prisma.migrationCase.findMany({
        where: branchWhere,
        select: {
          id: true,
          caseNumber: true,
          visaSubclass: true,
          stage: true,
          visaStatus: true,
          firstName: true,
          lastName: true,
          mobile: true,
          alternatePhone: true,
          email: true,
          trnNumber: true,
          student: { select: { id: true, firstName: true, lastName: true, phone: true, studentCode: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 1000,
      }),
      prisma.artCase.findMany({
        where: studentRelationFilter,
        select: {
          id: true,
          tribunalRef: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          stage: true,
          visaRefused: true,
          student: { select: { id: true, firstName: true, lastName: true, phone: true, studentCode: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 1000,
      }),
      prisma.jrpCase.findMany({
        where: studentRelationFilter,
        select: {
          id: true,
          traRef: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          occupation: true,
          currentStep: true,
          candidateStatus: true,
          student: { select: { id: true, firstName: true, lastName: true, phone: true, studentCode: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 1000,
      }),
      prisma.skillsAssessment.findMany({
        where: studentRelationFilter,
        select: {
          id: true,
          referenceNo: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          authority: true,
          occupation: true,
          status: true,
          student: { select: { id: true, firstName: true, lastName: true, phone: true, studentCode: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 400,
      }),
      prisma.appointment.findMany({
        where: branchWhere,
        select: {
          id: true,
          clientName: true,
          clientPhone: true,
          clientEmail: true,
          mode: true,
          scheduledAt: true,
          staffName: true,
          status: true,
        },
        orderBy: { scheduledAt: 'desc' },
        take: 300,
      }),
      prisma.whatsAppQuery.findMany({
        select: {
          id: true,
          clientName: true,
          phone: true,
          queryText: true,
          status: true,
          assignedTo: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 300,
      }),
    ]);

  const matchedStudents = students
    .filter((s) =>
      matchesQuery(q, qDigits, [
        `${s.firstName} ${s.lastName}`,
        s.studentCode,
        s.phone,
        s.email,
        s.passportNumber,
        s.courseName,
        s.collegeProvider,
      ])
    )
    .slice(0, 25);

  const matchedEnquiries = enquiries
    .filter((e) =>
      matchesQuery(q, qDigits, [
        `${e.firstName} ${e.lastName}`,
        e.phone,
        e.alternatePhone,
        e.email,
        e.passportNumber,
      ])
    )
    .slice(0, 25);

  const matchedMigrations = migrations
    .filter((m) =>
      matchesQuery(q, qDigits, [
        m.caseNumber,
        m.trnNumber,
        `${m.firstName || m.student.firstName} ${m.lastName || m.student.lastName}`,
        m.mobile,
        m.alternatePhone,
        m.email,
        m.student.phone,
        m.student.studentCode,
      ])
    )
    .slice(0, 25);

  const matchedArts = arts
    .filter((a) =>
      matchesQuery(q, qDigits, [
        a.tribunalRef,
        `${a.firstName || a.student.firstName} ${a.lastName || a.student.lastName}`,
        a.phone,
        a.email,
        a.student.phone,
        a.student.studentCode,
      ])
    )
    .slice(0, 25);

  const matchedJrps = jrps
    .filter((j) =>
      matchesQuery(q, qDigits, [
        j.traRef,
        `${j.firstName || j.student.firstName} ${j.lastName || j.student.lastName}`,
        j.phone,
        j.email,
        j.occupation,
        j.student.phone,
        j.student.studentCode,
      ])
    )
    .slice(0, 25);

  const matchedSkills = skills
    .filter((s) =>
      matchesQuery(q, qDigits, [
        s.referenceNo,
        `${s.firstName || s.student.firstName} ${s.lastName || s.student.lastName}`,
        s.phone,
        s.email,
        s.occupation,
        s.student.phone,
        s.student.studentCode,
      ])
    )
    .slice(0, 25);

  const matchedAppointments = appointments
    .filter((a) => matchesQuery(q, qDigits, [a.clientName, a.clientPhone, a.clientEmail]))
    .slice(0, 20);

  const matchedWhatsapp = whatsappQueries
    .filter((w) => matchesQuery(q, qDigits, [w.clientName, w.phone, w.queryText]))
    .slice(0, 20);

  const total =
    matchedStudents.length +
    matchedEnquiries.length +
    matchedMigrations.length +
    matchedArts.length +
    matchedJrps.length +
    matchedSkills.length +
    matchedAppointments.length +
    matchedWhatsapp.length;

  return NextResponse.json({
    query: q,
    total,
    students: matchedStudents,
    enquiries: matchedEnquiries,
    migrations: matchedMigrations,
    arts: matchedArts,
    jrps: matchedJrps,
    skills: matchedSkills,
    appointments: matchedAppointments,
    whatsappQueries: matchedWhatsapp,
  });
}
