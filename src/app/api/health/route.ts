import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const start = Date.now();
  try {
    const [users, students, enquiries, tasks] = await Promise.all([
      prisma.user.count(),
      prisma.student.count(),
      prisma.enquiry.count(),
      prisma.task.count(),
    ]);
    return NextResponse.json({
      status: 'OK',
      database: 'CONNECTED',
      latencyMs: Date.now() - start,
      counts: { users, students, enquiries, tasks },
      aiConfigured: Boolean(process.env.ANTHROPIC_API_KEY),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { status: 'ERROR', database: 'DISCONNECTED', error: String(err) },
      { status: 500 }
    );
  }
}
