import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const { pathname } = req.nextUrl;

    const isStrictSuperAdmin =
      token?.role === 'SUPER_ADMIN' &&
      String(token?.email || '').toLowerCase() !== 'ali@nexgenconsultants.com.au';

    if (
      (pathname.startsWith('/admin/financials') || pathname.startsWith('/admin/users')) &&
      !isStrictSuperAdmin
    ) {
      return NextResponse.redirect(new URL('/dashboard?error=forbidden', req.url));
    }

    if (
      pathname.startsWith('/whatsapp-queries') &&
      token?.role !== 'SUPER_ADMIN' &&
      token?.branchCode !== 'HYDERABAD'
    ) {
      return NextResponse.redirect(new URL('/dashboard?error=offshore-only', req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
);

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/enquiries/:path*',
    '/whatsapp-queries/:path*',
    '/students/:path*',
    '/applications/:path*',
    '/providers/:path*',
    '/courses/:path*',
    '/intakes/:path*',
    '/documents/:path*',
    '/form-filler/:path*',
    '/migration/:path*',
    '/visas/:path*',
    '/art/:path*',
    '/jrp/:path*',
    '/skills-assessment/:path*',
    '/appointments/:path*',
    '/tasks/:path*',
    '/reports/:path*',
    '/chat/:path*',
    '/communications/:path*',
    '/social-integrations/:path*',
    '/admin/:path*',
  ],
};
