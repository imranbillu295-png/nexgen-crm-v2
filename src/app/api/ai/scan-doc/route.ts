import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import Anthropic from '@anthropic-ai/sdk';
import {
  uploadBufferToStorage,
  inferDocCategory,
  saveScannedDocsToStudent,
  type ScannedUploadedDoc,
} from '@/lib/storage';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const CLAUDE_MODEL = 'claude-sonnet-4-6';

export interface AutoFillEducationItem {
  qualification: string;
  institution: string;
  graduationYear: string;
}

export interface AutoFillFields {
  detectedDocs?: string[];
  firstName?: string | null;
  lastName?: string | null;
  dob?: string | null;
  gender?: string | null;
  maritalStatus?: string | null;
  nationality?: string | null;
  passportNumber?: string | null;
  passportCountry?: string | null;
  passportExpiry?: string | null;
  abnNumber?: string | null;
  usiNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  streetAddress?: string | null;
  suburb?: string | null;
  state?: string | null;
  postcode?: string | null;
  currentVisa?: string | null;
  visaGrantDate?: string | null;
  visaExpiry?: string | null;
  trnNumber?: string | null;
  highestQualification?: string | null;
  institution?: string | null;
  graduationYear?: string | null;
  educations?: AutoFillEducationItem[];
  englishTestType?: string | null;
  overallScore?: string | null;
  listeningScore?: string | null;
  readingScore?: string | null;
  writingScore?: string | null;
  speakingScore?: string | null;
  englishTestDate?: string | null;
  collegeProvider?: string | null;
  courseName?: string | null;
  campusLocation?: string | null;
  intakeLabel?: string | null;
  courseStartDate?: string | null;
  courseEndDate?: string | null;
  coeNumber?: string | null;
  coeDate?: string | null;
  tuitionFee?: string | null;
  initialDeposit?: string | null;
  occupation?: string | null;
  anzscoCode?: string | null;
  employer?: string | null;
  employerAbn?: string | null;
  jobStartDate?: string | null;
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'ANTHROPIC_API_KEY is not configured on the server.' },
      { status: 400 }
    );
  }

  const formData = await req.formData();
  const studentId = String(formData.get('studentId') || '').trim();
  const files = formData.getAll('files').filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: 'Please select or drop at least one image or PDF document.' }, { status: 400 });
  }

  const client = new Anthropic({ apiKey });
  const contentBlocks: Anthropic.ContentBlockParam[] = [];
  const fileNames: string[] = [];
  const uploadedDocs: ScannedUploadedDoc[] = [];

  for (const file of files.slice(0, 8)) {
    const ab = await file.arrayBuffer();
    const buf = Buffer.from(ab);
    const base64 = buf.toString('base64');
    const mime = file.type || '';
    const isPdf = mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime);

    if (isImage) {
      contentBlocks.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: mime as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
          data: base64,
        },
      });
      fileNames.push(file.name);
    } else if (isPdf) {
      contentBlocks.push({
        type: 'document',
        source: {
          type: 'base64',
          media_type: 'application/pdf',
          data: base64,
        },
      });
      fileNames.push(file.name);
    }

    if (isImage || isPdf) {
      try {
        const fileUrl = await uploadBufferToStorage({
          buffer: buf,
          fileName: file.name,
          mimeType: mime || (isPdf ? 'application/pdf' : 'image/jpeg'),
        });
        uploadedDocs.push({
          fileName: file.name.toUpperCase(),
          fileUrl,
          fileSize: buf.length,
          category: inferDocCategory(file.name),
        });
      } catch {
        // Continue scanning even if storage upload fails
      }
    }
  }

  if (contentBlocks.length === 0) {
    return NextResponse.json(
      { error: 'Unsupported file type. Please upload JPG, PNG, WebP, or PDF files.' },
      { status: 400 }
    );
  }

  contentBlocks.push({
    type: 'text',
    text: `You are an expert Australian Education & Migration CRM Document Extraction Agent.
Analyze all ${fileNames.length} uploaded document(s) (${fileNames.join(', ')}) — such as Passport, Visa Grant Notice (VEVO), CoE (Confirmation of Enrolment), Offer Letter, IELTS/PTE/TOEFL Scorecard, Academic Transcripts/Degrees, ABN/USI letters, or Employment Reference Letters.
Merge all extracted information into a single STRICT JSON object (use null if not visible; format all dates as YYYY-MM-DD; state as AU abbreviation VIC/NSW/QLD/SA/WA/TAS/ACT/NT if Australian; visa subclass as 3-digit code like "500" or "485" if visible):
{
  "detectedDocs": ["Passport", "CoE", ...],
  "firstName": string|null,
  "lastName": string|null,
  "dob": string|null,
  "gender": "Male"|"Female"|"Other"|null,
  "maritalStatus": "Single"|"Married"|"De Facto"|null,
  "nationality": string|null,
  "passportNumber": string|null,
  "passportCountry": string|null,
  "passportExpiry": string|null,
  "abnNumber": string|null,
  "usiNumber": string|null,
  "email": string|null,
  "phone": string|null,
  "streetAddress": string|null,
  "suburb": string|null,
  "state": string|null,
  "postcode": string|null,
  "currentVisa": string|null,
  "visaGrantDate": string|null,
  "visaExpiry": string|null,
  "trnNumber": string|null,
  "highestQualification": string|null,
  "institution": string|null,
  "graduationYear": string|null,
  "educations": [{ "qualification": string, "institution": string, "graduationYear": string }],
  "englishTestType": "IELTS"|"PTE"|"TOEFL"|"OET"|null,
  "overallScore": string|null,
  "listeningScore": string|null,
  "readingScore": string|null,
  "writingScore": string|null,
  "speakingScore": string|null,
  "englishTestDate": string|null,
  "collegeProvider": string|null,
  "courseName": string|null,
  "campusLocation": string|null,
  "intakeLabel": string|null,
  "courseStartDate": string|null,
  "courseEndDate": string|null,
  "coeNumber": string|null,
  "coeDate": string|null,
  "tuitionFee": string|null,
  "initialDeposit": string|null,
  "occupation": string|null,
  "anzscoCode": string|null,
  "employer": string|null,
  "employerAbn": string|null,
  "jobStartDate": string|null
}`,
  });

  try {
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
    if (!match) {
      return NextResponse.json({ error: 'Could not extract structured fields from document.' }, { status: 422 });
    }
    const fields = JSON.parse(match[0]) as AutoFillFields;
    const filledCount = Object.entries(fields).filter(
      ([k, v]) => k !== 'detectedDocs' && v !== null && v !== undefined && (!Array.isArray(v) || v.length > 0)
    ).length;

    if (studentId && uploadedDocs.length > 0) {
      await saveScannedDocsToStudent(studentId, uploadedDocs, user.name || 'AI_SCANNER');
    }

    return NextResponse.json({
      ok: true,
      fields,
      uploadedDocs,
      filesScanned: fileNames.length,
      filledCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'AI scan failed' },
      { status: 500 }
    );
  }
}
