import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@/lib/prisma';
import { toTitleCase, toLowerEmail } from '@/lib/format';
import { uploadBufferToStorage } from '@/lib/storage';
import {
  extractDriveUrls,
  fetchFilesFromUrl,
  type DownloadedIntakeFile,
} from '@/lib/driveIntake';

const CLAUDE_MODEL = 'claude-sonnet-4-6';

export interface IntakeExtraction {
  firstName?: string | null;
  lastName?: string | null;
  dob?: string | null;
  gender?: string | null;
  maritalStatus?: string | null;
  nationality?: string | null;
  passportNumber?: string | null;
  passportExpiry?: string | null;
  email?: string | null;
  phone?: string | null;
  streetAddress?: string | null;
  suburb?: string | null;
  state?: string | null;
  postcode?: string | null;
  currentVisa?: string | null;
  highestQualification?: string | null;
  englishTestType?: string | null;
  overallScore?: string | null;
  collegeProvider?: string | null;
  courseName?: string | null;
  intakeLabel?: string | null;
  coeNumber?: string | null;
  coeDate?: string | null;
  documentCategories?: Array<{ fileName: string; category: string }>;
  summary?: string | null;
}

export interface ProcessAdmissionIntakeParams {
  files?: DownloadedIntakeFile[];
  driveUrls?: string[];
  emailFrom?: string | null;
  emailSubject?: string | null;
  emailBody?: string | null;
  branchId?: string | null;
  userId?: string | null;
  userName?: string | null;
}

function classifyFallbackCategory(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.includes('passport')) return 'PASSPORT';
  if (lower.includes('coe')) return 'COE';
  if (lower.includes('visa') || lower.includes('vevo')) return 'VISA';
  if (
    lower.includes('transcript') ||
    lower.includes('marksheet') ||
    lower.includes('degree') ||
    lower.includes('ielts') ||
    lower.includes('pte')
  ) {
    return 'TRANSCRIPT';
  }
  return 'OTHER';
}

function isSupportedFile(file: DownloadedIntakeFile): boolean {
  const mime = file.mimeType.toLowerCase();
  const name = file.fileName.toLowerCase();
  return (
    mime === 'application/pdf' ||
    name.endsWith('.pdf') ||
    ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)
  );
}

async function extractAdmissionFromDocs(
  files: DownloadedIntakeFile[],
  emailContext: { from?: string | null; subject?: string | null; body?: string | null }
): Promise<IntakeExtraction> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not configured on the server.');
  }

  const client = new Anthropic({ apiKey });
  const contentBlocks: Anthropic.ContentBlockParam[] = [];
  const analyzedNames: string[] = [];

  for (const file of files.filter(isSupportedFile).slice(0, 8)) {
    const base64 = file.buffer.toString('base64');
    const mime = file.mimeType.toLowerCase();
    const isPdf = mime === 'application/pdf' || file.fileName.toLowerCase().endsWith('.pdf');

    contentBlocks.push(
      isPdf
        ? {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: base64 },
          }
        : {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mime as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
              data: base64,
            },
          }
    );
    analyzedNames.push(file.fileName);
  }

  contentBlocks.push({
    type: 'text',
    text: `You are an Australian Education & Migration CRM Admission Intake Agent.
Extract all Student and Admission Application fields from the attached ${analyzedNames.length} document(s) (${analyzedNames.join(', ') || 'none'}) and the email context below.
Email From: ${emailContext.from || 'N/A'}
Email Subject: ${emailContext.subject || 'N/A'}
Email Body:
${(emailContext.body || '').slice(0, 3000)}

Return STRICT JSON only (use null if not visible; format dates as YYYY-MM-DD; state as AU abbreviation VIC/NSW/QLD/SA/WA/TAS/ACT/NT if Australian):
{
  "firstName": string|null,
  "lastName": string|null,
  "dob": string|null,
  "gender": "Male"|"Female"|"Other"|null,
  "maritalStatus": "Single"|"Married"|"De Facto"|null,
  "nationality": string|null,
  "passportNumber": string|null,
  "passportExpiry": string|null,
  "email": string|null,
  "phone": string|null,
  "streetAddress": string|null,
  "suburb": string|null,
  "state": string|null,
  "postcode": string|null,
  "currentVisa": string|null,
  "highestQualification": string|null,
  "englishTestType": "IELTS"|"PTE"|"TOEFL"|"OET"|null,
  "overallScore": string|null,
  "collegeProvider": string|null,
  "courseName": string|null,
  "intakeLabel": string|null,
  "coeNumber": string|null,
  "coeDate": string|null,
  "documentCategories": [{ "fileName": string, "category": "PASSPORT"|"COE"|"TRANSCRIPT"|"VISA"|"OTHER" }],
  "summary": "1-sentence summary of the admission intake"
}`,
  });

  const msg = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 1200,
    messages: [{ role: 'user', content: contentBlocks }],
  });

  const text = msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return {};
  return JSON.parse(match[0]) as IntakeExtraction;
}

