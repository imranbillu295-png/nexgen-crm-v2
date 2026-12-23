import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { runFullAutopilot } from '@/lib/automationEngine';
import { sendDailyMorningBriefing } from '@/lib/morningBriefing';
import { runEmailAgentAutopilot } from '@/lib/emailAutopilot';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [result, briefing, emailAutopilot] = await Promise.all([
    runFullAutopilot(null),
    sendDailyMorningBriefing(false),
    runEmailAgentAutopilot(),
  ]);
  await prisma.auditLog.create({
    data: {
      userName: 'CRON_AUTOPILOT',
      action: 'CREATE',
      entity: 'Automation',
      details: `Daily Cron ran: ${result.createdTitles.length} tasks created, ${result.skippedDuplicates} skipped, briefing sent=${briefing.sent}, emailAutopilot(replies=${emailAutopilot.autoRepliesSent}, followUps=${emailAutopilot.autoFollowUpsSent}, intakes=${emailAutopilot.intakesCreated}).`,
    },
  });
  return NextResponse.json({ ...result, briefing, emailAutopilot });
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
