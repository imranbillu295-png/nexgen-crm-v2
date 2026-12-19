import { LightningShell } from '@/components/LightningShell';
import { CommunicationsList } from '@/components/CommunicationsList';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function CommunicationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/');

  const logs = await prisma.communicationLog.findMany({
    include: {
      student: { select: { id: true, firstName: true, lastName: true, studentCode: true } },
      user: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const serialized = logs.map((l) => ({
    id: l.id,
    channel: l.channel,
    direction: l.direction,
    subject: l.subject,
    summary: l.summary,
    createdAt: l.createdAt.toISOString(),
    userName: l.user?.name || 'SYSTEM',
    student: l.student,
  }));

  return (
    <LightningShell>
      <CommunicationsList logs={serialized} />
    </LightningShell>
  );
}
