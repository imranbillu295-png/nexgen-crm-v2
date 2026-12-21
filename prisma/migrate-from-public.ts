import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

// Load .env if DATABASE_URL is not already in process.env
if (!process.env.DATABASE_URL) {
  const envPath = path.resolve(__dirname, '../.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([^#=]+?)\s*=\s*(.*)\s*$/);
      if (m) {
        let val = m[2];
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        process.env[m[1]] = val;
      }
    }
  }
}

const prisma = new PrismaClient();

function toTitle(val: unknown): string {
  const s = String(val ?? '').trim();
  if (!s) return '';
  return s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

function isoDate(val: unknown): string | null {
  if (!val) return null;
  const d = new Date(val as string);
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

async function main() {
  console.log('Starting SAFE non-destructive copy from public -> crm_v2...');

  // 1. Branches
  const oldBranches = await prisma.$queryRawUnsafe<any[]>(`SELECT * FROM public.branches`);
  let defaultBranchId = '';
  for (const b of oldBranches) {
    const code = String(b.name || b.id).toUpperCase().includes('HYDERABAD') ? 'HYDERABAD' : 'MELBOURNE';
    await prisma.branch.upsert({
      where: { id: b.id },
      update: {},
      create: {
        id: b.id,
        code: `${code}_${b.id.slice(-4)}`,
        name: b.name || code,
        country: code === 'HYDERABAD' ? 'India' : 'Australia',
        timezone: code === 'HYDERABAD' ? 'Asia/Kolkata' : 'Australia/Melbourne',
      },
    });
    if (!defaultBranchId) defaultBranchId = b.id;
  }
  console.log(`Branches copied: ${oldBranches.length}`);

  // 2. Users + Roles
  const oldUsers = await prisma.$queryRawUnsafe<any[]>(`
    SELECT u.*, r.name::text as role_name
    FROM public.users u
    LEFT JOIN public.roles r ON u."roleId" = r.id
  `);
  let defaultUserId = '';
  for (const u of oldUsers) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {},
      create: {
        id: u.id,
        name: toTitle(u.name),
        email: String(u.email).toLowerCase(),
        passwordHash: u.passwordHash,
        role: u.role_name || 'COUNSELLOR',
        branchId: u.branchId || defaultBranchId || null,
        active: u.isActive ?? true,
      },
    });
    if (!defaultUserId) defaultUserId = u.id;
  }
  console.log(`Users copied: ${oldUsers.length}`);

  // 3. Providers
  const oldProviders = await prisma.$queryRawUnsafe<any[]>(`SELECT * FROM public.providers`);
  for (const p of oldProviders) {
    await prisma.provider.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id,
        name: p.name,
        city: p.country || 'Melbourne',
        state: 'VIC',
        website: p.website || null,
      },
    });
  }
  console.log(`Providers copied: ${oldProviders.length}`);

  // 4. Courses
  const oldCourses = await prisma.$queryRawUnsafe<any[]>(`SELECT * FROM public.courses`);
  for (const c of oldCourses) {
    await prisma.course.upsert({
      where: { id: c.id },
      update: {},
      create: {
        id: c.id,
        providerId: c.providerId,
        name: c.name,
        level: c.level || 'Diploma',
        durationWks: (Number(c.durationMonths) || 12) * 4,
        tuitionFee: Number(c.fees) || 0,
      },
    });
  }
  console.log(`Courses copied: ${oldCourses.length}`);

  // 5. Intakes
  const oldIntakes = await prisma.$queryRawUnsafe<any[]>(`SELECT * FROM public.intakes`);
  for (const i of oldIntakes) {
    await prisma.intake.upsert({
      where: { id: i.id },
      update: {},
      create: {
        id: i.id,
        courseId: i.courseId,
        label: i.name,
        startDate: isoDate(i.startDate) || '2027-02-01',
        deadline: isoDate(i.applicationDeadline),
      },
    });
  }
  console.log(`Intakes copied: ${oldIntakes.length}`);

  // 6. Enquiries
  const oldEnquiries = await prisma.$queryRawUnsafe<any[]>(`SELECT *, source::text as src, status::text as st FROM public.enquiries`);
  for (const e of oldEnquiries) {
    const parts = String(e.name || 'Lead').trim().split(/\s+/);
    await prisma.enquiry.upsert({
      where: { id: e.id },
      update: {},
      create: {
        id: e.id,
        firstName: toTitle(parts[0] || 'Lead'),
        lastName: toTitle(parts.slice(1).join(' ') || ''),
        email: e.email ? String(e.email).toLowerCase() : null,
        phone: e.phone || '',
        source: toTitle(String(e.src || 'Website').replace('_', '-')),
        status: e.st || 'NEW',
        interestedIn: e.category || 'Admission',
        visaSubclass: e.courseInterest || null,
        notes: e.remarks || null,
        aiScore: e.aiScore ?? null,
        aiPriority: e.aiPriority || null,
        branchId: e.branchId || defaultBranchId,
        assignedToId: e.counsellorId || null,
      },
    });
  }
  console.log(`Enquiries copied: ${oldEnquiries.length}`);

  // 7. Students
  const oldStudents = await prisma.$queryRawUnsafe<any[]>(`SELECT * FROM public.students`);
  let stuIdx = 1;
  for (const s of oldStudents) {
    await prisma.student.upsert({
      where: { id: s.id },
      update: {},
      create: {
        id: s.id,
        studentCode: `NXG-${String(stuIdx++).padStart(4, '0')}`,
        firstName: toTitle(s.firstName),
        lastName: toTitle(s.lastName || ''),
        email: s.email ? String(s.email).toLowerCase() : null,
        phone: s.phone || s.whatsapp || '',
        dob: isoDate(s.dob),
        nationality: s.nationality ? toTitle(s.nationality) : null,
        passportNumber: s.passportNumber || null,
        highestQualification: s.highestQualification || null,
        previousInstitution: s.institution || null,
        graduationYear: s.graduationYear ? String(s.graduationYear) : null,
        streetAddress: s.streetAddress || null,
        city: s.suburb || null,
        state: s.state || null,
        postcode: s.postcode || null,
        courseName: s.interestedCourse || null,
        admissionNotes: s.counsellorNotes || null,
        paymentStatus: 'PAID',
        coeStatus: 'RECEIVED',
        admissionStatus: 'Enrolled',
        branchId: s.branchId || defaultBranchId,
        counsellorId: s.counsellorId || null,
      },
    });
  }
  console.log(`Students copied: ${oldStudents.length}`);

  // 8. Applications
  const oldApps = await prisma.$queryRawUnsafe<any[]>(`SELECT *, status::text as st FROM public.applications`);
  for (const a of oldApps) {
    await prisma.application.upsert({
      where: { id: a.id },
      update: {},
      create: {
        id: a.id,
        studentId: a.studentId,
        providerId: a.providerId,
        courseId: a.courseId,
        intakeId: a.intakeId || null,
        offerStatus: a.offerStatus || a.st || 'APPLIED',
        coeStatus: a.coeStatus || 'PENDING',
        tuitionStatus: a.paymentStatus || 'PENDING',
        referenceNo: a.invoiceNumber || null,
      },
    });
  }
  console.log(`Applications copied: ${oldApps.length}`);

  // 9. Documents
  const oldDocs = await prisma.$queryRawUnsafe<any[]>(`SELECT *, type::text as doc_type FROM public.documents`);
  for (const d of oldDocs) {
    await prisma.document.upsert({
      where: { id: d.id },
      update: {},
      create: {
        id: d.id,
        studentId: d.studentId,
        category: d.doc_type || 'OTHER',
        fileName: `${d.doc_type || 'DOC'}_${d.id.slice(-5)}`,
        fileUrl: d.fileUrl,
        uploadedBy: 'MIGRATED',
      },
    });
  }
  console.log(`Documents copied: ${oldDocs.length}`);

  // 10. Migration Cases (exclude SKILLS_ASSESSMENT which goes to SkillsAssessment)
  const oldMigs = await prisma.$queryRawUnsafe<any[]>(
    `SELECT * FROM public.migration_cases WHERE COALESCE(category::text, '') != 'SKILLS_ASSESSMENT'`
  );
  let migIdx = 100;
  for (const m of oldMigs) {
    const parts = String(m.name || 'Client').trim().split(/\s+/);
    const fn = toTitle(m.firstName || parts[0] || 'Client');
    const ln = toTitle(m.lastName || parts.slice(1).join(' ') || '');
    const studentId = `mig_stu_${m.id}`;
    await prisma.student.upsert({
      where: { id: studentId },
      update: {},
      create: {
        id: studentId,
        studentCode: `NXG-MIG-${migIdx}`,
        firstName: fn,
        lastName: ln,
        email: m.email ? String(m.email).toLowerCase() : null,
        phone: m.phone || m.whatsapp || '',
        dob: isoDate(m.dob),
        nationality: m.nationality || null,
        passportNumber: m.passportNumber || null,
        currentVisa: m.visaType || '485',
        branchId: m.branchId || defaultBranchId,
      },
    });

    const st = String(m.visaStatus || '').toUpperCase();
    const stage = st.includes('GRANT') ? 'GRANTED' : st.includes('REFUS') ? 'REFUSED' : st.includes('LODG') ? 'LODGED' : 'INTAKE';

    await prisma.migrationCase.upsert({
      where: { id: m.id },
      update: {},
      create: {
        id: m.id,
        caseNumber: `MIG-2026-${migIdx++}`,
        studentId,
        visaSubclass: m.visaType || '485',
        visaStatus: m.visaStatus || 'Working',
        visaExpiryDate: isoDate(m.visaExpiry) || m.visaExpiryText || null,
        visaLodgementDate: isoDate(m.lodgedDate),
        caseOfficerName: m.caseOfficer || m.processedBy || null,
        firstName: fn,
        lastName: ln,
        email: m.email ? String(m.email).toLowerCase() : null,
        mobile: m.phone || m.whatsapp || null,
        passportNumber: m.passportNumber || null,
        fullCharges: parseFloat(String(m.charges || '550').replace(/[^0-9.]/g, '')) || 550,
        depositPaid: m.chargesPaid ? parseFloat(String(m.charges || '550').replace(/[^0-9.]/g, '')) || 550 : Number(m.initialDepositAmount || 0),
        paymentStatus: m.chargesPaid ? 'PAID' : 'PENDING',
        stage,
        caseNotes: m.comments || null,
        branchId: m.branchId || defaultBranchId,
      },
    });
  }
  console.log(`Migration Cases copied: ${oldMigs.length}`);

  // 11. JRP Records
  const oldJrps = await prisma.$queryRawUnsafe<any[]>(`SELECT * FROM public.jrp_records`);
  let jrpIdx = 1;
  for (const j of oldJrps) {
    const parts = String(j.name || 'Candidate').trim().split(/\s+/);
    const fn = toTitle(j.firstName || parts[0] || 'Candidate');
    const ln = toTitle(j.lastName || parts.slice(1).join(' ') || '');
    const studentId = `jrp_stu_${j.id}`;
    await prisma.student.upsert({
      where: { id: studentId },
      update: {},
      create: {
        id: studentId,
        studentCode: `NXG-JRP-${jrpIdx++}`,
        firstName: fn,
        lastName: ln,
        email: j.email ? String(j.email).toLowerCase() : null,
        phone: j.phone || j.whatsapp || '',
        dob: isoDate(j.dob),
        nationality: j.nationality || null,
        passportNumber: j.passportNumber || null,
        currentVisa: j.visaSubclass || '485',
        branchId: j.branchId || defaultBranchId,
      },
    });

    await prisma.jrpCase.upsert({
      where: { id: j.id },
      update: {},
      create: {
        id: j.id,
        studentId,
        traRef: j.traReferenceNumber || `TRA-JRP-${j.id.slice(-6).toUpperCase()}`,
        firstName: fn,
        lastName: ln,
        phone: j.phone || null,
        email: j.email ? String(j.email).toLowerCase() : null,
        occupation: j.occupation || 'Chef (351311)',
        employer: j.employerName || null,
        employerAbn: j.abnNumber || null,
        psaDate: isoDate(j.psaSubmitDate),
        psaStatus: j.psaStatus || 'Pending',
        evrDate: isoDate(j.evrSubmitDate),
        jreStatus: j.evrStatus || 'Not Submitted',
        jrwaDate: isoDate(j.jrwaSubmitDate),
        jrwaStatus: j.jrwaStatus || 'Not Submitted',
        fsaDate: isoDate(j.finalAssessmentDate),
        jrfaStatus: j.finalAssessmentStatus || 'Not Submitted',
        notes: j.remarks || null,
      },
    });
  }
  console.log(`JRP Records copied: ${oldJrps.length}`);

  // 11b. ART Cases (from public.enquiries where category = 'ART')
  const oldArts = await prisma.$queryRawUnsafe<any[]>(
    `SELECT * FROM public.enquiries WHERE LOWER(COALESCE(category::text, '')) = 'art'`
  );
  let artIdx = 1;
  for (const a of oldArts) {
    const parts = String(a.name || 'Client').trim().split(/\s+/);
    const fn = toTitle(parts[0] || 'Client');
    const ln = toTitle(parts.slice(1).join(' ') || '');
    const studentId = `art_stu_${a.id}`;
    await prisma.student.upsert({
      where: { id: studentId },
      update: {},
      create: {
        id: studentId,
        studentCode: `NXG-ART-${artIdx++}`,
        firstName: fn,
        lastName: ln,
        email: a.email ? String(a.email).toLowerCase() : null,
        phone: a.phone || '',
        branchId: a.branchId || defaultBranchId,
        counsellorId: a.counsellorId || null,
      },
    });

    await prisma.artCase.upsert({
      where: { id: a.id },
      update: {},
      create: {
        id: a.id,
        studentId,
        tribunalRef: `ART-${a.id.slice(-6).toUpperCase()}`,
        firstName: fn,
        lastName: ln,
        phone: a.phone || null,
        email: a.email ? String(a.email).toLowerCase() : null,
        visaRefused: a.courseInterest || '500 — Student Visa',
        lodgementDate: isoDate(a.enquiryDate || a.createdAt) || new Date().toISOString().slice(0, 10),
        stage: a.status === 'CONVERTED_TO_ART' ? 'Hearing' : 'Lodged',
        notes: a.remarks || null,
      },
    });
  }
  console.log(`ART Cases copied: ${oldArts.length}`);

  // 11c. Skills Assessment Cases (from public.migration_cases where category = 'SKILLS_ASSESSMENT')
  const oldSkills = await prisma.$queryRawUnsafe<any[]>(
    `SELECT * FROM public.migration_cases WHERE category::text = 'SKILLS_ASSESSMENT'`
  );
  let skillsIdx = 1;
  for (const s of oldSkills) {
    const parts = String(s.name || 'Applicant').trim().split(/\s+/);
    const fn = toTitle(s.firstName || parts[0] || 'Applicant');
    const ln = toTitle(s.lastName || parts.slice(1).join(' ') || '');
    const studentId = `skills_stu_${s.id}`;
    await prisma.student.upsert({
      where: { id: studentId },
      update: {},
      create: {
        id: studentId,
        studentCode: `NXG-SKL-${skillsIdx++}`,
        firstName: fn,
        lastName: ln,
        email: s.email ? String(s.email).toLowerCase() : null,
        phone: s.phone || s.whatsapp || '',
        dob: isoDate(s.dob),
        nationality: s.nationality || null,
        passportNumber: s.passportNumber || null,
        branchId: s.branchId || defaultBranchId,
      },
    });

    await prisma.skillsAssessment.upsert({
      where: { id: s.id },
      update: {},
      create: {
        id: s.id,
        studentId,
        firstName: fn,
        lastName: ln,
        phone: s.phone || s.whatsapp || null,
        email: s.email ? String(s.email).toLowerCase() : null,
        dob: isoDate(s.dob),
        passportNumber: s.passportNumber || null,
        nationality: s.nationality || null,
        assignedOfficer: s.caseOfficer || s.processedBy || 'ALI',
        status: s.visaStatus || 'Working',
        authority: s.assessingAuthority || s.visaType || 'ACS',
        occupation: s.nominatedOccupation || 'Skill Assessment',
        anzscoCode: s.anzscoCode || null,
        pathwayStream: s.pathwayStream || null,
        referenceNo: s.referenceNumber || null,
        submittedDate: isoDate(s.lodgedDate),
        notes: s.comments || null,
      },
    });
  }
  console.log(`Skills Assessment Cases copied: ${oldSkills.length}`);

  // 12. Visas
  const oldVisas = await prisma.$queryRawUnsafe<any[]>(`SELECT *, status::text as st FROM public.visas`);
  for (const v of oldVisas) {
    await prisma.visaRecord.upsert({
      where: { id: v.id },
      update: {},
      create: {
        id: v.id,
        studentId: v.studentId,
        subclass: v.visaType || '500',
        grantDate: isoDate(v.startDate),
        expiryDate: isoDate(v.expiryDate) || '2027-01-01',
        status: v.st || 'ACTIVE',
      },
    });
  }
  console.log(`Visas copied: ${oldVisas.length}`);

  // 13. Appointments
  const oldAppts = await prisma.$queryRawUnsafe<any[]>(`SELECT *, type::text as tp, status::text as st FROM public.appointments`);
  for (const a of oldAppts) {
    await prisma.appointment.upsert({
      where: { id: a.id },
      update: {},
      create: {
        id: a.id,
        clientName: toTitle(a.clientName),
        clientPhone: a.clientPhone || '',
        clientEmail: a.clientEmail ? String(a.clientEmail).toLowerCase() : null,
        mode: a.tp || 'IN_PERSON',
        scheduledAt: new Date(a.appointmentDate),
        staffName: 'ADMIN',
        branchId: a.branchId || defaultBranchId,
        discussionNotes: a.notes || null,
        status: a.st || 'SCHEDULED',
      },
    });
  }
  console.log(`Appointments copied: ${oldAppts.length}`);

  // 14. Tasks
  const oldTasks = await prisma.$queryRawUnsafe<any[]>(`SELECT *, priority::text as pr, status::text as st FROM public.tasks`);
  for (const t of oldTasks) {
    await prisma.task.upsert({
      where: { id: t.id },
      update: {},
      create: {
        id: t.id,
        title: t.title,
        description: t.description || null,
        priority: t.pr === 'URGENT' ? 'HIGH' : t.pr || 'MEDIUM',
        status: t.st === 'PENDING' ? 'OPEN' : t.st || 'OPEN',
        dueDate: t.dueDate ? new Date(t.dueDate) : new Date(),
        studentId: t.studentId || null,
        assignedToId: t.assignedToId || null,
        branchId: t.branchId || defaultBranchId,
      },
    });
  }
  console.log(`Tasks copied: ${oldTasks.length}`);

  // 15. WhatsApp Queries
  const oldWA = await prisma.$queryRawUnsafe<any[]>(`SELECT * FROM public.whatsapp_queries`);
  for (const w of oldWA) {
    await prisma.whatsAppQuery.upsert({
      where: { id: w.id },
      update: {},
      create: {
        id: w.id,
        clientName: toTitle(w.studentName),
        phone: w.phone || '',
        queryText: w.interestedCountry || 'WhatsApp Query',
        quickNotes: w.notes || null,
        status: w.callStatus === 'Pending' ? 'NEW' : w.callStatus || 'NEW',
        assignedTo: 'Front Desk',
        branchCode: 'HYDERABAD',
      },
    });
  }
  console.log(`WhatsApp Queries copied: ${oldWA.length}`);

  // 16. Australian Bank Accounts
  if ((await prisma.bankAccount.count()) === 0) {
    await prisma.bankAccount.createMany({
      data: [
        {
          bankName: 'Commonwealth Bank (CBA)',
          accountName: 'NexGen Education & Migration Pty Ltd',
          bsbOrIfsc: '063-000',
          accountNumber: '1048 9921',
          payId: 'accounts@nexgenconsultants.com.au',
          currency: 'AUD',
          status: 'LINKED',
          balance: 48250,
        },
        {
          bankName: 'ANZ Bank',
          accountName: 'NexGen Migration Trust Account',
          bsbOrIfsc: '013-006',
          accountNumber: '4920 1184',
          payId: 'trust@nexgenconsultants.com.au',
          currency: 'AUD',
          status: 'LINKED',
          balance: 24500,
        },
      ],
    });
  }

  console.log('SAFE MIGRATION COMPLETED! public schema is 100% untouched.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
