import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { runFullAutopilot } from '@/lib/automationEngine';
import { sendDailyMorningBriefing } from '@/lib/morningBriefing';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [result, briefing] = await Promise.all([
    runFullAutopilot(null),
    sendDailyMorningBriefing(false),
  ]);
  await prisma.auditLog.create({
    data: {
      userName: 'CRON_AUTOPILOT',
      action: 'CREATE',
      entity: 'Automation',
      details: `Daily Cron ran: ${result.createdTitles.length} tasks created, ${result.skippedDuplicates} skipped, briefing sent=${briefing.sent}.`,
    },
  });
  return NextResponse.json({ ...result, briefing });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const branchId = user.role === 'SUPER_ADMIN' ? null : user.branchId;
  const result = await runFullAutopilot(branchId);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'Automation',
      details: `Autopilot triggered by ${user.name}: ${result.createdTitles.length} tasks created, ${result.skippedDuplicates} skipped.`,
    },
  });

  return NextResponse.json(result);
}
