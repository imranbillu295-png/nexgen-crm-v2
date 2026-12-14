import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getBranchFilter } from '@/lib/rbac';
import * as XLSX from 'xlsx';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const type = req.nextUrl.searchParams.get('type') || 'enquiries';
  let rows: Record<string, unknown>[] = [];

  if (type === 'whatsapp') {
    rows = await prisma.whatsAppQuery.findMany({ orderBy: { createdAt: 'desc' } });
  } else if (type === 'students') {
    const data = await prisma.student.findMany({ where: getBranchFilter(user) });
    rows = data.map((s) => ({
      Code: s.studentCode,
      Name: `${s.firstName} ${s.lastName}`,
      Phone: s.phone,
      Email: s.email ?? '',
      Visa: s.currentVisa ?? '',
      Onshore: s.onshoreStatus,
      Payment: s.paymentStatus,
      CoE: s.coeStatus,
    }));
  } else {
    const data = await prisma.enquiry.findMany({ where: getBranchFilter(user) });
    rows = data.map((e) => ({
      Name: `${e.firstName} ${e.lastName}`,
      Phone: e.phone,
      Email: e.email ?? '',
      Source: e.source,
      Status: e.status,
      InterestedIn: e.interestedIn,
      AIScore: e.aiScore ?? '',
      Priority: e.aiPriority ?? '',
    }));
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, type.toUpperCase());
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="nexgen-${type}-${Date.now()}.xlsx"`,
    },
  });
}
