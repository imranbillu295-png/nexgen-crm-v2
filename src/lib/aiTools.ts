import type Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@/lib/prisma';
import { canAccessFinancials, canEditRecord, getBranchFilter, type SessionUser } from '@/lib/rbac';

export const CRM_AGENT_TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_crm_overview',
    description:
      'Get live CRM summary counts for the user branch: active enquiries, students, pending CoEs, open tasks, migration cases, ART appeals, JRP cases, skills assessments, today appointments, and new WhatsApp queries.',
    input_schema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'list_pending_coes',
    description:
      'List all pending CoE records (both pending Application CoEs and Students with coeStatus=PENDING) with student name, studentCode, phone, college/provider, course, intake, offerStatus, tuitionStatus, and reference number.',
    input_schema: {
      type: 'object',
      properties: {
        limit: {
          type: 'number',
          description: 'Maximum number of records to return (default 25, max 50).',
        },
      },
    },
  },
  {
    name: 'search_students',
    description:
      'Search students by name, studentCode, phone, email, passport, course, or college/provider, or filter by coeStatus, paymentStatus, or visa expiring within N days.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search text (name, studentCode, phone, email, course, college).' },
        coeStatus: { type: 'string', description: 'Filter by coeStatus: PENDING, RECEIVED, or NA.' },
        paymentStatus: { type: 'string', description: 'Filter by paymentStatus: PAID, PENDING, or PARTIAL.' },
        visaExpiringWithinDays: {
          type: 'number',
          description: 'If set, return students whose visaExpiry is within this many days from today (including already expired in last 30 days).',
        },
        limit: { type: 'number', description: 'Max results (default 15, max 40).' },
      },
    },
  },
  {
    name: 'get_student_details',
    description:
      'Get complete 360-degree details for a specific student by studentId, studentCode, or name, including applications, visa records, migration/ART/JRP/skills cases, open tasks, and recent counselling notes.',
    input_schema: {
      type: 'object',
      properties: {
        studentId: { type: 'string', description: 'Exact student ID.' },
        studentCode: { type: 'string', description: 'Student code (e.g. NX-2026-001).' },
        name: { type: 'string', description: 'Student first/last name to look up.' },
      },
    },
  },
  {
    name: 'search_enquiries',
    description:
      'Search or list CRM enquiries/leads by name, phone, email, status, priority, or source.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search name, phone, email, or notes.' },
        status: { type: 'string', description: 'Filter by status (e.g. NEW, CONTACTED, QUALIFIED, etc.).' },
        priority: { type: 'string', description: 'Filter by priority: Low, Medium, High, Urgent.' },
        source: { type: 'string', description: 'Filter by source (e.g. Instagram, WhatsApp, Referral, Walk-in).' },
        limit: { type: 'number', description: 'Max results (default 15, max 40).' },
      },
    },
  },
  {
    name: 'list_tasks',
    description:
      'List CRM tasks (open, in-progress, done, or overdue) with due dates, priority, assigned staff, and linked student.',
    input_schema: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'OPEN, IN_PROGRESS, DONE, or NOT_DONE (default NOT_DONE).' },
        priority: { type: 'string', description: 'HIGH, MEDIUM, or LOW.' },
        overdueOnly: { type: 'boolean', description: 'Only return tasks whose dueDate is in the past.' },
        studentId: { type: 'string', description: 'Filter tasks for a specific studentId.' },
        limit: { type: 'number', description: 'Max results (default 20, max 40).' },
      },
    },
  },
  {
    name: 'list_cases',
    description:
      'List or search Migration, ART Appeal, TRA JRP, or Skills Assessment cases with stage, deadlines, and student info.',
    input_schema: {
      type: 'object',
      properties: {
        caseType: {
          type: 'string',
          enum: ['MIGRATION', 'ART', 'JRP', 'SKILLS'],
          description: 'Which case module to query.',
        },
        query: { type: 'string', description: 'Optional search by student name, ref number, visa subclass, or occupation.' },
        limit: { type: 'number', description: 'Max results (default 20, max 40).' },
      },
      required: ['caseType'],
    },
  },
  {
    name: 'list_appointments',
    description: 'List today or upcoming scheduled appointments.',
    input_schema: {
      type: 'object',
      properties: {
        range: { type: 'string', enum: ['TODAY', 'UPCOMING', 'ALL'], description: 'Default TODAY.' },
        limit: { type: 'number', description: 'Max results (default 20, max 40).' },
      },
    },
  },
  {
    name: 'create_task',
    description:
      'Create a new follow-up task in the CRM (optionally linked to a student). Use when the user asks to create a task or reminder.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short task title.' },
        description: { type: 'string', description: 'Detailed task notes.' },
        priority: { type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW'], description: 'Default MEDIUM.' },
        dueDate: { type: 'string', description: 'Due date in YYYY-MM-DD format (defaults to tomorrow).' },
        studentId: { type: 'string', description: 'Optional student ID to link the task to.' },
      },
      required: ['title'],
    },
  },
  {
    name: 'add_student_note',
    description: 'Add a counselling note to a specific student record.',
    input_schema: {
      type: 'object',
      properties: {
        studentId: { type: 'string', description: 'Student ID.' },
        content: { type: 'string', description: 'Note content.' },
      },
      required: ['studentId', 'content'],
    },
  },
  {
    name: 'update_task_status',
    description: 'Update the status of an existing task (OPEN, IN_PROGRESS, or DONE).',
    input_schema: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'Task ID.' },
        status: { type: 'string', enum: ['OPEN', 'IN_PROGRESS', 'DONE'] },
      },
      required: ['taskId', 'status'],
    },
  },
  {
    name: 'create_enquiry',
    description: 'Create a new lead/enquiry in the CRM.',
    input_schema: {
      type: 'object',
      properties: {
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        phone: { type: 'string' },
        email: { type: 'string' },
        interestedIn: {
          type: 'string',
          description: 'Admission | Migration | ART | JRP | Skills Assessment | General Enquiry | Other',
        },
        source: { type: 'string', description: 'Walk-in, Referral, WhatsApp, Instagram, etc.' },
        priority: { type: 'string', enum: ['Low', 'Medium', 'High', 'Urgent'] },
        notes: { type: 'string' },
      },
      required: ['firstName', 'phone'],
    },
  },
  {
    name: 'update_student',
    description: 'Update an existing student profile fields (phone, email, currentVisa, visaExpiry, coeStatus, collegeProvider, courseName, notes).',
    input_schema: {
      type: 'object',
      properties: {
        studentId: { type: 'string', description: 'Student ID (look up via search_students first if unknown).' },
        phone: { type: 'string' },
        email: { type: 'string' },
        currentVisa: { type: 'string' },
        visaExpiry: { type: 'string' },
        coeStatus: { type: 'string', enum: ['PENDING', 'RECEIVED', 'NA'] },
        collegeProvider: { type: 'string' },
        courseName: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['studentId'],
    },
  },
  {
    name: 'update_jrp_step',
    description: 'Update a TRA JRP student case step (PSA, EVR, JRWA, FSA), step statuses, and step dates (YYYY-MM-DD).',
    input_schema: {
      type: 'object',
      properties: {
        jrpId: { type: 'string', description: 'JRP Case ID (look up via list_cases caseType=JRP if unknown).' },
        currentStep: { type: 'string', enum: ['PSA', 'EVR', 'JRWA', 'FSA'] },
        psaStatus: { type: 'string' },
        psaDate: { type: 'string', description: 'YYYY-MM-DD' },
        jreStatus: { type: 'string', description: 'EVR status (Pending, Approved, Not Eligible, Not Submitted)' },
        evrDate: { type: 'string', description: 'YYYY-MM-DD' },
        jrwaStatus: { type: 'string' },
        jrwaDate: { type: 'string', description: 'YYYY-MM-DD' },
        jrfaStatus: { type: 'string', description: 'FSA status' },
        fsaDate: { type: 'string', description: 'YYYY-MM-DD' },
      },
      required: ['jrpId'],
    },
  },
  {
    name: 'create_appointment',
    description: 'Schedule a new CRM appointment for a client.',
    input_schema: {
      type: 'object',
      properties: {
        clientName: { type: 'string' },
        clientPhone: { type: 'string' },
        clientEmail: { type: 'string' },
        mode: { type: 'string', enum: ['IN_PERSON', 'PHONE', 'VIDEO'] },
        scheduledAt: { type: 'string', description: 'ISO date-time string, e.g. 2026-12-24T14:00' },
        staffName: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['clientName', 'clientPhone', 'scheduledAt'],
    },
  },
  {
    name: 'update_enquiry_status',
    description: 'Update an enquiry status, priority, or notes.',
    input_schema: {
      type: 'object',
      properties: {
        enquiryId: { type: 'string' },
        status: { type: 'string' },
        priority: { type: 'string', enum: ['Low', 'Medium', 'High', 'Urgent'] },
        notes: { type: 'string' },
      },
      required: ['enquiryId'],
    },
  },
  {
    name: 'update_migration_stage',
    description: 'Update a migration case stage or visa status.',
    input_schema: {
      type: 'object',
      properties: {
        migrationId: { type: 'string' },
        stage: { type: 'string' },
        visaStatus: { type: 'string' },
      },
      required: ['migrationId'],
    },
  },
];

function clampLimit(val: unknown, def = 20, max = 40): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return def;
  return Math.min(Math.floor(n), max);
}

