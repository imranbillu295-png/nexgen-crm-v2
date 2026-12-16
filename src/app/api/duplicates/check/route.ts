import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { findDuplicates } from '@/lib/duplicateCheck';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const phone = req.nextUrl.searchParams.get('phone');
  const email = req.nextUrl.searchParams.get('email');
  const passportNumber = req.nextUrl.searchParams.get('passport');

  const matches = await findDuplicates({ phone, email, passportNumber });
  return NextResponse.json({ hasDuplicate: matches.length > 0, matches });
}
