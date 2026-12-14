import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { runAutoFollowUpEngine } from '@/lib/followUpEngine';
import { prisma } from '@/lib/prisma';

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const branchId = user.role === 'SUPER_ADMIN' ? null : user.branchId;
  const result = await runAutoFollowUpEngine(branchId);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'Task',
      details: `AUTO-FOLLOWUP ENGINE RAN: ${result.createdCount} CREATED, ${result.skippedCount} SKIPPED.`,
    },
  });

  return NextResponse.json(result);
}
