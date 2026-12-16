import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [tasks, newLeads] = await Promise.all([
    prisma.task.findMany({
      where: { ...getBranchFilter(user), status: { not: 'DONE' } },
      orderBy: { dueDate: 'asc' },
      take: 5,
    }),
    prisma.enquiry.findMany({
      where: { ...getBranchFilter(user), status: 'NEW' },
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),
  ]);

  const items = [
    ...tasks.map((t) => ({ id: t.id, title: t.title, type: 'TASK', href: '/tasks' })),
    ...newLeads.map((e) => ({
      id: e.id,
      title: `NEW LEAD: ${e.firstName} ${e.lastName} (${e.source})`,
      type: 'LEAD',
      href: '/enquiries',
    })),
  ];

  return NextResponse.json({ count: items.length, items });
}
