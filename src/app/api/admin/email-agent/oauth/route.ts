import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/rbac';
import { getGoogleOAuthUrl, isGoogleOAuthConfigured } from '@/lib/emailAgent';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }

  const mailboxId = req.nextUrl.searchParams.get('mailboxId');
  if (!mailboxId) {
    return NextResponse.json({ error: 'mailboxId is required' }, { status: 400 });
  }
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json(
      { error: 'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set in .env first.' },
      { status: 400 }
    );
  }

  const origin = req.nextUrl.origin;
  const redirectUri = `${origin}/api/admin/email-agent/oauth/callback`;
  const url = getGoogleOAuthUrl({ mailboxId, redirectUri });
  return NextResponse.redirect(url);
}
