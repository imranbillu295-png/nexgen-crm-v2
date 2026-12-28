import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import {
  PDFDocument,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFRadioGroup,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';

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
    const supportingDocs = formData
      .getAll('supportingDocs')
      .filter((f): f is File => f instanceof File)
      .slice(0, 4);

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
    let acroFields: Array<{ name: string; type: string; options?: string[] }> = [];

    if (isEmptyPdf) {
      pdfDoc = await PDFDocument.load(emptyBuffer, { ignoreEncryption: true });
      const form = pdfDoc.getForm();
      acroFields = form.getFields().map((field) => {
        const name = field.getName();
        if (field instanceof PDFCheckBox) return { name, type: 'checkbox' };
        if (field instanceof PDFDropdown) return { name, type: 'dropdown', options: field.getOptions() };
        if (field instanceof PDFRadioGroup) return { name, type: 'radio', options: field.getOptions() };
        return { name, type: 'text' };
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
    }

    contentBlocks.push({
      type: 'text',
      text: `You are an expert Australian Education & Migration CRM Form Auto-Filler.
The FIRST attached document is the EMPTY FORM (${emptyForm.name}).
${supportingDocs.length > 0 ? `The remaining ${supportingDocs.length} attachment(s) are supporting client documents (Passport, IELTS/PTE, Transcripts, etc.).` : ''}

CRM Student Profile:
${studentProfile ? JSON.stringify(studentProfile, null, 2) : 'None selected'}

Extra Pasted Details:
${extraDetails || 'None'}

${
  acroFields.length > 0
    ? `Detected Fillable PDF AcroForm Fields (${acroFields.length}):
${JSON.stringify(acroFields)}`
    : 'Note: This form does not have interactive AcroForm fields (flat/scanned form). Extract every blank question/field from the form and fill it using the student details.'
}

Return STRICT JSON only (no markdown fences). To keep JSON compact, ONLY include fields where you have a real value (skip empty/unknown fields):
{
  "formTitle": "Detected name of the form",
  "acroValues": { "exactAcroFieldName": "value or true/false for checkboxes" },
  "mappedFields": [
    { "label": "Human-readable form field label", "value": "Filled value" }
  ]
}`,
    });

    const client = new Anthropic({ apiKey });
    const msg = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 8192,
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
      mappedFields?: Array<{ label: string; value: string }>;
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

    if (pdfDoc) {
      if (acroFields.length > 0 && parsed.acroValues) {
        const form = pdfDoc.getForm();
        for (const [fieldName, rawVal] of Object.entries(parsed.acroValues)) {
          if (rawVal === null || rawVal === undefined || rawVal === '') continue;
          try {
            const field = form.getField(fieldName);
            if (field instanceof PDFTextField) {
              field.setText(String(rawVal));
              filledAcroCount++;
            } else if (field instanceof PDFCheckBox) {
              if (rawVal === true || String(rawVal).toLowerCase() === 'true' || String(rawVal).toLowerCase() === 'yes') {
                field.check();
              } else {
                field.uncheck();
              }
              filledAcroCount++;
            } else if (field instanceof PDFDropdown || field instanceof PDFRadioGroup) {
              field.select(String(rawVal));
              filledAcroCount++;
            }
          } catch {
            // Skip mismatched field names or invalid options
          }
        }
      }

      // If flat PDF (or 0 AcroForm fields filled), append a clean Auto-Filled Form Summary page
      if (filledAcroCount === 0 && Array.isArray(parsed.mappedFields) && parsed.mappedFields.length > 0) {
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        let page = pdfDoc.addPage([595, 842]);
        let y = 795;

        page.drawText('NEXGEN CRM — AUTO-FILLED FORM DATA', {
          x: 45,
          y,
          size: 13,
          font: fontBold,
          color: rgb(0.06, 0.09, 0.16),
        });
        y -= 18;
        page.drawText(`Form: ${parsed.formTitle || emptyForm.name}`, {
          x: 45,
          y,
          size: 10,
          font,
          color: rgb(0.3, 0.35, 0.42),
        });
        y -= 24;

        for (const item of parsed.mappedFields) {
          if (!item.value) continue;
          if (y < 60) {
            page = pdfDoc.addPage([595, 842]);
            y = 795;
          }
          page.drawText(`${item.label}:`, {
            x: 45,
            y,
            size: 9.5,
            font: fontBold,
            color: rgb(0.1, 0.15, 0.22),
          });
          page.drawText(String(item.value).slice(0, 85), {
            x: 235,
            y,
            size: 9.5,
            font,
            color: rgb(0.05, 0.05, 0.05),
          });
          y -= 18;
        }
      }

      const pdfBytes = await pdfDoc.save();
      filledPdfBase64 = Buffer.from(pdfBytes).toString('base64');
    }

    return NextResponse.json({
      formTitle: parsed.formTitle || emptyForm.name,
      acroFieldCount: acroFields.length,
      filledAcroCount,
      mappedFields: parsed.mappedFields || [],
      filledPdfBase64,
      fileName: `filled-${emptyForm.name.replace(/\.[^.]+$/, '')}.pdf`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Form auto-fill failed' },
      { status: 500 }
    );
  }
}
