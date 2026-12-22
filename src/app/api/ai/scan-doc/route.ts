import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import Anthropic from '@anthropic-ai/sdk';

const CLAUDE_MODEL = 'claude-sonnet-4-6';

export interface AutoFillFields {
  firstName?: string | null;
  lastName?: string | null;
  dob?: string | null;
  gender?: string | null;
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
  visaGrantDate?: string | null;
  visaExpiry?: string | null;
  highestQualification?: string | null;
  institution?: string | null;
  graduationYear?: string | null;
  englishTestType?: string | null;
  overallScore?: string | null;
  listeningScore?: string | null;
  readingScore?: string | null;
  writingScore?: string | null;
  speakingScore?: string | null;
  englishTestDate?: string | null;
  collegeProvider?: string | null;
  courseName?: string | null;
  intakeLabel?: string | null;
  coeNumber?: string | null;
  coeDate?: string | null;
  tuitionFee?: string | null;
  occupation?: string | null;
  employer?: string | null;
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
  const files = formData.getAll('files').filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: 'Please select at least one image or PDF document.' }, { status: 400 });
  }

  const client = new Anthropic({ apiKey });
  const contentBlocks: Anthropic.ContentBlockParam[] = [];

  for (const file of files.slice(0, 5)) {
    const ab = await file.arrayBuffer();
    const base64 = Buffer.from(ab).toString('base64');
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
    } else if (isPdf) {
      contentBlocks.push({
        type: 'document',
        source: {
          type: 'base64',
          media_type: 'application/pdf',
          data: base64,
        },
      });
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
    text: `Extract all student/client CRM fields from these uploaded document(s) (e.g. Passport, Visa Grant, CoE, Offer Letter, IELTS/PTE Scorecard, Academic Transcript).
Return STRICT JSON only (use null if not visible; format all dates as YYYY-MM-DD; state as AU abbreviation like VIC/NSW/QLD/SA/WA if Australian):
{
  "firstName": string|null,
  "lastName": string|null,
  "dob": string|null,
  "gender": "Male"|"Female"|"Other"|null,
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
  "visaGrantDate": string|null,
  "visaExpiry": string|null,
  "highestQualification": string|null,
  "institution": string|null,
  "graduationYear": string|null,
  "englishTestType": "IELTS"|"PTE"|"TOEFL"|"OET"|null,
  "overallScore": string|null,
  "listeningScore": string|null,
  "readingScore": string|null,
  "writingScore": string|null,
  "speakingScore": string|null,
  "englishTestDate": string|null,
  "collegeProvider": string|null,
  "courseName": string|null,
  "intakeLabel": string|null,
  "coeNumber": string|null,
  "coeDate": string|null,
  "tuitionFee": string|null,
  "occupation": string|null,
  "employer": string|null
}`,
  });

  try {
    const msg = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 900,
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
    return NextResponse.json({ ok: true, fields, filesScanned: contentBlocks.length - 1 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'AI scan failed' },
      { status: 500 }
    );
  }
}
