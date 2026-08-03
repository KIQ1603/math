import { NextRequest, NextResponse } from 'next/server';

const ROLE_COOKIE = 'mv_role';

const ROLE_PREFIXES: Record<string, string> = {
  '/student': 'student',
  '/teacher': 'teacher',
  '/admin': 'admin',
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = request.cookies.get(ROLE_COOKIE)?.value;

  if (pathname === '/login' || pathname === '/register') {
    if (role) {
      return NextResponse.redirect(new URL(`/${role}/dashboard`, request.url));
    }
    return NextResponse.next();
  }

  const matchedPrefix = Object.keys(ROLE_PREFIXES).find((prefix) => pathname.startsWith(prefix));
  if (matchedPrefix) {
    const requiredRole = ROLE_PREFIXES[matchedPrefix];
    if (!role) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    if (role !== requiredRole) {
      return NextResponse.redirect(new URL(`/${role}/dashboard`, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/student/:path*', '/teacher/:path*', '/admin/:path*', '/login', '/register'],
};