/**
 * Downloads documents from Drive URLs, extracts fields with AI, stores files,
 * and creates or updates a Student + Admission Application for counsellor review.
 */
export async function processAdmissionIntake(params: ProcessAdmissionIntakeParams) {
  const urls = Array.from(
    new Set([
      ...(params.driveUrls || []).map((u) => u.trim()).filter(Boolean),
      ...extractDriveUrls(params.emailBody || ''),
    ])
  );

  const downloadedFromUrls: DownloadedIntakeFile[] = [];
  for (const url of urls.slice(0, 6)) {
    try {
      const fetched = await fetchFilesFromUrl(url);
      downloadedFromUrls.push(...fetched);
    } catch {
      // Continue processing remaining files/URLs if one URL fails
    }
  }

  const allFiles = [...(params.files || []), ...downloadedFromUrls];
  if (allFiles.length === 0 && !params.emailBody?.trim()) {
    throw new Error('No readable PDF/image documents or email details were found.');
  }

  const extracted = await extractAdmissionFromDocs(allFiles, {
    from: params.emailFrom,
    subject: params.emailSubject,
    body: params.emailBody,
  });

  const branchId = params.branchId || (await prisma.branch.findFirst())?.id;
  if (!branchId) throw new Error('No branch configured in CRM.');

  const resolvedEmail = toLowerEmail(extracted.email || params.emailFrom || null);
  const resolvedPassport = extracted.passportNumber
    ? String(extracted.passportNumber).trim().toUpperCase()
    : null;

  // Match existing student by passport or email to avoid duplicates
  let student =
    (resolvedPassport
      ? await prisma.student.findFirst({ where: { passportNumber: resolvedPassport } })
      : null) ||
    (resolvedEmail
      ? await prisma.student.findFirst({ where: { email: resolvedEmail } })
      : null);

  if (!student) {
    const sCount = await prisma.student.count();
    const firstName = toTitleCase(extracted.firstName || 'Pending');
    const lastName = toTitleCase(extracted.lastName || 'Applicant');
    student = await prisma.student.create({
      data: {
        studentCode: `NXG-2026-${String(sCount + 1).padStart(3, '0')}`,
        firstName,
        lastName,
        email: resolvedEmail,
        phone: String(extracted.phone || 'Pending'),
        dob: extracted.dob || null,
        gender: extracted.gender || null,
        maritalStatus: extracted.maritalStatus || null,
        nationality: extracted.nationality ? toTitleCase(extracted.nationality) : null,
        passportNumber: resolvedPassport,
        passportExpiry: extracted.passportExpiry || null,
        streetAddress: extracted.streetAddress ? toTitleCase(extracted.streetAddress) : null,
        city: extracted.suburb ? toTitleCase(extracted.suburb) : null,
        state: extracted.state || null,
        postcode: extracted.postcode || null,
        currentVisa: extracted.currentVisa || null,
        highestQualification: extracted.highestQualification || null,
        englishTestType: extracted.englishTestType || null,
        overallScore: extracted.overallScore || null,
        collegeProvider: extracted.collegeProvider || null,
        courseName: extracted.courseName || null,
        coeNumber: extracted.coeNumber ? String(extracted.coeNumber).toUpperCase() : null,
        coeDate: extracted.coeDate || null,
        coeStatus: extracted.coeNumber ? 'RECEIVED' : 'PENDING',
        branchId,
        counsellorId: params.userId || null,
      },
    });
  } else {
    student = await prisma.student.update({
      where: { id: student.id },
      data: {
        ...(extracted.dob && !student.dob ? { dob: extracted.dob } : {}),
        ...(extracted.nationality && !student.nationality
          ? { nationality: toTitleCase(extracted.nationality) }
          : {}),
        ...(resolvedPassport && !student.passportNumber
          ? { passportNumber: resolvedPassport }
          : {}),
        ...(extracted.passportExpiry && !student.passportExpiry
          ? { passportExpiry: extracted.passportExpiry }
          : {}),
        ...(extracted.phone && (!student.phone || student.phone === 'Pending')
          ? { phone: extracted.phone }
          : {}),
        ...(extracted.highestQualification && !student.highestQualification
          ? { highestQualification: extracted.highestQualification }
          : {}),
        ...(extracted.englishTestType && !student.englishTestType
          ? { englishTestType: extracted.englishTestType }
          : {}),
        ...(extracted.overallScore && !student.overallScore
          ? { overallScore: extracted.overallScore }
          : {}),
      },
    });
  }

  // Upload and attach all documents to the student
  const catMap = new Map(
    (extracted.documentCategories || []).map((c) => [c.fileName.toLowerCase(), c.category])
  );
  const savedDocuments = [];
  for (const file of allFiles) {
    const fileUrl = await uploadBufferToStorage({
      buffer: file.buffer,
      fileName: file.fileName,
      mimeType: file.mimeType,
    });
    const category =
      catMap.get(file.fileName.toLowerCase()) || classifyFallbackCategory(file.fileName);
    const doc = await prisma.document.create({
      data: {
        studentId: student.id,
        category,
        fileName: file.fileName.toUpperCase(),
        fileUrl,
        fileSize: file.buffer.length,
        uploadedBy: params.userName || 'EMAIL_DRIVE_AUTO_INTAKE',
      },
    });
    savedDocuments.push(doc);
  }

  // Create Admission Application linked to Provider / Course / Intake
  const providerName = extracted.collegeProvider?.trim() || 'Pending Review Provider';
  const courseName = extracted.courseName?.trim() || 'Pending Review Course';

  let provider = await prisma.provider.findFirst({
    where: { name: { equals: providerName, mode: 'insensitive' } },
  });
  if (!provider) {
    provider = await prisma.provider.create({
      data: { name: providerName, city: 'Melbourne', state: extracted.state || 'VIC' },
    });
  }

  let course = await prisma.course.findFirst({
    where: { providerId: provider.id, name: { equals: courseName, mode: 'insensitive' } },
  });
  if (!course) {
    course = await prisma.course.create({
      data: {
        providerId: provider.id,
        name: courseName,
        level: 'Diploma',
        durationWks: 52,
        tuitionFee: 0,
      },
    });
  }

  let intakeId: string | null = null;
  const intakeLabel = extracted.intakeLabel?.trim();
  if (intakeLabel) {
    let intake = await prisma.intake.findFirst({
      where: { courseId: course.id, label: { equals: intakeLabel, mode: 'insensitive' } },
    });
    if (!intake) {
      intake = await prisma.intake.create({
        data: {
          courseId: course.id,
          label: intakeLabel.toUpperCase(),
          startDate: new Date().toISOString().slice(0, 10),
        },
      });
    }
    intakeId = intake.id;
  }

  const application = await prisma.application.create({
    data: {
      studentId: student.id,
      providerId: provider.id,
      courseId: course.id,
      intakeId,
      offerStatus: 'APPLIED',
      coeStatus: extracted.coeNumber ? 'RECEIVED' : 'PENDING',
      coeDate: extracted.coeDate || null,
      referenceNo: extracted.coeNumber ? String(extracted.coeNumber).toUpperCase() : null,
      driveLink: urls[0] || null,
      processedBy: params.userName || 'AI Auto-Intake',
      remarks: `AI Auto-Filled from Email/Drive — Needs Review. ${extracted.summary || ''}`.trim(),
    },
    include: { student: true, provider: true, course: true, intake: true },
  });

  await prisma.communicationLog.create({
    data: {
      studentId: student.id,
      channel: 'EMAIL',
      direction: 'INBOUND',
      subject: params.emailSubject || 'Admission Documents Intake (Email / Drive)',
      summary: `Auto-processed ${savedDocuments.length} document(s). ${extracted.summary || ''}`.trim(),
      userId: params.userId || null,
    },
  });

  await prisma.task.create({
    data: {
      title: `Review AI Auto-Filled Admission: ${student.firstName} ${student.lastName}`,
      description: `Auto-filled from Email/Drive with ${savedDocuments.length} document(s). Provider: ${provider.name}, Course: ${course.name}. Please verify details.`,
      priority: 'HIGH',
      status: 'OPEN',
      dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      branchId,
      studentId: student.id,
      assignedToId: params.userId || null,
    },
  });

  return {
    student,
    application,
    documentsCount: savedDocuments.length,
    driveUrlsProcessed: urls,
    extracted,
  };
}
