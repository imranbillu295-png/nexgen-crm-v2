import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding NexGen CRM database...');

  // Clear existing data in dependency order
  await prisma.auditLog.deleteMany();
  await prisma.communicationLog.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.task.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.skillsAssessment.deleteMany();
  await prisma.jrpCase.deleteMany();
  await prisma.artCase.deleteMany();
  await prisma.visaRecord.deleteMany();
  await prisma.migrationNote.deleteMany();
  await prisma.migrationCase.deleteMany();
  await prisma.uploadToken.deleteMany();
  await prisma.document.deleteMany();
  await prisma.application.deleteMany();
  await prisma.intake.deleteMany();
  await prisma.course.deleteMany();
  await prisma.provider.deleteMany();
  await prisma.counsellingNote.deleteMany();
  await prisma.student.deleteMany();
  await prisma.whatsAppQuery.deleteMany();
  await prisma.enquiry.deleteMany();
  await prisma.user.deleteMany();
  await prisma.branch.deleteMany();

  // 1. Branches
  const melbourne = await prisma.branch.create({
    data: {
      code: 'MELBOURNE',
      name: 'MELBOURNE HQ',
      country: 'Australia',
      timezone: 'Australia/Melbourne',
    },
  });

  const hyderabad = await prisma.branch.create({
    data: {
      code: 'HYDERABAD',
      name: 'HYDERABAD OFFSHORE',
      country: 'India',
      timezone: 'Asia/Kolkata',
    },
  });

  // 2. Users (5 RBAC Roles)
  const passwordHash = await bcrypt.hash('NexGen@2026', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'ADMIN',
      email: 'admin@nexgenconsultants.com.au',
      passwordHash,
      role: 'SUPER_ADMIN',
      branchId: melbourne.id,
    },
  });

  const ali = await prisma.user.create({
    data: {
      name: 'ALI',
      email: 'ali@nexgenconsultants.com.au',
      passwordHash,
      role: 'BRANCH_MANAGER',
      branchId: melbourne.id,
    },
  });

  const komal = await prisma.user.create({
    data: {
      name: 'KOMAL',
      email: 'komal@nexgenconsultants.com.au',
      passwordHash,
      role: 'COUNSELLOR',
      branchId: melbourne.id,
    },
  });

  const gurgirat = await prisma.user.create({
    data: {
      name: 'GURGIRAT',
      email: 'gurgirat@nexgenconsultants.com.au',
      passwordHash,
      role: 'VISA_OFFICER',
      branchId: melbourne.id,
    },
  });

  const frontDesk = await prisma.user.create({
    data: {
      name: 'FRONT DESK',
      email: 'frontdesk@nexgenconsultants.com.au',
      passwordHash,
      role: 'FRONT_DESK',
      branchId: hyderabad.id,
    },
  });

  // 3. Enquiries across pipeline stages & sources
  await prisma.enquiry.createMany({
    data: [
      {
        firstName: 'AARAV',
        lastName: 'SHARMA',
        email: 'aarav.sharma@example.com',
        phone: '+61 412 345 101',
        source: 'Instagram',
        status: 'NEW',
        interestedIn: 'ADMISSION',
        visaSubclass: '500',
        notes: 'LOOKING FOR MASTER OF IT IN MELBOURNE FOR FEB 2027 INTAKE.',
        aiScore: 88,
        aiPriority: 'High',
        aiFollowUpDraft: 'Hi Aarav, thanks for reaching out on Instagram! We have top Master of IT options in Melbourne for Feb 2027 with scholarship eligibility.',
        branchId: melbourne.id,
        assignedToId: komal.id,
      },
      {
        firstName: 'MEHREEN',
        lastName: 'FATIMA',
        email: 'mehreen.f@example.com',
        phone: '+61 423 555 202',
        source: 'Website',
        status: 'QUALIFIED',
        interestedIn: 'MIGRATION',
        visaSubclass: '485',
        notes: 'GRADUATING DEC 2026, NEEDS 485 POST-STUDY WORK VISA + JRP.',
        aiScore: 92,
        aiPriority: 'High',
        aiFollowUpDraft: 'Hi Mehreen, your 485 visa timeline looks great. Let us book a quick document check this week.',
        branchId: melbourne.id,
        assignedToId: gurgirat.id,
      },
      {
        firstName: 'ROHAN',
        lastName: 'PATEL',
        email: 'rohan.patel@example.com',
        phone: '+61 433 888 303',
        source: 'TikTok',
        status: 'CONTACTED',
        interestedIn: 'JRP',
        visaSubclass: '485',
        notes: 'COMMERCIAL COOKERY GRADUATE STARTING TRA JRP STEP 1 PSA.',
        aiScore: 76,
        aiPriority: 'Medium',
        aiFollowUpDraft: 'Hi Rohan, please share your qualification completion letter so we can lodge your TRA PSA.',
        branchId: melbourne.id,
        assignedToId: ali.id,
      },
      {
        firstName: 'ZAINAB',
        lastName: 'KHAN',
        email: 'zainab.k@example.com',
        phone: '+91 98490 11223',
        source: 'WhatsApp',
        status: 'FOLLOW_UP',
        interestedIn: 'ADMISSION',
        visaSubclass: '500',
        notes: 'OFFSHORE NURSING APPLICANT FROM HYDERABAD.',
        aiScore: 81,
        aiPriority: 'High',
        aiFollowUpDraft: 'Hi Zainab, checking in on your IELTS score card so we can submit your Bachelor of Nursing application.',
        branchId: hyderabad.id,
        assignedToId: frontDesk.id,
      },
      {
        firstName: 'HARPREET',
        lastName: 'SINGH',
        email: 'harpreet.s@example.com',
        phone: '+61 455 901 404',
        source: 'Walk-in',
        status: 'IN_PROCESS',
        interestedIn: 'MIGRATION',
        visaSubclass: '190',
        notes: 'CHEF WITH 80 POINTS SEEKING VICTORIA 190 NOMINATION.',
        aiScore: 84,
        aiPriority: 'High',
        branchId: melbourne.id,
        assignedToId: gurgirat.id,
      },
      {
        firstName: 'DANIEL',
        lastName: 'NGUYEN',
        email: 'daniel.n@example.com',
        phone: '+61 466 112 505',
        source: 'Referral',
        status: 'CONVERTED_TO_ADMISSION',
        interestedIn: 'ADMISSION',
        visaSubclass: '500',
        notes: 'REFERRED BY EXISTING STUDENT. CONVERTED TO RMIT.',
        aiScore: 95,
        aiPriority: 'High',
        branchId: melbourne.id,
        assignedToId: komal.id,
      },
    ],
  });

  // 4. WhatsApp Queries (Offshore Only - Hyderabad)
  await prisma.whatsAppQuery.createMany({
    data: [
      {
        clientName: 'FAIZAN AHMED',
        phone: '+91 98491 22334',
        queryText: 'ASKING ABOUT FEB 2027 MBA FEES & GTE REQUIREMENTS FOR MELBOURNE.',
        quickNotes: 'SENT FEE STRUCTURE BROCHURE ON WHATSAPP.',
        status: 'IN_PROGRESS',
        assignedTo: 'FRONT DESK',
        branchCode: 'HYDERABAD',
      },
      {
        clientName: 'PRIYA REDDY',
        phone: '+91 99890 44556',
        queryText: 'INQUIRED ABOUT BACHELOR OF NURSING + PTE 65 REQUIREMENT.',
        quickNotes: 'FOLLOW UP AFTER PTE EXAM ON FRIDAY.',
        status: 'FOLLOW_UP',
        assignedTo: 'FRONT DESK',
        branchCode: 'HYDERABAD',
      },
      {
        clientName: 'SYED OMAR',
        phone: '+91 97001 77889',
        queryText: 'SUBCLASS 500 DEPENDENT SPOUSE VISA CHECKLIST.',
        quickNotes: 'RESOLVED & BOOKED CALL WITH MELBOURNE TEAM.',
        status: 'RESOLVED',
        assignedTo: 'FRONT DESK',
        branchCode: 'HYDERABAD',
      },
    ],
  });

  // 5. Providers, Courses & Intakes
  const rmit = await prisma.provider.create({
    data: {
      name: 'RMIT UNIVERSITY',
      cricos: '00122A',
      city: 'MELBOURNE',
      state: 'VIC',
      website: 'https://www.rmit.edu.au',
    },
  });

  const deakin = await prisma.provider.create({
    data: {
      name: 'DEAKIN UNIVERSITY',
      cricos: '00113B',
      city: 'MELBOURNE',
      state: 'VIC',
      website: 'https://www.deakin.edu.au',
    },
  });

  const holmes = await prisma.provider.create({
    data: {
      name: 'HOLMESGLEN INSTITUTE',
      cricos: '00012G',
      city: 'MELBOURNE',
      state: 'VIC',
      website: 'https://holmesglen.edu.au',
    },
  });

  const masterIt = await prisma.course.create({
    data: {
      providerId: rmit.id,
      name: 'MASTER OF INFORMATION TECHNOLOGY',
      cricosCode: '079628A',
      level: 'Master',
      durationWks: 104,
      tuitionFee: 42240,
    },
  });

  const bachNursing = await prisma.course.create({
    data: {
      providerId: deakin.id,
      name: 'BACHELOR OF NURSING',
      cricosCode: '018432D',
      level: 'Bachelor',
      durationWks: 156,
      tuitionFee: 39800,
    },
  });

  const certCookery = await prisma.course.create({
    data: {
      providerId: holmes.id,
      name: 'CERTIFICATE IV IN KITCHEN MANAGEMENT',
      cricosCode: '109841M',
      level: 'Trade',
      durationWks: 78,
      tuitionFee: 18500,
    },
  });

  const intakeFeb = await prisma.intake.create({
    data: {
      courseId: masterIt.id,
      label: 'FEB 2027',
      startDate: '2027-02-22',
      deadline: '2027-01-15',
    },
  });

  const intakeJul = await prisma.intake.create({
    data: {
      courseId: bachNursing.id,
      label: 'JUL 2027',
      startDate: '2027-07-12',
      deadline: '2027-05-30',
    },
  });

  // 6. Students
  const s1 = await prisma.student.create({
    data: {
      studentCode: 'NXG-2026-001',
      firstName: 'DANIEL',
      lastName: 'NGUYEN',
      email: 'daniel.n@example.com',
      phone: '+61 466 112 505',
      dob: '1999-05-14',
      nationality: 'VIETNAM',
      passportNumber: 'VN8849201',
      passportExpiry: '2030-08-20',
      currentVisa: '500',
      visaExpiry: '2027-03-15',
      onshoreStatus: 'ONSHORE',
      paymentStatus: 'PENDING',
      coeStatus: 'PENDING',
      branchId: melbourne.id,
      counsellorId: komal.id,
    },
  });

  const s2 = await prisma.student.create({
    data: {
      studentCode: 'NXG-2026-002',
      firstName: 'SIMRAN',
      lastName: 'KAUR',
      email: 'simran.kaur@example.com',
      phone: '+61 411 778 990',
      dob: '1997-11-02',
      nationality: 'INDIA',
      passportNumber: 'IN5512098',
      passportExpiry: '2029-12-01',
      currentVisa: '485',
      visaExpiry: '2027-09-30',
      onshoreStatus: 'ONSHORE',
      paymentStatus: 'PAID',
      coeStatus: 'NA',
      branchId: melbourne.id,
      counsellorId: gurgirat.id,
    },
  });

  const s3 = await prisma.student.create({
    data: {
      studentCode: 'NXG-2026-003',
      firstName: 'ARJUN',
      lastName: 'VERMA',
      email: 'arjun.verma@example.com',
      phone: '+91 98850 66778',
      dob: '2001-03-21',
      nationality: 'INDIA',
      passportNumber: 'IN9920145',
      passportExpiry: '2031-04-10',
      currentVisa: 'OFFSHORE',
      visaExpiry: '2027-01-01',
      onshoreStatus: 'OFFSHORE',
      paymentStatus: 'PARTIAL',
      coeStatus: 'PENDING',
      branchId: hyderabad.id,
      counsellorId: frontDesk.id,
    },
  });

  // Counselling Notes
  await prisma.counsellingNote.createMany({
    data: [
      {
        studentId: s1.id,
        author: 'KOMAL',
        content: 'FULL OFFER RECEIVED FROM RMIT. AWAITING TUITION DEPOSIT FOR COE ISSUANCE.',
      },
      {
        studentId: s2.id,
        author: 'GURGIRAT',
        content: 'TRA JRP STEP 2 (JRE) IN PROGRESS. EMPLOYER VERIFICATION COMPLETED.',
      },
    ],
  });

  // 7. Applications
  await prisma.application.createMany({
    data: [
      {
        studentId: s1.id,
        providerId: rmit.id,
        courseId: masterIt.id,
        intakeId: intakeFeb.id,
        offerStatus: 'FULL_OFFER',
        coeStatus: 'PENDING',
        tuitionStatus: 'PENDING',
        referenceNo: 'RMIT-2027-8841',
      },
      {
        studentId: s3.id,
        providerId: deakin.id,
        courseId: bachNursing.id,
        intakeId: intakeJul.id,
        offerStatus: 'CONDITIONAL_OFFER',
        coeStatus: 'PENDING',
        tuitionStatus: 'PENDING',
        referenceNo: 'DEAK-2027-3310',
      },
      {
        studentId: s2.id,
        providerId: holmes.id,
        courseId: certCookery.id,
        offerStatus: 'FULL_OFFER',
        coeStatus: 'RECEIVED',
        tuitionStatus: 'PAID',
        referenceNo: 'HOLM-2025-1102',
      },
    ],
  });

  // 8. Documents & Upload Tokens
  await prisma.document.createMany({
    data: [
      {
        studentId: s1.id,
        category: 'PASSPORT',
        fileName: 'DANIEL_PASSPORT_BIO.pdf',
        fileUrl: '/uploads/demo-passport.pdf',
        fileSize: 428100,
        uploadedBy: 'KOMAL',
      },
      {
        studentId: s2.id,
        category: 'VISA',
        fileName: 'SIMRAN_485_GRANT.pdf',
        fileUrl: '/uploads/demo-485-grant.pdf',
        fileSize: 312000,
        uploadedBy: 'GURGIRAT',
      },
    ],
  });

  await prisma.uploadToken.create({
    data: {
      token: 'demo-upload-daniel-2026',
      studentId: s1.id,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  // 9. Migration Cases & Notes
  const mig1 = await prisma.migrationCase.create({
    data: {
      caseNumber: 'MIG-2026-101',
      studentId: s2.id,
      visaSubclass: '190',
      onshoreStatus: 'ONSHORE',
      stage: 'DOCS_COLLECTION',
      paymentStatus: 'PENDING',
      branchId: melbourne.id,
      officerId: gurgirat.id,
    },
  });

  await prisma.migrationNote.create({
    data: {
      migrationCaseId: mig1.id,
      author: 'GURGIRAT',
      content: 'EOI SUBMITTED WITH 85 POINTS FOR VIC 190. AWAITING FINAL PAYSLIPS.',
    },
  });

  // 10. Visa Records
  await prisma.visaRecord.createMany({
    data: [
      {
        studentId: s1.id,
        subclass: '500',
        grantNumber: 'VGN50099123',
        grantDate: '2025-02-10',
        expiryDate: '2027-03-15',
        status: 'ACTIVE',
        conditions: '8105 - WORK LIMITATION, 8202 - MEET COURSE REQUIREMENTS',
      },
      {
        studentId: s2.id,
        subclass: '485',
        grantNumber: 'VGN48577210',
        grantDate: '2025-09-30',
        expiryDate: '2027-09-30',
        status: 'ACTIVE',
        conditions: '8501 - MAINTAIN HEALTH INSURANCE',
      },
    ],
  });

  // 11. ART Case
  await prisma.artCase.create({
    data: {
      studentId: s1.id,
      tribunalRef: 'ART-2026-4490',
      visaRefused: '500',
      lodgementDate: '2026-10-12',
      hearingDate: '2027-02-18',
      submissionDeadline: '2027-02-04',
      stage: 'SUBMISSION_DUE',
      notes: 'GTE WRITTEN SUBMISSION & EMPLOYER REFERENCE DUE 14 DAYS BEFORE HEARING.',
    },
  });

  // 12. JRP Case (4-Step TRA)
  await prisma.jrpCase.create({
    data: {
      studentId: s2.id,
      traRef: 'TRA-JRP-882910',
      occupation: 'CHEF (351311)',
      currentStep: 'JRE',
      psaStatus: 'COMPLETED',
      jreStatus: 'IN_PROGRESS',
      jrwaStatus: 'NOT_STARTED',
      jrfaStatus: 'NOT_STARTED',
      employer: 'CROWN MELBOURNE HOSPITALITY',
    },
  });

  // 13. Skills Assessment
  await prisma.skillsAssessment.create({
    data: {
      studentId: s2.id,
      authority: 'TRA',
      occupation: 'CHEF',
      anzscoCode: '351311',
      referenceNo: 'TRA-SA-55012',
      status: 'SUBMITTED',
      submittedDate: '2026-11-20',
    },
  });

  // 14. Appointments
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

  await prisma.appointment.createMany({
    data: [
      {
        clientName: 'AARAV SHARMA',
        clientPhone: '+61 412 345 101',
        clientEmail: 'aarav.sharma@example.com',
        mode: 'IN_PERSON',
        scheduledAt: today,
        staffName: 'KOMAL',
        staffId: komal.id,
        branchId: melbourne.id,
        discussionNotes: 'DISCUSSED RMIT & DEAKIN MASTER OF IT SCHOLARSHIPS.',
        status: 'SCHEDULED',
      },
      {
        clientName: 'MEHREEN FATIMA',
        clientPhone: '+61 423 555 202',
        clientEmail: 'mehreen.f@example.com',
        mode: 'GOOGLE_MEET',
        scheduledAt: tomorrow,
        staffName: 'GURGIRAT',
        staffId: gurgirat.id,
        branchId: melbourne.id,
        discussionNotes: '485 VISA CHECKLIST & AFP POLICE CHECK EXPLAINED.',
        status: 'SCHEDULED',
      },
      {
        clientName: 'ROHAN PATEL',
        clientPhone: '+61 433 888 303',
        mode: 'PHONE_CALL',
        scheduledAt: today,
        staffName: 'ALI',
        staffId: ali.id,
        branchId: melbourne.id,
        discussionNotes: 'EXPLAINED TRA JRP 4 STEPS (PSA, JRE, JRWA, JRFA).',
        status: 'COMPLETED',
      },
    ],
  });

  // 15. Tasks
  await prisma.task.createMany({
    data: [
      {
        title: 'FOLLOW UP: DANIEL NGUYEN — COE PENDING',
        description: 'CHASE RMIT COE ISSUANCE AND TUITION RECEIPT.',
        priority: 'HIGH',
        status: 'OPEN',
        dueDate: tomorrow,
        autoGenerated: false,
        studentId: s1.id,
        assignedToId: komal.id,
        branchId: melbourne.id,
      },
      {
        title: 'SUBMIT ART WRITTEN SUBMISSIONS (ART-2026-4490)',
        description: 'DEADLINE 04 FEB 2027 BEFORE TRIBUNAL HEARING.',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        dueDate: tomorrow,
        autoGenerated: false,
        studentId: s1.id,
        assignedToId: gurgirat.id,
        branchId: melbourne.id,
      },
    ],
  });

  // 16. Invoices & InvoiceItems
  await prisma.invoice.create({
    data: {
      invoiceNumber: 'INV-2026-0001',
      studentId: s1.id,
      branchId: melbourne.id,
      status: 'PARTIAL',
      dueDate: '2026-12-28',
      totalAmount: 1650,
      paidAmount: 550,
      notes: 'ADMISSION + ART REPRESENTATION FEE',
      items: {
        create: [
          {
            description: 'UNIVERSITY ADMISSION PROCESSING FEE',
            quantity: 1,
            unitPrice: 550,
            amount: 550,
          },
          {
            description: 'ART TRIBUNAL SUBMISSION PREPARATION',
            quantity: 1,
            unitPrice: 1100,
            amount: 1100,
          },
        ],
      },
    },
  });

  // 17. Communication Logs & Audit Logs
  await prisma.communicationLog.createMany({
    data: [
      {
        studentId: s1.id,
        channel: 'EMAIL',
        direction: 'OUTBOUND',
        subject: 'RMIT FULL OFFER LETTER & DEPOSIT INSTRUCTIONS',
        summary: 'SENT FULL OFFER PDF AND TOKENIZED UPLOAD LINK TO DANIEL.',
        userId: komal.id,
      },
      {
        studentId: s2.id,
        channel: 'WHATSAPP',
        direction: 'INBOUND',
        subject: 'TRA JRE EMPLOYER SIGN-OFF',
        summary: 'SIMRAN CONFIRMED EMPLOYER SIGNED JRE LOGBOOK.',
        userId: gurgirat.id,
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        userId: admin.id,
        userName: 'ADMIN',
        action: 'CREATE',
        entity: 'System',
        details: 'INITIALIZED NEXGEN CRM SEED DATABASE WITH MELBOURNE & HYDERABAD BRANCHES.',
      },
      {
        userId: komal.id,
        userName: 'KOMAL',
        action: 'CONVERT',
        entity: 'Enquiry',
        entityId: s1.id,
        details: 'CONVERTED ENQUIRY DANIEL NGUYEN TO STUDENT NXG-2026-001.',
      },
    ],
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