export async function executeCrmTool(
  name: string,
  rawInput: Record<string, unknown>,
  user: SessionUser
): Promise<unknown> {
  const branchWhere = getBranchFilter(user);
  const studentRelationFilter =
    user.role === 'SUPER_ADMIN' || !user.branchId ? {} : { student: { branchId: user.branchId } };

  switch (name) {
    case 'get_crm_overview': {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

      const [
        activeEnquiries,
        students,
        pendingAppCoes,
        pendingStudentCoes,
        openTasks,
        migrations,
        arts,
        jrps,
        skills,
        todayAppointments,
        newWhatsappQueries,
      ] = await Promise.all([
        prisma.enquiry.count({
          where: {
            ...branchWhere,
            status: {
              notIn: [
                'CONVERTED_TO_ADMISSION',
                'CONVERTED_TO_MIGRATION',
                'CONVERTED_TO_ART',
                'CONVERTED_TO_JRP',
                'CONVERTED_TO_SKILLS',
              ],
            },
          },
        }),
        prisma.student.count({ where: branchWhere }),
        prisma.application.count({
          where: { coeStatus: { equals: 'PENDING', mode: 'insensitive' }, ...studentRelationFilter },
        }),
        prisma.student.count({
          where: { ...branchWhere, coeStatus: { equals: 'PENDING', mode: 'insensitive' } },
        }),
        prisma.task.count({ where: { ...branchWhere, status: { not: 'DONE' } } }),
        prisma.migrationCase.count({ where: branchWhere }),
        prisma.artCase.count({ where: studentRelationFilter }),
        prisma.jrpCase.count({ where: studentRelationFilter }),
        prisma.skillsAssessment.count({ where: studentRelationFilter }),
        prisma.appointment.count({ where: { ...branchWhere, scheduledAt: { gte: todayStart, lt: todayEnd } } }),
        prisma.whatsAppQuery.count({ where: { status: { in: ['NEW', 'IN_PROGRESS'] } } }),
      ]);

      return {
        branch: user.branchCode || 'ALL',
        activeEnquiries,
        students,
        pendingApplicationCoes: pendingAppCoes,
        pendingStudentCoes,
        openTasks,
        migrations,
        artAppeals: arts,
        jrpCases: jrps,
        skillsAssessments: skills,
        todayAppointments,
        openWhatsappQueries: newWhatsappQueries,
      };
    }

    case 'list_pending_coes': {
      const take = clampLimit(rawInput.limit, 25, 50);
      const [pendingApps, pendingStudents] = await Promise.all([
        prisma.application.findMany({
          where: {
            coeStatus: { equals: 'PENDING', mode: 'insensitive' },
            ...studentRelationFilter,
          },
          include: {
            student: {
              select: { id: true, studentCode: true, firstName: true, lastName: true, phone: true, email: true, currentVisa: true },
            },
            provider: { select: { name: true } },
            course: { select: { name: true } },
            intake: { select: { label: true, startDate: true } },
          },
          orderBy: { createdAt: 'desc' },
          take,
        }),
        prisma.student.findMany({
          where: {
            ...branchWhere,
            coeStatus: { equals: 'PENDING', mode: 'insensitive' },
          },
          select: {
            id: true,
            studentCode: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            collegeProvider: true,
            courseName: true,
            intakeLabel: true,
            offerStatus: true,
            paymentStatus: true,
            coeStatus: true,
            admissionStatus: true,
          },
          orderBy: { updatedAt: 'desc' },
          take,
        }),
      ]);

      return {
        pendingApplicationsCount: pendingApps.length,
        pendingApplications: pendingApps.map((a) => ({
          applicationId: a.id,
          studentId: a.student.id,
          studentCode: a.student.studentCode,
          studentName: `${a.student.firstName} ${a.student.lastName}`,
          phone: a.student.phone,
          provider: a.provider.name,
          course: a.course.name,
          intake: a.intake?.label || null,
          offerStatus: a.offerStatus,
          coeStatus: a.coeStatus,
          tuitionStatus: a.tuitionStatus,
          referenceNo: a.referenceNo,
        })),
        pendingStudentsCount: pendingStudents.length,
        pendingStudents: pendingStudents.map((s) => ({
          studentId: s.id,
          studentCode: s.studentCode,
          studentName: `${s.firstName} ${s.lastName}`,
          phone: s.phone,
          collegeProvider: s.collegeProvider,
          courseName: s.courseName,
          intakeLabel: s.intakeLabel,
          offerStatus: s.offerStatus,
          paymentStatus: s.paymentStatus,
          coeStatus: s.coeStatus,
          admissionStatus: s.admissionStatus,
        })),
      };
    }

    case 'search_students': {
      const take = clampLimit(rawInput.limit, 15, 40);
      const q = typeof rawInput.query === 'string' ? rawInput.query.trim() : '';
      const coeStatus = typeof rawInput.coeStatus === 'string' ? rawInput.coeStatus.trim() : '';
      const paymentStatus = typeof rawInput.paymentStatus === 'string' ? rawInput.paymentStatus.trim() : '';
      const expiringDays = Number(rawInput.visaExpiringWithinDays);

      const where: Record<string, unknown> = { ...branchWhere };
      if (q) {
        const tokens = q.split(/\s+/).filter(Boolean);
        where.AND = tokens.map((t) => ({
          OR: [
            { firstName: { contains: t, mode: 'insensitive' } },
            { lastName: { contains: t, mode: 'insensitive' } },
            { studentCode: { contains: t, mode: 'insensitive' } },
            { phone: { contains: t, mode: 'insensitive' } },
            { email: { contains: t, mode: 'insensitive' } },
            { passportNumber: { contains: t, mode: 'insensitive' } },
            { courseName: { contains: t, mode: 'insensitive' } },
            { collegeProvider: { contains: t, mode: 'insensitive' } },
          ],
        }));
      }
      if (coeStatus) where.coeStatus = { equals: coeStatus, mode: 'insensitive' };
      if (paymentStatus) where.paymentStatus = { equals: paymentStatus, mode: 'insensitive' };

      const students = await prisma.student.findMany({
        where,
        include: {
          branch: { select: { code: true } },
          applications: {
            include: {
              provider: { select: { name: true } },
              course: { select: { name: true } },
              intake: { select: { label: true } },
            },
          },
          visaRecords: { orderBy: { createdAt: 'desc' }, take: 2 },
        },
        orderBy: { updatedAt: 'desc' },
        take: Number.isFinite(expiringDays) && expiringDays > 0 ? 100 : take,
      });

      let filtered = students;
      if (Number.isFinite(expiringDays) && expiringDays > 0) {
        const now = Date.now();
        const minTs = now - 30 * 86400_000;
        const maxTs = now + expiringDays * 86400_000;
        filtered = students
          .filter((s) => {
            if (!s.visaExpiry) return false;
            const t = new Date(s.visaExpiry).getTime();
            return !isNaN(t) && t >= minTs && t <= maxTs;
          })
          .slice(0, take);
      }

      return {
        count: filtered.length,
        students: filtered.map((s) => ({
          id: s.id,
          studentCode: s.studentCode,
          name: `${s.firstName} ${s.lastName}`,
          phone: s.phone,
          email: s.email,
          branch: s.branch.code,
          currentVisa: s.currentVisa,
          visaExpiry: s.visaExpiry,
          onshoreStatus: s.onshoreStatus,
          collegeProvider: s.collegeProvider,
          courseName: s.courseName,
          intakeLabel: s.intakeLabel,
          coeStatus: s.coeStatus,
          paymentStatus: s.paymentStatus,
          admissionStatus: s.admissionStatus,
          applications: s.applications.map((a) => ({
            provider: a.provider.name,
            course: a.course.name,
            intake: a.intake?.label || null,
            offerStatus: a.offerStatus,
            coeStatus: a.coeStatus,
            tuitionStatus: a.tuitionStatus,
          })),
        })),
      };
    }

    case 'get_student_details': {
      const studentId = typeof rawInput.studentId === 'string' ? rawInput.studentId.trim() : '';
      const studentCode = typeof rawInput.studentCode === 'string' ? rawInput.studentCode.trim() : '';
      const name = typeof rawInput.name === 'string' ? rawInput.name.trim() : '';

      const where: Record<string, unknown> = { ...branchWhere };
      if (studentId) where.id = studentId;
      else if (studentCode) where.studentCode = { equals: studentCode, mode: 'insensitive' };
      else if (name) {
        const parts = name.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
          where.AND = [
            { firstName: { contains: parts[0], mode: 'insensitive' } },
            { lastName: { contains: parts.slice(1).join(' '), mode: 'insensitive' } },
          ];
        } else {
          where.OR = [
            { firstName: { contains: name, mode: 'insensitive' } },
            { lastName: { contains: name, mode: 'insensitive' } },
          ];
        }
      } else {
        return { error: 'Provide studentId, studentCode, or name.' };
      }

      const student = await prisma.student.findFirst({
        where,
        include: {
          branch: { select: { code: true, name: true } },
          counsellor: { select: { name: true } },
          applications: {
            include: {
              provider: { select: { name: true } },
              course: { select: { name: true } },
              intake: { select: { label: true, startDate: true } },
            },
          },
          visaRecords: { orderBy: { createdAt: 'desc' } },
          migrationCases: {
            select: { id: true, caseNumber: true, visaSubclass: true, visaStatus: true, stage: true, visaExpiryDate: true },
          },
          artCases: {
            select: { id: true, tribunalRef: true, visaRefused: true, stage: true, appealOutcome: true, submissionDeadline: true, hearingDate: true },
          },
          jrpCases: {
            select: { id: true, traRef: true, occupation: true, currentStep: true, candidateStatus: true, nextFollowUpDate: true },
          },
          skillsAssessments: {
            select: { id: true, occupation: true, authority: true, status: true, outcome: true },
          },
          tasks: {
            where: { status: { not: 'DONE' } },
            select: { id: true, title: true, priority: true, status: true, dueDate: true },
            orderBy: { dueDate: 'asc' },
          },
          counsellingNotes: { orderBy: { createdAt: 'desc' }, take: 5 },
          ...(canAccessFinancials(user)
            ? { invoices: { select: { invoiceNumber: true, status: true, totalAmount: true, paidAmount: true, dueDate: true } } }
            : {}),
        },
      });

      if (!student) return { error: 'Student not found in your branch.' };
      return student;
    }

    case 'search_enquiries': {
      const take = clampLimit(rawInput.limit, 15, 40);
      const q = typeof rawInput.query === 'string' ? rawInput.query.trim() : '';
      const status = typeof rawInput.status === 'string' ? rawInput.status.trim() : '';
      const priority = typeof rawInput.priority === 'string' ? rawInput.priority.trim() : '';
      const source = typeof rawInput.source === 'string' ? rawInput.source.trim() : '';

      const where: Record<string, unknown> = { ...branchWhere };
      if (q) {
        where.OR = [
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { notes: { contains: q, mode: 'insensitive' } },
        ];
      }
      if (status) where.status = { equals: status, mode: 'insensitive' };
      if (priority) where.priority = { equals: priority, mode: 'insensitive' };
      if (source) where.source = { equals: source, mode: 'insensitive' };

      const enquiries = await prisma.enquiry.findMany({
        where,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          source: true,
          status: true,
          priority: true,
          interestedIn: true,
          visaSubclass: true,
          aiScore: true,
          aiPriority: true,
          followUpDate: true,
          notes: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take,
      });
      return { count: enquiries.length, enquiries };
    }

    case 'list_tasks': {
      const take = clampLimit(rawInput.limit, 20, 40);
      const status = typeof rawInput.status === 'string' ? rawInput.status.trim().toUpperCase() : 'NOT_DONE';
      const priority = typeof rawInput.priority === 'string' ? rawInput.priority.trim().toUpperCase() : '';
      const overdueOnly = Boolean(rawInput.overdueOnly);
      const studentId = typeof rawInput.studentId === 'string' ? rawInput.studentId.trim() : '';

      const where: Record<string, unknown> = { ...branchWhere };
      if (status === 'NOT_DONE') where.status = { not: 'DONE' };
      else if (status) where.status = status;
      if (priority) where.priority = priority;
      if (studentId) where.studentId = studentId;
      if (overdueOnly) where.dueDate = { lt: new Date() };

      const tasks = await prisma.task.findMany({
        where,
        include: {
          student: { select: { id: true, studentCode: true, firstName: true, lastName: true, phone: true } },
          assignedTo: { select: { name: true } },
        },
        orderBy: { dueDate: 'asc' },
        take,
      });

      return {
        count: tasks.length,
        tasks: tasks.map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description,
          priority: t.priority,
          status: t.status,
          dueDate: t.dueDate,
          assignedTo: t.assignedTo?.name || null,
          student: t.student
            ? `${t.student.firstName} ${t.student.lastName} (${t.student.studentCode})`
            : null,
        })),
      };
    }

    case 'list_cases': {
      const take = clampLimit(rawInput.limit, 20, 40);
      const caseType = String(rawInput.caseType || '').toUpperCase();
      const q = typeof rawInput.query === 'string' ? rawInput.query.trim() : '';

      const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
      const tokenFilter = (extraFields: (t: string) => Record<string, unknown>[]) =>
        tokens.length > 0
          ? {
              AND: tokens.map((t) => ({
                OR: [
                  { firstName: { contains: t, mode: 'insensitive' } },
                  { lastName: { contains: t, mode: 'insensitive' } },
                  { student: { firstName: { contains: t, mode: 'insensitive' } } },
                  { student: { lastName: { contains: t, mode: 'insensitive' } } },
                  { student: { studentCode: { contains: t, mode: 'insensitive' } } },
                  ...extraFields(t),
                ],
              })),
            }
          : {};

      if (caseType === 'MIGRATION') {
        const cases = await prisma.migrationCase.findMany({
          where: {
            ...branchWhere,
            ...tokenFilter((t) => [
              { caseNumber: { contains: t, mode: 'insensitive' } },
              { visaSubclass: { contains: t, mode: 'insensitive' } },
            ]),
          },
          include: { student: { select: { studentCode: true, firstName: true, lastName: true, phone: true } } },
          orderBy: { updatedAt: 'desc' },
          take,
        });
        return { count: cases.length, cases };
      }

      if (caseType === 'ART') {
        const cases = await prisma.artCase.findMany({
          where: {
            ...studentRelationFilter,
            ...tokenFilter((t) => [
              { tribunalRef: { contains: t, mode: 'insensitive' } },
              { visaRefused: { contains: t, mode: 'insensitive' } },
            ]),
          },
          include: { student: { select: { studentCode: true, firstName: true, lastName: true, phone: true } } },
          orderBy: { updatedAt: 'desc' },
          take,
        });
        return { count: cases.length, cases };
      }

      if (caseType === 'JRP') {
        const cases = await prisma.jrpCase.findMany({
          where: {
            ...studentRelationFilter,
            ...tokenFilter((t) => [
              { traRef: { contains: t, mode: 'insensitive' } },
              { occupation: { contains: t, mode: 'insensitive' } },
            ]),
          },
          include: { student: { select: { studentCode: true, firstName: true, lastName: true, phone: true } } },
          orderBy: { updatedAt: 'desc' },
          take,
        });
        return { count: cases.length, cases };
      }

      if (caseType === 'SKILLS') {
        const cases = await prisma.skillsAssessment.findMany({
          where: {
            ...studentRelationFilter,
            ...tokenFilter((t) => [
              { occupation: { contains: t, mode: 'insensitive' } },
              { authority: { contains: t, mode: 'insensitive' } },
            ]),
          },
          include: { student: { select: { studentCode: true, firstName: true, lastName: true, phone: true } } },
          orderBy: { updatedAt: 'desc' },
          take,
        });
        return { count: cases.length, cases };
      }

      return { error: 'Invalid caseType. Use MIGRATION, ART, JRP, or SKILLS.' };
    }

    case 'list_appointments': {
      const take = clampLimit(rawInput.limit, 20, 40);
      const range = String(rawInput.range || 'TODAY').toUpperCase();
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

      const where: Record<string, unknown> = { ...branchWhere };
      if (range === 'TODAY') where.scheduledAt = { gte: todayStart, lt: todayEnd };
      else if (range === 'UPCOMING') where.scheduledAt = { gte: todayStart };

      const appointments = await prisma.appointment.findMany({
        where,
        orderBy: { scheduledAt: 'asc' },
        take,
      });
      return { count: appointments.length, appointments };
    }

    case 'create_task': {
      const title = typeof rawInput.title === 'string' ? rawInput.title.trim() : '';
      if (!title) return { error: 'Task title is required.' };

      const priority =
        rawInput.priority === 'HIGH' || rawInput.priority === 'LOW' ? rawInput.priority : 'MEDIUM';
      const dueStr = typeof rawInput.dueDate === 'string' ? rawInput.dueDate : '';
      const parsedDue = dueStr ? new Date(dueStr) : new Date(Date.now() + 86400_000);
      const dueDate = isNaN(parsedDue.getTime()) ? new Date(Date.now() + 86400_000) : parsedDue;

      let branchId = user.branchId;
      let studentId: string | undefined;
      if (typeof rawInput.studentId === 'string' && rawInput.studentId.trim()) {
        const student = await prisma.student.findUnique({
          where: { id: rawInput.studentId.trim() },
          select: { id: true, branchId: true },
        });
        if (!student || !canEditRecord(user, student.branchId)) {
          return { error: 'Student not found or permission denied for this branch.' };
        }
        studentId = student.id;
        branchId = student.branchId;
      }

      if (!branchId) {
        const firstBranch = await prisma.branch.findFirst({ select: { id: true } });
        if (!firstBranch) return { error: 'No branch found to assign task.' };
        branchId = firstBranch.id;
      }

      const task = await prisma.task.create({
        data: {
          title,
          description: typeof rawInput.description === 'string' ? rawInput.description : null,
          priority,
          dueDate,
          studentId: studentId || null,
          assignedToId: user.id,
          branchId,
        },
      });
      return { success: true, task };
    }

    case 'add_student_note': {
      const studentId = typeof rawInput.studentId === 'string' ? rawInput.studentId.trim() : '';
      const content = typeof rawInput.content === 'string' ? rawInput.content.trim() : '';
      if (!studentId || !content) return { error: 'studentId and content are required.' };

      const student = await prisma.student.findUnique({
        where: { id: studentId },
        select: { id: true, branchId: true, firstName: true, lastName: true },
      });
      if (!student || !canEditRecord(user, student.branchId)) {
        return { error: 'Student not found or permission denied.' };
      }

      const note = await prisma.counsellingNote.create({
        data: {
          studentId: student.id,
          author: user.name,
          content,
        },
      });
      return { success: true, studentName: `${student.firstName} ${student.lastName}`, note };
    }

    case 'update_task_status': {
      const taskId = typeof rawInput.taskId === 'string' ? rawInput.taskId.trim() : '';
      const status =
        rawInput.status === 'OPEN' || rawInput.status === 'IN_PROGRESS' || rawInput.status === 'DONE'
          ? rawInput.status
          : null;
      if (!taskId || !status) return { error: 'taskId and valid status are required.' };

      const existing = await prisma.task.findUnique({
        where: { id: taskId },
        select: { id: true, branchId: true },
      });
      if (!existing || !canEditRecord(user, existing.branchId)) {
        return { error: 'Task not found or permission denied.' };
      }

      const updated = await prisma.task.update({
        where: { id: taskId },
        data: { status },
      });
      return { success: true, task: updated };
    }

    case 'create_enquiry': {
      const firstName = typeof rawInput.firstName === 'string' ? rawInput.firstName.trim() : '';
      const phone = typeof rawInput.phone === 'string' ? rawInput.phone.trim() : '';
      if (!firstName || !phone) return { error: 'firstName and phone are required.' };

      const branchId =
        user.branchId || (await prisma.branch.findFirst({ select: { id: true } }))?.id;
      if (!branchId) return { error: 'No branch found.' };

      const created = await prisma.enquiry.create({
        data: {
          firstName,
          lastName: typeof rawInput.lastName === 'string' ? rawInput.lastName.trim() : '',
          phone,
          email: typeof rawInput.email === 'string' ? rawInput.email.trim().toLowerCase() : null,
          interestedIn:
            typeof rawInput.interestedIn === 'string' && rawInput.interestedIn.trim()
              ? rawInput.interestedIn.trim()
              : 'Admission',
          source:
            typeof rawInput.source === 'string' && rawInput.source.trim()
              ? rawInput.source.trim()
              : 'AI Agent',
          priority:
            typeof rawInput.priority === 'string' && rawInput.priority.trim()
              ? rawInput.priority.trim()
              : 'Medium',
          notes: typeof rawInput.notes === 'string' ? rawInput.notes.trim() : null,
          branchId,
          assignedToId: user.id,
        },
      });
      return { success: true, enquiry: { id: created.id, firstName: created.firstName, phone: created.phone } };
    }

    case 'update_student': {
      const studentId = typeof rawInput.studentId === 'string' ? rawInput.studentId.trim() : '';
      if (!studentId) return { error: 'studentId is required.' };
      const existing = await prisma.student.findUnique({
        where: { id: studentId },
        select: { id: true, branchId: true },
      });
      if (!existing || !canEditRecord(user, existing.branchId)) {
        return { error: 'Student not found or permission denied.' };
      }

      const updated = await prisma.student.update({
        where: { id: studentId },
        data: {
          ...(typeof rawInput.phone === 'string' ? { phone: rawInput.phone.trim() } : {}),
          ...(typeof rawInput.email === 'string' ? { email: rawInput.email.trim().toLowerCase() } : {}),
          ...(typeof rawInput.currentVisa === 'string' ? { currentVisa: rawInput.currentVisa.trim() } : {}),
          ...(typeof rawInput.visaExpiry === 'string' ? { visaExpiry: rawInput.visaExpiry.trim() } : {}),
          ...(typeof rawInput.coeStatus === 'string' ? { coeStatus: rawInput.coeStatus.trim() } : {}),
          ...(typeof rawInput.collegeProvider === 'string'
            ? { collegeProvider: rawInput.collegeProvider.trim() }
            : {}),
          ...(typeof rawInput.courseName === 'string' ? { courseName: rawInput.courseName.trim() } : {}),
          ...(typeof rawInput.notes === 'string' ? { notes: rawInput.notes.trim() } : {}),
        },
        select: { id: true, studentCode: true, firstName: true, lastName: true, coeStatus: true },
      });
      return { success: true, student: updated };
    }

    case 'update_jrp_step': {
      const jrpId = typeof rawInput.jrpId === 'string' ? rawInput.jrpId.trim() : '';
      if (!jrpId) return { error: 'jrpId is required.' };
      const today = new Date().toISOString().slice(0, 10);
      const updated = await prisma.jrpCase.update({
        where: { id: jrpId },
        data: {
          ...(typeof rawInput.currentStep === 'string' ? { currentStep: rawInput.currentStep } : {}),
          ...(typeof rawInput.psaStatus === 'string' ? { psaStatus: rawInput.psaStatus } : {}),
          ...(typeof rawInput.psaDate === 'string'
            ? { psaDate: rawInput.psaDate }
            : rawInput.psaStatus === 'Approved'
            ? { psaDate: today }
            : {}),
          ...(typeof rawInput.jreStatus === 'string' ? { jreStatus: rawInput.jreStatus } : {}),
          ...(typeof rawInput.evrDate === 'string'
            ? { evrDate: rawInput.evrDate }
            : rawInput.jreStatus === 'Approved'
            ? { evrDate: today }
            : {}),
          ...(typeof rawInput.jrwaStatus === 'string' ? { jrwaStatus: rawInput.jrwaStatus } : {}),
          ...(typeof rawInput.jrwaDate === 'string'
            ? { jrwaDate: rawInput.jrwaDate }
            : rawInput.jrwaStatus === 'Approved'
            ? { jrwaDate: today }
            : {}),
          ...(typeof rawInput.jrfaStatus === 'string' ? { jrfaStatus: rawInput.jrfaStatus } : {}),
          ...(typeof rawInput.fsaDate === 'string'
            ? { fsaDate: rawInput.fsaDate }
            : rawInput.jrfaStatus === 'Approved'
            ? { fsaDate: today }
            : {}),
        },
        select: {
          id: true,
          traRef: true,
          currentStep: true,
          psaStatus: true,
          psaDate: true,
          jreStatus: true,
          evrDate: true,
          jrwaStatus: true,
          jrwaDate: true,
          jrfaStatus: true,
          fsaDate: true,
        },
      });
      return { success: true, jrpCase: updated };
    }

    case 'create_appointment': {
      const clientName = typeof rawInput.clientName === 'string' ? rawInput.clientName.trim() : '';
      const clientPhone = typeof rawInput.clientPhone === 'string' ? rawInput.clientPhone.trim() : '';
      const scheduledStr = typeof rawInput.scheduledAt === 'string' ? rawInput.scheduledAt.trim() : '';
      if (!clientName || !clientPhone || !scheduledStr) {
        return { error: 'clientName, clientPhone, and scheduledAt are required.' };
      }
      const parsedDate = new Date(scheduledStr);
      if (isNaN(parsedDate.getTime())) return { error: 'Invalid scheduledAt date/time.' };

      const branchId =
        user.branchId || (await prisma.branch.findFirst({ select: { id: true } }))?.id;
      if (!branchId) return { error: 'No branch found.' };

      const created = await prisma.appointment.create({
        data: {
          clientName,
          clientPhone,
          clientEmail:
            typeof rawInput.clientEmail === 'string' ? rawInput.clientEmail.trim().toLowerCase() : null,
          mode: typeof rawInput.mode === 'string' ? rawInput.mode : 'IN_PERSON',
          scheduledAt: parsedDate,
          staffName:
            typeof rawInput.staffName === 'string' && rawInput.staffName.trim()
              ? rawInput.staffName.trim()
              : user.name,
          branchId,
        },
      });
      return { success: true, appointment: { id: created.id, clientName: created.clientName, scheduledAt: created.scheduledAt } };
    }

    case 'update_enquiry_status': {
      const enquiryId = typeof rawInput.enquiryId === 'string' ? rawInput.enquiryId.trim() : '';
      if (!enquiryId) return { error: 'enquiryId is required.' };
      const existing = await prisma.enquiry.findUnique({
        where: { id: enquiryId },
        select: { id: true, branchId: true },
      });
      if (!existing || !canEditRecord(user, existing.branchId)) {
        return { error: 'Enquiry not found or permission denied.' };
      }
      const updated = await prisma.enquiry.update({
        where: { id: enquiryId },
        data: {
          ...(typeof rawInput.status === 'string' ? { status: rawInput.status.trim() } : {}),
          ...(typeof rawInput.priority === 'string' ? { priority: rawInput.priority.trim() } : {}),
          ...(typeof rawInput.notes === 'string' ? { notes: rawInput.notes.trim() } : {}),
        },
        select: { id: true, firstName: true, lastName: true, status: true, priority: true },
      });
      return { success: true, enquiry: updated };
    }

    case 'update_migration_stage': {
      const migrationId = typeof rawInput.migrationId === 'string' ? rawInput.migrationId.trim() : '';
      if (!migrationId) return { error: 'migrationId is required.' };
      const existing = await prisma.migrationCase.findUnique({
        where: { id: migrationId },
        select: { id: true, branchId: true },
      });
      if (!existing || !canEditRecord(user, existing.branchId)) {
        return { error: 'Migration case not found or permission denied.' };
      }
      const updated = await prisma.migrationCase.update({
        where: { id: migrationId },
        data: {
          ...(typeof rawInput.stage === 'string' ? { stage: rawInput.stage.trim() } : {}),
          ...(typeof rawInput.visaStatus === 'string' ? { visaStatus: rawInput.visaStatus.trim() } : {}),
        },
        select: { id: true, caseNumber: true, stage: true, visaStatus: true },
      });
      return { success: true, migrationCase: updated };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}
