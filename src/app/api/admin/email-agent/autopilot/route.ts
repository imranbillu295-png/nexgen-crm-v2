import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/rbac';
import { runEmailAgentAutopilot } from '@/lib/emailAutopilot';

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }

  const result = await runEmailAgentAutopilot();

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'CREATE',
      entity: 'EmailAgentAutopilot',
      details: `Manual Email Autopilot run: mailboxes=${result.mailboxesChecked}, inbox=${result.inboxProcessed}, replies=${result.autoRepliesSent}, followUps=${result.autoFollowUpsSent}, intakes=${result.intakesCreated}.`,
    },
  });

  return NextResponse.json(result);
}
