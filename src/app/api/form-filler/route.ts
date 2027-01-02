import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import {
  PDFDocument,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFRadioGroup,
  PDFName,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import { uploadBufferToStorage } from '@/lib/storage';
import { extractPdfTextAnchors, PdfTextAnchor } from '@/lib/pdfTextAnchors';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const CLAUDE_MODEL = 'claude-sonnet-4-6';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const students = await prisma.student.findMany({
    where: getBranchFilter(user),
    orderBy: { updatedAt: 'desc' },
    take: 150,
    select: {
      id: true,
      studentCode: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      passportNumber: true,
      collegeProvider: true,
      courseName: true,
    },
  });

  return NextResponse.json({ students });
}

function toWinAnsiSafe(input: string): string {
  return input
    .replace(/[✓✔☑]/g, 'X')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function toClaudeFileBlock(buffer: Buffer, mime: string, name: string): Anthropic.ContentBlockParam | null {
  const isPdf = mime === 'application/pdf' || name.toLowerCase().endsWith('.pdf');
  const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime);
  if (!isPdf && !isImage) return null;

  const base64 = buffer.toString('base64');
  if (isPdf) {
    return {
      type: 'document',
      source: { type: 'base64', media_type: 'application/pdf', data: base64 },
    };
  }
  return {
    type: 'image',
    source: {
      type: 'base64',
      media_type: mime as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
      data: base64,
    },
  };
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'ANTHROPIC_API_KEY is not configured in .env' }, { status: 400 });
  }

  try {
    const formData = await req.formData();
    const emptyForm = formData.get('emptyForm') as File | null;
    if (!emptyForm) {
      return NextResponse.json({ error: 'Please upload an empty PDF or image form.' }, { status: 400 });
    }

    const studentId = String(formData.get('studentId') || '').trim();
    const extraDetails = String(formData.get('extraDetails') || '').trim();
    const agencyName =
      String(formData.get('agencyName') || '').trim() ||
      'Nexgen Education & Migration Consultants';
    const agencyEmail =
      String(formData.get('agencyEmail') || '').trim() ||
      'admissions@nexgenconsultants.com.au';
    const agencyPhone =
      String(formData.get('agencyPhone') || '').trim() || '0416480501';
    const now = new Date();
    const fallbackDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    const declarationDate =
      String(formData.get('declarationDate') || '').trim() || fallbackDate;
    const useStudentNameAsSignature =
      String(formData.get('useStudentNameAsSignature') ?? 'true') !== 'false';
    const clientAnchorsRaw = String(formData.get('clientAnchors') || '').trim();
    const supportingDocs = formData
      .getAll('supportingDocs')
      .filter((f): f is File => f instanceof File)
      .slice(0, 10);

    let studentProfile: Record<string, unknown> | null = null;
    if (studentId) {
      const st = await prisma.student.findUnique({
        where: { id: studentId },
        include: {
          applications: {
            take: 1,
            orderBy: { updatedAt: 'desc' },
            include: { provider: true, course: true, intake: true },
          },
        },
      });
      if (st) {
        studentProfile = {
          studentCode: st.studentCode,
          firstName: st.firstName,
          lastName: st.lastName,
          fullName: `${st.firstName} ${st.lastName}`.trim(),
          email: st.email,
          phone: st.phone,
          whatsapp: st.whatsapp,
          dob: st.dob,
          gender: st.gender,
          maritalStatus: st.maritalStatus,
          nationality: st.nationality,
          passportNumber: st.passportNumber,
          passportExpiry: st.passportExpiry,
          abnNumber: st.abnNumber,
          usiNumber: st.usiNumber,
          streetAddress: st.streetAddress,
          city: st.city,
          state: st.state,
          postcode: st.postcode,
          emergencyContactName: st.emergencyContactName,
          emergencyContactPhone: st.emergencyContactPhone,
          emergencyContactRelation: st.emergencyContactRelation,
          highestQualification: st.highestQualification,
          englishTestType: st.englishTestType,
          overallScore: st.overallScore,
          listeningScore: st.listeningScore,
          readingScore: st.readingScore,
          writingScore: st.writingScore,
          speakingScore: st.speakingScore,
          currentVisa: st.currentVisa,
          visaExpiry: st.visaExpiry,
          collegeProvider: st.applications[0]?.provider?.name || st.collegeProvider,
          courseName: st.applications[0]?.course?.name || st.courseName,
          intake: st.applications[0]?.intake?.label || null,
        };
      }
    }

    const emptyBuffer = Buffer.from(await emptyForm.arrayBuffer());
    const isEmptyPdf =
      emptyForm.type === 'application/pdf' || emptyForm.name.toLowerCase().endsWith('.pdf');

    let pdfDoc: PDFDocument | null = null;
    let textAnchors: PdfTextAnchor[] = [];
    let acroFields: Array<{
      name: string;
      type: string;
      tooltip?: string;
      page?: number;
      xPct?: number;
      yPct?: number;
      options?: string[];
    }> = [];

    if (isEmptyPdf) {
      pdfDoc = await PDFDocument.load(emptyBuffer, { ignoreEncryption: true });
      if (clientAnchorsRaw) {
        try {
          const parsedAnchors = JSON.parse(clientAnchorsRaw);
          if (Array.isArray(parsedAnchors) && parsedAnchors.length > 0) {
            textAnchors = parsedAnchors;
          }
        } catch {
          // Fall back to server-side extraction
        }
      }
      if (textAnchors.length === 0) {
        try {
          textAnchors = extractPdfTextAnchors(pdfDoc);
        } catch {
          textAnchors = [];
        }
      }
      const form = pdfDoc.getForm();
      const pages = pdfDoc.getPages();
      acroFields = form.getFields().map((field) => {
        const name = field.getName();
        const tu = field.acroField.dict.get(PDFName.of('TU'));
        const tooltip = tu ? String(tu.toString()).replace(/^\(|\)$/g, '').trim() : undefined;

        let pageNum: number | undefined;
        let xPct: number | undefined;
        let yPct: number | undefined;
        try {
          const widget = field.acroField.getWidgets()[0];
          if (widget) {
            const rect = widget.getRectangle();
            const pRef = widget.P();
            const pIdx = pRef ? pages.findIndex((p) => p.ref === pRef) : -1;
            const targetPage = pIdx >= 0 ? pages[pIdx] : pages[0];
            if (targetPage) {
              const { width, height } = targetPage.getSize();
              pageNum = pIdx >= 0 ? pIdx + 1 : 1;
              xPct = Math.round((rect.x / width) * 100);
              yPct = Math.round(((height - rect.y - rect.height) / height) * 100);
            }
          }
        } catch {
          // Ignore widget geometry errors
        }

        const meta = {
          name,
          ...(tooltip ? { tooltip } : {}),
          ...(pageNum ? { page: pageNum, xPct, yPct } : {}),
        };
        if (field instanceof PDFCheckBox) return { ...meta, type: 'checkbox' };
        if (field instanceof PDFDropdown) {
          return { ...meta, type: 'dropdown', options: field.getOptions() };
        }
        if (field instanceof PDFRadioGroup) {
          return { ...meta, type: 'radio', options: field.getOptions() };
        }
        return { ...meta, type: 'text' };
      });
    }

    const contentBlocks: Anthropic.ContentBlockParam[] = [];
    const formBlock = toClaudeFileBlock(emptyBuffer, emptyForm.type || '', emptyForm.name);
    if (!formBlock) {
      return NextResponse.json({ error: 'Empty form must be a PDF, JPG, PNG, or WebP file.' }, { status: 400 });
    }
    contentBlocks.push(formBlock);

    for (const docFile of supportingDocs) {
      const buf = Buffer.from(await docFile.arrayBuffer());
      const block = toClaudeFileBlock(buf, docFile.type || '', docFile.name);
      if (block) contentBlocks.push(block);

      // Save supporting doc to student's Documents in Supabase/Storage when a CRM student is selected
      if (studentId) {
        try {
          const upperName = docFile.name.toUpperCase();
          const alreadyExists = await prisma.document.findFirst({
            where: { studentId, fileName: upperName },
            select: { id: true },
          });
          if (!alreadyExists) {
            const fileUrl = await uploadBufferToStorage({
              buffer: buf,
              fileName: docFile.name,
              mimeType: docFile.type || 'application/pdf',
            });
            await prisma.document.create({
              data: {
                studentId,
                category: upperName.includes('PASSPORT')
                  ? 'PASSPORT'
                  : upperName.includes('COE')
                  ? 'COE'
                  : upperName.includes('VISA')
                  ? 'VISA'
                  : 'OTHER',
                fileName: upperName,
                fileUrl,
                fileSize: buf.length,
                uploadedBy: user.name || 'FORM_AUTO_FILLER',
              },
            });
          }
        } catch {
          // Do not block form filling if storage save fails
        }
      }
    }

    const indexedAnchors = new Map<number, PdfTextAnchor>();
    const compactAnchors = textAnchors
      .slice(0, 340)
      .map((a, idx) => {
        const id = idx + 1;
        indexedAnchors.set(id, a);
        const col = a.xPct < 45 ? 'L' : 'R';
        return `#${id} P${a.page}[${col}] "${a.text}"`;
      })
      .join('\n');

    contentBlocks.push({
      type: 'text',
      text: `You are an expert Australian Education & Migration CRM Form Auto-Filler.
The FIRST attached document is the EMPTY FORM (${emptyForm.name}).
${supportingDocs.length > 0 ? `The remaining ${supportingDocs.length} attachment(s) are supporting client documents (Passport, IELTS/PTE, Transcripts, etc.).` : ''}

HIGHEST PRIORITY — USER-PROVIDED EXTRA DETAILS (MUST USE ALL OF THESE TO FILL THE FORM):
${extraDetails || 'None'}

ALWAYS-ON AGENCY & DEFAULT AUTO-FILL DETAILS (MUST USE FOR AGENT/AGENCY/COUNSELLOR SECTIONS & CONTACT DEFAULTS):
- Agency / Education Agent Name: ${agencyName}
- Agency / Admissions Email: ${agencyEmail} (Use for Agency Email / Agent Email / Counsellor Email, and also as fallback if Student Email is not provided in Student Profile/Docs)
- Agency / Contact Phone: ${agencyPhone} (Use for Agency Phone / Agent Contact No, and also as fallback if Student Phone is not provided in Student Profile/Docs)
- Address Rule: Use Student's Street Address / City / State / Postcode from CRM Student Profile, Supporting Docs, or Extra Details whenever Address is required.
- Date Rule: For ANY Today's Date / Declaration Date / Signature Date / Submission Date field (not DOB, Passport Expiry, Visa Expiry, or Course Start/End Date), ALWAYS auto-fill "${declarationDate}". Do NOT put Declaration/Signature Date in missingFields.
- Signature Rule: ${
        useStudentNameAsSignature
          ? "For ANY Student Signature / Applicant Signature / Declaration Signature field, ALWAYS fill the Student's Full Name (e.g. First Name + Last Name from CRM Profile or Supporting Docs). Do NOT put Signature in missingFields when the student's name is known."
          : 'Leave signature fields blank if no signature is provided.'
      }

CRM Student Profile:
${studentProfile ? JSON.stringify(studentProfile, null, 2) : 'None selected'}

${
  acroFields.length > 0
    ? `Detected Interactive PDF AcroForm Fields (${acroFields.length} total across all pages):
${JSON.stringify(acroFields)}

CRITICAL INSTRUCTIONS FOR INTERACTIVE PDF:
1. Read EVERY page of the PDF from Page 1 to the final page (Personal Details, Address, Emergency Contact, Passport/Visa, Education History, English/IELTS/PTE, Course/Intake Selection, OSHC, Agent Details, Declaration).
2. Every AcroForm field includes its "name", "tooltip" (if any), and exact location on the page ("page", "xPct" from left, "yPct" from top). Even if a field name is generic like "Text1" or "undefined_2", look at that exact (page, xPct, yPct) position on the PDF visually to see what label is next to it!
3. MANDATORY: Map EVERY value from User-Provided Extra Details (such as Email, Contact/Phone, Address, Street, Suburb, State, Course, etc.), Supporting Docs, Student Profile, Agency Defaults, Signature, and Date into "acroValues" AND "mappedFields". NEVER put a field in "missingFields" if the user already gave it!
4. HYBRID PDF RULE (VERY IMPORTANT): Many PDFs only have a few interactive AcroForm fields (e.g. ${acroFields.length} fields) while other lines/checkboxes on the form are FLAT underlines with NO AcroForm field. For EVERY field you put in "mappedFields" that does NOT correspond to one of the detected AcroForm fields above, you MUST ALSO output an entry in "placements" ({ "page": 1, "xPct": 28, "yPct": 22, "value": "Text or X" }) so we stamp it directly onto the PDF!
${
  textAnchors.length > 0
    ? `EXACT PDF LABEL ANCHORS (format: #<anchorId> P<page>[L/R column] "<label>"):
${compactAnchors}
ID-BASED PLACEMENT RULE (CRITICAL — ZERO COORDINATE GUESSING!):
- Do NOT guess xPct/yPct when a label is in the list above! Instead, output { "anchorId": <id>, "value": "<text>" } (and add "checkbox": true when placing "X" inside a checkbox next to that label).
- Our backend mathematically snaps your text to that exact label's baseline and column ([L]=left, [R]=right)!
- Match each value ONLY to its exact corresponding label (NEVER put Student/Participant Name into "Supervisor Name" or "Employer Name"; NEVER put a Date into a "Signature" box; NEVER put a Name into a Reference Number box; if a field has no value, put it in "missingFields" and leave it blank!).`
    : ''
}
5. In "missingFields", list ONLY fields that truly have no value anywhere.`
    : `Note: This PDF is a FLAT (non-interactive) form with NO AcroForm fields.
1. Read EVERY page of the PDF from Page 1 to the final page carefully.
2. MANDATORY: For EVERY blank line or checkbox where you have a value (from Student Profile, Agency Defaults, Date, Signature, Supporting Docs, or Extra Details), output an entry in "placements" with its exact position:
   - "page": 1-indexed page number (1, 2, 3...)
   - "xPct": 0-100 from LEFT edge, right where the blank underline starts (or inside the checkbox)
   - "yPct": 0-100 from TOP edge, sitting neatly on the underline (just above the line)
   - "value": text to stamp (for checkboxes like Mr., Male, Yes/No, Course, Checklist, use "X")
3. ALSO list each filled field in "mappedFields" so the user can review/edit them, and list truly blank required fields in "missingFields".
${
  textAnchors.length > 0
    ? `EXACT PDF LABEL ANCHORS (format: #<anchorId> P<page>[L/R column] "<label>"):
${compactAnchors}
ID-BASED PLACEMENT RULE (CRITICAL — ZERO COORDINATE GUESSING!):
- Do NOT guess xPct/yPct when a label is in the list above! Instead, output { "anchorId": <id>, "value": "<text>" } (and add "checkbox": true when placing "X" inside a checkbox next to that label).
- Our backend mathematically snaps your text to that exact label's baseline and column ([L]=left, [R]=right)!
- Match each value ONLY to its exact corresponding label (NEVER put Student/Participant Name into "Supervisor Name" or "Employer Name"; NEVER put a Date into a "Signature" box; NEVER put a Name into a Reference Number box; if a field has no value, put it in "missingFields" and leave it blank!).`
    : ''
}
4. Do NOT leave "placements" empty — every filled field MUST have a placement so it appears on the PDF!`
}

Return STRICT JSON only (no markdown fences):
{
  "formTitle": "Detected name of the form",
  "acroValues": { "exactAcroFieldName": "value or true/false for checkboxes" },
  "placements": [{ "anchorId": 18, "value": "Text" }, { "anchorId": 12, "value": "X", "checkbox": true }],
  "mappedFields": [
    { "label": "Human-readable form field label", "value": "Filled value" }
  ],
  "missingFields": ["Missing Field 1", "Missing Field 2"]
}`,
    });

    const client = new Anthropic({ apiKey });
    const msg = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 6144,
      messages: [{ role: 'user', content: contentBlocks }],
    });

    const rawText = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .replace(/```json\s*/gi, '')
      .replace(/```/g, '')
      .trim();
    const match = rawText.match(/\{[\s\S]*\}/);
    if (!match) {
      return NextResponse.json({ error: 'AI could not parse form fields.' }, { status: 500 });
    }

    let parsed: {
      formTitle?: string;
      acroValues?: Record<string, string | boolean>;
      placements?: Array<{
        anchorId?: number;
        checkbox?: boolean;
        page?: number;
        xPct?: number;
        yPct?: number;
        value: string;
      }>;
      mappedFields?: Array<{ label: string; value: string }>;
      missingFields?: string[];
    };
    try {
      parsed = JSON.parse(match[0]);
    } catch {
      return NextResponse.json(
        { error: 'Form had too many fields and AI response was truncated. Please try again.' },
        { status: 500 }
      );
    }

    let filledAcroCount = 0;
    let filledPdfBase64: string | null = null;
    let basePdfBase64: string | null = null;
    const normalizedPlacements: Array<{
      id: string;
      page: number;
      xPct: number;
      yPct: number;
      value: string;
      fontSize: number;
    }> = [];

    if (pdfDoc) {
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const filledAcroBoxes: Array<{ page: number; xPct: number; yPct: number }> = [];

      if (acroFields.length > 0) {
        const form = pdfDoc.getForm();
        const allFormFields = form.getFields();
        const pages = pdfDoc.getPages();
        const mergedAcroValues: Record<string, string | boolean> = { ...(parsed.acroValues || {}) };

        // Deterministic fallback: ensure Student Profile, Agency Defaults, Date, Signature & Extra Details never get missed
        const studentFullName = studentProfile ? String(studentProfile.fullName || '').trim() : '';
        for (const af of acroFields) {
          if (mergedAcroValues[af.name] !== undefined && mergedAcroValues[af.name] !== '') continue;
          const hay = `${af.name} ${af.tooltip || ''}`.toLowerCase();

          // 1. Signature -> Student Full Name
          if (useStudentNameAsSignature && studentFullName && (hay.includes('signature') || hay.includes('sign_'))) {
            mergedAcroValues[af.name] = studentFullName;
            continue;
          }

          // 2. Declaration / Today's Date
          if (
            (hay.includes('date') || hay.includes('dated')) &&
            !hay.includes('birth') &&
            !hay.includes('dob') &&
            !hay.includes('expir') &&
            !hay.includes('start') &&
            !hay.includes('end') &&
            !hay.includes('grant') &&
            !hay.includes('issue')
          ) {
            mergedAcroValues[af.name] = declarationDate;
            continue;
          }

          // 3. Agency / Agent fields
          if (hay.includes('agent') || hay.includes('agency') || hay.includes('representative') || hay.includes('counsellor')) {
            if (hay.includes('email')) {
              mergedAcroValues[af.name] = agencyEmail;
              continue;
            }
            if (hay.includes('phone') || hay.includes('mobile') || hay.includes('contact') || hay.includes('tel')) {
              mergedAcroValues[af.name] = agencyPhone;
              continue;
            }
            if (hay.includes('name') || hay.includes('company') || hay.includes('organisation')) {
              mergedAcroValues[af.name] = agencyName;
              continue;
            }
          }

          // 4. Student Profile fields
          if (studentProfile && !hay.includes('emergency')) {
            if (hay.includes('first') || hay.includes('given')) {
              if (studentProfile.firstName) { mergedAcroValues[af.name] = String(studentProfile.firstName); continue; }
            }
            if (hay.includes('last') || hay.includes('surname') || hay.includes('family')) {
              if (studentProfile.lastName) { mergedAcroValues[af.name] = String(studentProfile.lastName); continue; }
            }
            if (hay.includes('full name') || hay.includes('student name') || hay.includes('applicant name')) {
              if (studentFullName) { mergedAcroValues[af.name] = studentFullName; continue; }
            }
            if (hay.includes('email')) {
              mergedAcroValues[af.name] = String(studentProfile.email || agencyEmail);
              continue;
            }
            if (hay.includes('phone') || hay.includes('mobile') || hay.includes('contact') || hay.includes('tel')) {
              mergedAcroValues[af.name] = String(studentProfile.phone || agencyPhone);
              continue;
            }
            if (hay.includes('passport') && !hay.includes('expir') && studentProfile.passportNumber) {
              mergedAcroValues[af.name] = String(studentProfile.passportNumber);
              continue;
            }
            if (hay.includes('usi') && studentProfile.usiNumber) {
              mergedAcroValues[af.name] = String(studentProfile.usiNumber);
              continue;
            }
            if ((hay.includes('dob') || hay.includes('birth')) && !hay.includes('country') && !hay.includes('place') && studentProfile.dob) {
              mergedAcroValues[af.name] = String(studentProfile.dob);
              continue;
            }
            if ((hay.includes('nationality') || hay.includes('citizenship')) && studentProfile.nationality) {
              mergedAcroValues[af.name] = String(studentProfile.nationality);
              continue;
            }
            if ((hay.includes('street') || hay.includes('address')) && !hay.includes('email') && studentProfile.streetAddress) {
              mergedAcroValues[af.name] = String(studentProfile.streetAddress);
              continue;
            }
            if ((hay.includes('suburb') || hay.includes('city')) && studentProfile.city) {
              mergedAcroValues[af.name] = String(studentProfile.city);
              continue;
            }
            if (hay.includes('state') && studentProfile.state) {
              mergedAcroValues[af.name] = String(studentProfile.state);
              continue;
            }
            if ((hay.includes('postcode') || hay.includes('zip')) && studentProfile.postcode) {
              mergedAcroValues[af.name] = String(studentProfile.postcode);
              continue;
            }
            if (hay.includes('course') && studentProfile.courseName) {
              mergedAcroValues[af.name] = String(studentProfile.courseName);
              continue;
            }
            if ((hay.includes('provider') || hay.includes('college') || hay.includes('institution')) && studentProfile.collegeProvider) {
              mergedAcroValues[af.name] = String(studentProfile.collegeProvider);
              continue;
            }
          }
        }

        // Deterministic fallback: ensure Extra Details (email, phone, key:-value) never get missed
        if (extraDetails) {
          const emailMatch = extraDetails.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
          const phoneMatch = extraDetails.match(/(?:\+?\d[\d\s-]{7,}\d)/);
          const kvPairs = extraDetails
            .split(/\r?\n/)
            .map((line) => line.match(/^\s*([A-Za-z0-9 _/()-]+?)\s*[:=-]+\s*(.+?)\s*$/))
            .filter((m): m is RegExpMatchArray => Boolean(m));

          for (const af of acroFields) {
            if (mergedAcroValues[af.name] !== undefined && mergedAcroValues[af.name] !== '') continue;
            const hay = `${af.name} ${af.tooltip || ''}`.toLowerCase();
            if (emailMatch && hay.includes('email') && !hay.includes('emergency')) {
              mergedAcroValues[af.name] = emailMatch[0];
              continue;
            }
            if (
              phoneMatch &&
              (hay.includes('phone') || hay.includes('mobile') || hay.includes('contact')) &&
              !hay.includes('emergency')
            ) {
              mergedAcroValues[af.name] = phoneMatch[0].trim();
              continue;
            }
            for (const kv of kvPairs) {
              const k = kv[1].trim().toLowerCase();
              if (k.length >= 3 && hay.includes(k)) {
                mergedAcroValues[af.name] = kv[2].trim();
                break;
              }
            }
          }
        }

        for (const [fieldName, rawVal] of Object.entries(mergedAcroValues)) {
          if (rawVal === null || rawVal === undefined || rawVal === '') continue;
          const targetField =
            allFormFields.find((f) => f.getName() === fieldName) ||
            allFormFields.find(
              (f) => f.getName().trim().toLowerCase() === fieldName.trim().toLowerCase()
            );
          if (!targetField) continue;

          try {
            if (targetField instanceof PDFTextField) {
              const maxLen = targetField.getMaxLength();
              const safeVal = toWinAnsiSafe(String(rawVal));
              const textVal = maxLen ? safeVal.slice(0, maxLen) : safeVal;
              targetField.setText(textVal);
              filledAcroCount++;
            } else if (targetField instanceof PDFCheckBox) {
              if (
                rawVal === true ||
                String(rawVal).toLowerCase() === 'true' ||
                String(rawVal).toLowerCase() === 'yes'
              ) {
                targetField.check();
              } else {
                targetField.uncheck();
              }
              filledAcroCount++;
            } else if (targetField instanceof PDFDropdown || targetField instanceof PDFRadioGroup) {
              targetField.select(String(rawVal));
              filledAcroCount++;
            }
            // Record filled AcroForm widget box so flat placements never double-stamp on top of it
            const afMeta = acroFields.find((a) => a.name === targetField.getName());
            if (afMeta?.page && afMeta.xPct !== undefined && afMeta.yPct !== undefined) {
              filledAcroBoxes.push({ page: afMeta.page, xPct: afMeta.xPct, yPct: afMeta.yPct });
            }
          } catch {
            // Fallback: draw text directly at the widget rectangle if setText/select fails
            try {
              const widget = targetField.acroField.getWidgets()[0];
              if (widget) {
                const rect = widget.getRectangle();
                const pRef = widget.P();
                const pIdx = pRef ? pages.findIndex((p) => p.ref === pRef) : 0;
                const page = pages[pIdx >= 0 ? pIdx : 0];
                page?.drawText(String(rawVal).slice(0, 80), {
                  x: rect.x + 2,
                  y: rect.y + Math.max(2, (rect.height - 9) / 2),
                  size: 9,
                  font,
                  color: rgb(0.05, 0.09, 0.2),
                });
                filledAcroCount++;
              }
            } catch {
              // Ignore if widget cannot be drawn
            }
          }
        }
        try {
          form.updateFieldAppearances(font);
          form.flatten();
        } catch {
          // Ignore appearance/flatten errors on custom/complex widgets
        }
      }

      // Save AcroForm-filled base PDF (before flat placements) for the Interactive Visual Editor
      const baseBytes = await pdfDoc.save();
      basePdfBase64 = Buffer.from(baseBytes).toString('base64');

      // Stamp any flat/non-AcroForm placements directly onto the PDF pages (deduplicated against AcroForm & self-overlaps)
      if (Array.isArray(parsed.placements) && parsed.placements.length > 0) {
        const pages = pdfDoc.getPages();
        const usedAnchorIds = new Set<number>();
        const placedBoxes: Array<{ page: number; xPct: number; yPct: number }> = [];

        parsed.placements.forEach((p, idx) => {
          if (!p.value) return;
          const safeText = toWinAnsiSafe(String(p.value)).slice(0, 80);
          if (!safeText) return;

          const numericAnchorId = p.anchorId ? Number(p.anchorId) : 0;
          if (numericAnchorId && usedAnchorIds.has(numericAnchorId)) return;

          const anchor = numericAnchorId ? indexedAnchors.get(numericAnchorId) : undefined;
          const isCheckbox = Boolean(p.checkbox) || safeText === 'X';
          const pageNum = anchor
            ? Math.max(1, Math.min(pages.length, anchor.page))
            : Math.max(1, Math.min(pages.length, Number(p.page) || 1));
          const xPct = anchor
            ? isCheckbox
              ? Math.max(0.5, Number((anchor.xPct - 1.8).toFixed(1)))
              : Math.min(92, Number((anchor.endXPct + 1.2).toFixed(1)))
            : Math.max(0, Math.min(98, Number(p.xPct) || 0));
          const yPct = anchor
            ? Math.max(1, Math.min(98, anchor.yPct))
            : Math.max(0, Math.min(98, Number(p.yPct) || 0));

          // Skip if another placement or an already-filled AcroForm field occupies virtually the same spot
          const overlapsExisting =
            placedBoxes.some(
              (b) => b.page === pageNum && Math.abs(b.yPct - yPct) <= 1.2 && Math.abs(b.xPct - xPct) <= 4.0
            ) ||
            filledAcroBoxes.some(
              (b) => b.page === pageNum && Math.abs(b.yPct - yPct) <= 2.2 && Math.abs(b.xPct - xPct) <= 6.0
            );
          if (overlapsExisting) return;

          if (numericAnchorId) usedAnchorIds.add(numericAnchorId);
          placedBoxes.push({ page: pageNum, xPct, yPct });

          normalizedPlacements.push({
            id: `p-${idx}-${Date.now()}`,
            page: pageNum,
            xPct,
            yPct,
            value: safeText,
            fontSize: 10,
          });
          const page = pages[pageNum - 1];
          if (!page) return;
          const box = page.getCropBox() || page.getMediaBox();
          const x = Math.max(box.x + 10, Math.min(box.x + box.width - 40, box.x + (xPct / 100) * box.width));
          const y = Math.max(box.y + 15, Math.min(box.y + box.height - 15, box.y + box.height - (yPct / 100) * box.height));
          try {
            page.drawText(safeText, {
              x,
              y,
              size: 9,
              font,
              color: rgb(0.05, 0.09, 0.2),
            });
            filledAcroCount++;
          } catch {
            // Skip any placement that cannot be rendered
          }
        });
      }

      const pdfBytes = await pdfDoc.save();
      const outBuf = Buffer.from(pdfBytes);
      filledPdfBase64 = outBuf.toString('base64');

      // Also save the filled PDF to the selected student's Documents
      if (studentId) {
        try {
          const cleanBaseName = emptyForm.name.replace(/^(filled-)+/i, '').replace(/\.[^.]+$/, '');
          const outName = `filled-${cleanBaseName}.pdf`;
          const fileUrl = await uploadBufferToStorage({
            buffer: outBuf,
            fileName: outName,
            mimeType: 'application/pdf',
          });
          await prisma.document.create({
            data: {
              studentId,
              category: 'OTHER',
              fileName: outName.toUpperCase(),
              fileUrl,
              fileSize: outBuf.length,
              uploadedBy: user.name || 'FORM_AUTO_FILLER',
            },
          });
        } catch {
          // Do not block response if storage save fails
        }
      }
    }

    const inputTokens = msg.usage?.input_tokens || 0;
    const outputTokens = msg.usage?.output_tokens || 0;
    // Claude Sonnet 4.6: $3 / 1M input, $15 / 1M output
    const costUsd = Number(((inputTokens * 3 + outputTokens * 15) / 1_000_000).toFixed(4));

    // Deduplicate mappedFields by normalized label
    const seenLabels = new Set<string>();
    const dedupedMappedFields = (parsed.mappedFields || []).filter((f) => {
      const key = String(f.label || '').trim().toLowerCase();
      if (!key || seenLabels.has(key)) return false;
      seenLabels.add(key);
      return true;
    });

    const cleanFileName = `filled-${emptyForm.name.replace(/^(filled-)+/i, '').replace(/\.[^.]+$/, '')}.pdf`;

    return NextResponse.json({
      formTitle: parsed.formTitle || emptyForm.name,
      acroFieldCount: acroFields.length,
      filledAcroCount,
      mappedFields: dedupedMappedFields,
      missingFields: parsed.missingFields || [],
      placements: normalizedPlacements,
      basePdfBase64,
      filledPdfBase64,
      fileName: cleanFileName,
      usage: { inputTokens, outputTokens, costUsd },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Form auto-fill failed' },
      { status: 500 }
    );
  }
}
