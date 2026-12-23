import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/rbac';
import { exchangeGoogleCodeForTokens } from '@/lib/emailAgent';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) {
    return NextResponse.redirect(new URL('/dashboard', req.nextUrl.origin));
  }

  const code = req.nextUrl.searchParams.get('code');
  const mailboxId = req.nextUrl.searchParams.get('state');
  const error = req.nextUrl.searchParams.get('error');

  if (error || !code || !mailboxId) {
    return NextResponse.redirect(
      new URL(`/admin/email-agent?error=${encodeURIComponent(error || 'OAuth cancelled')}`, req.nextUrl.origin)
    );
  }

  try {
    const redirectUri = `${req.nextUrl.origin}/api/admin/email-agent/oauth/callback`;
    const tokens = await exchangeGoogleCodeForTokens({ code, redirectUri });

    await prisma.departmentMailbox.update({
      where: { id: mailboxId },
      data: {
        accessToken: tokens.accessToken,
        ...(tokens.refreshToken ? { refreshToken: tokens.refreshToken } : {}),
        tokenExpiry: new Date(Date.now() + tokens.expiresIn * 1000),
        ...(tokens.connectedEmail ? { email: tokens.connectedEmail.toLowerCase() } : {}),
        lastSyncedAt: new Date(),
      },
    });

    return NextResponse.redirect(new URL('/admin/email-agent?connected=1', req.nextUrl.origin));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Google Workspace connection failed';
    return NextResponse.redirect(
      new URL(`/admin/email-agent?error=${encodeURIComponent(msg)}`, req.nextUrl.origin)
    );
  }
}
