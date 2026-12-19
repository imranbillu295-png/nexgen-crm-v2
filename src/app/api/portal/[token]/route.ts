import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const tokenRow = await prisma.uploadToken.findUnique({
    where: { token: params.token },
    include: {
      student: {
        select: {
          studentCode: true,
          firstName: true,
          lastName: true,
          currentVisa: true,
          visaExpiry: true,
          onshoreStatus: true,
          collegeProvider: true,
          courseName: true,
          intakeLabel: true,
          coeStatus: true,
          coeNumber: true,
          admissionStatus: true,
          branch: { select: { name: true } },
          counsellor: { select: { name: true } },
          applications: {
            select: {
              id: true,
              offerStatus: true,
              coeStatus: true,
              tuitionStatus: true,
              provider: { select: { name: true } },
              course: { select: { name: true } },
              intake: { select: { label: true } },
            },
          },
          documents: {
            select: { id: true, category: true, fileName: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
          },
          tasks: {
            where: { status: { not: 'DONE' } },
            select: { id: true, title: true, dueDate: true, status: true },
            orderBy: { dueDate: 'asc' },
            take: 5,
          },
        },
      },
    },
  });

  if (!tokenRow || tokenRow.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Portal link is invalid or expired' }, { status: 404 });
  }

  return NextResponse.json({
    token: tokenRow.token,
    expiresAt: tokenRow.expiresAt,
    student: tokenRow.student,
  });
}
