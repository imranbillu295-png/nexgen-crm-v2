import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@/lib/prisma';

const CLAUDE_MODEL = 'claude-sonnet-4-6';

export interface ScannedDocFields {
  passportNumber?: string | null;
  passportExpiry?: string | null;
  dob?: string | null;
  nationality?: string | null;
  coeNumber?: string | null;
  coeDate?: string | null;
  collegeProvider?: string | null;
  courseName?: string | null;
  englishTestType?: string | null;
  overallScore?: string | null;
  listeningScore?: string | null;
  readingScore?: string | null;
  writingScore?: string | null;
  speakingScore?: string | null;
  summary?: string | null;
}

export async function scanAndAutoFillStudentDoc(params: {
  studentId: string;
  buffer: Buffer;
  mimeType: string;
  category: string;
  fileName: string;
}): Promise<ScannedDocFields | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(params.mimeType);
  const isPdf = params.mimeType === 'application/pdf' || params.fileName.toLowerCase().endsWith('.pdf');
  if (!isImage && !isPdf) return null;

  try {
    const client = new Anthropic({ apiKey });
    const base64 = params.buffer.toString('base64');

    const fileBlock: Anthropic.ContentBlockParam = isImage
      ? {
          type: 'image',
          source: {
            type: 'base64',
            media_type: params.mimeType as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
            data: base64,
          },
        }
      : {
          type: 'document',
          source: {
            type: 'base64',
            media_type: 'application/pdf',
            data: base64,
          },
        };

    const msg = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 500,
      messages: [
        {
          role: 'user',
          content: [
            fileBlock,
            {
              type: 'text',
              text: `Extract student CRM fields from this uploaded ${params.category} document (${params.fileName}). Return STRICT JSON only (use null if not present, dates in YYYY-MM-DD):
{
  "passportNumber": string|null,
  "passportExpiry": string|null,
  "dob": string|null,
  "nationality": string|null,
  "coeNumber": string|null,
  "coeDate": string|null,
  "collegeProvider": string|null,
  "courseName": string|null,
  "englishTestType": "IELTS"|"PTE"|"TOEFL"|"OET"|null,
  "overallScore": string|null,
  "listeningScore": string|null,
  "readingScore": string|null,
  "writingScore": string|null,
  "speakingScore": string|null,
  "summary": "1-sentence summary of what this document is"
}`,
            },
          ],
        },
      ],
    });

    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;

    const extracted = JSON.parse(match[0]) as ScannedDocFields;

    const student = await prisma.student.findUnique({ where: { id: params.studentId } });
    if (!student) return extracted;

    const updateData: Record<string, string> = {};
    if (extracted.passportNumber && !student.passportNumber) {
      updateData.passportNumber = String(extracted.passportNumber).trim().toUpperCase();
    }
    if (extracted.passportExpiry && !student.passportExpiry) updateData.passportExpiry = extracted.passportExpiry;
    if (extracted.dob && !student.dob) updateData.dob = extracted.dob;
    if (extracted.nationality && !student.nationality) updateData.nationality = extracted.nationality;
    if (extracted.coeNumber && !student.coeNumber) {
      updateData.coeNumber = String(extracted.coeNumber).trim().toUpperCase();
      updateData.coeStatus = 'RECEIVED';
    }
    if (extracted.coeDate && !student.coeDate) updateData.coeDate = extracted.coeDate;
    if (extracted.collegeProvider && !student.collegeProvider) updateData.collegeProvider = extracted.collegeProvider;
    if (extracted.courseName && !student.courseName) updateData.courseName = extracted.courseName;
    if (extracted.englishTestType && !student.englishTestType) updateData.englishTestType = extracted.englishTestType;
    if (extracted.overallScore && !student.overallScore) updateData.overallScore = String(extracted.overallScore);
    if (extracted.listeningScore && !student.listeningScore) updateData.listeningScore = String(extracted.listeningScore);
    if (extracted.readingScore && !student.readingScore) updateData.readingScore = String(extracted.readingScore);
    if (extracted.writingScore && !student.writingScore) updateData.writingScore = String(extracted.writingScore);
    if (extracted.speakingScore && !student.speakingScore) updateData.speakingScore = String(extracted.speakingScore);

    if (Object.keys(updateData).length > 0) {
      await prisma.student.update({ where: { id: student.id }, data: updateData });
    }

    const filledKeys = Object.keys(updateData);
    await prisma.counsellingNote.create({
      data: {
        studentId: student.id,
        author: 'EINSTEIN_AI_SCANNER',
        content: `AI Document Scan (${params.fileName}): ${extracted.summary || 'Scanned'}${
          filledKeys.length > 0 ? ` • Auto-filled: ${filledKeys.join(', ')}` : ''
        }`,
      },
    });

    return extracted;
  } catch (err) {
    console.warn('AI Document Scanner skipped:', err);
    return null;
  }
}
