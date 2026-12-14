import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { chatWithCRM } from '@/lib/ai';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { prompt } = await req.json();
  const [enquiries, students, openTasks, migrations, arts, jrps] = await Promise.all([
    prisma.enquiry.count(),
    prisma.student.count(),
    prisma.task.count({ where: { status: { not: 'DONE' } } }),
    prisma.migrationCase.count(),
    prisma.artCase.count(),
    prisma.jrpCase.count(),
  ]);

  const contextSummary = `User: ${user.name} (${user.role}, Branch: ${user.branchCode || 'ALL'}). Enquiries: ${enquiries}, Students: ${students}, Open Tasks: ${openTasks}, Migration Cases: ${migrations}, ART Cases: ${arts}, JRP Cases: ${jrps}.`;
  const result = await chatWithCRM(String(prompt || ''), contextSummary);

  return NextResponse.json(result);
}
