import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import { chatWithCRM, type ChatMessageInput } from '@/lib/ai';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  const rawHistory = Array.isArray(body?.history) ? body.history : [];

  const messages: ChatMessageInput[] = rawHistory
    .filter(
      (m: unknown): m is { role: string; content: string } =>
        Boolean(m && typeof m === 'object' && 'role' in m && 'content' in m)
    )
    .map((m: { role: string; content: string }) => ({
      role: (m.role === 'assistant' || m.role === 'ai' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: String(m.content || ''),
    }))
    .filter((m: ChatMessageInput) => m.content.trim().length > 0);

  if (prompt && (messages.length === 0 || messages[messages.length - 1]?.content !== prompt)) {
    messages.push({ role: 'user', content: prompt });
  }

  if (messages.length === 0) {
    return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
  }

  const branchWhere = getBranchFilter(user);
  const studentRelationFilter =
    user.role === 'SUPER_ADMIN' || !user.branchId ? {} : { student: { branchId: user.branchId } };

  const [enquiries, students, pendingCoes, openTasks, migrations, arts, jrps] = await Promise.all([
    prisma.enquiry.count({ where: branchWhere }),
    prisma.student.count({ where: branchWhere }),
    prisma.application.count({
      where: { coeStatus: { equals: 'PENDING', mode: 'insensitive' }, ...studentRelationFilter },
    }),
    prisma.task.count({ where: { ...branchWhere, status: { not: 'DONE' } } }),
    prisma.migrationCase.count({ where: branchWhere }),
    prisma.artCase.count({ where: studentRelationFilter }),
    prisma.jrpCase.count({ where: studentRelationFilter }),
  ]);

  const contextSummary = `User: ${user.name} (${user.role}, Branch: ${user.branchCode || 'ALL'}). Enquiries: ${enquiries}, Students: ${students}, Pending CoEs: ${pendingCoes}, Open Tasks: ${openTasks}, Migration Cases: ${migrations}, ART Cases: ${arts}, JRP Cases: ${jrps}.`;
  const result = await chatWithCRM(messages, user, contextSummary);

  return NextResponse.json(result);
}
