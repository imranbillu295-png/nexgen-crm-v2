import { prisma } from '@/lib/prisma';

export interface DuplicateMatch {
  module: 'Enquiry' | 'Student';
  id: string;
  name: string;
  phone: string;
  email: string | null;
  detail: string;
}

function normalizePhone(phone?: string | null): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 8 ? digits.slice(-8) : digits;
}

export async function findDuplicates(input: {
  phone?: string | null;
  email?: string | null;
  passportNumber?: string | null;
}): Promise<DuplicateMatch[]> {
  const matches: DuplicateMatch[] = [];
  const phoneTail = normalizePhone(input.phone);
  const emailLower = input.email ? String(input.email).trim().toLowerCase() : '';
  const passportUpper = input.passportNumber ? String(input.passportNumber).trim().toUpperCase() : '';

  if (!phoneTail && !emailLower && !passportUpper) return matches;

  const [enquiries, students] = await Promise.all([
    prisma.enquiry.findMany({
      where: {
        OR: [
          ...(emailLower ? [{ email: emailLower }] : []),
          ...(passportUpper ? [{ passportNumber: passportUpper }] : []),
          ...(phoneTail ? [{ phone: { contains: phoneTail } }] : []),
        ],
      },
      take: 5,
    }),
    prisma.student.findMany({
      where: {
        OR: [
          ...(emailLower ? [{ email: emailLower }] : []),
          ...(passportUpper ? [{ passportNumber: passportUpper }] : []),
          ...(phoneTail ? [{ phone: { contains: phoneTail } }] : []),
        ],
      },
      take: 5,
    }),
  ]);

  for (const e of enquiries) {
    matches.push({
      module: 'Enquiry',
      id: e.id,
      name: `${e.firstName} ${e.lastName}`.trim(),
      phone: e.phone,
      email: e.email,
      detail: `${e.interestedIn} • ${e.status}`,
    });
  }

  for (const s of students) {
    matches.push({
      module: 'Student',
      id: s.id,
      name: `${s.firstName} ${s.lastName}`.trim(),
      phone: s.phone,
      email: s.email,
      detail: `${s.studentCode} • ${s.admissionStatus}`,
    });
  }

  return matches;
}
