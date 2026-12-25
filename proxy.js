import { NextResponse } from 'next/server';
import { requestUnlocked } from './lib/auth.js';

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith('/play')) return NextResponse.next();
  if (await requestUnlocked(request)) return NextResponse.next();
  if (pathname === '/play' || pathname === '/play/' || pathname.endsWith('.html')) {
    return NextResponse.redirect(new URL('/', request.url));
  }
  return new NextResponse('Locked', { status: 401, headers: { 'cache-control': 'private, no-store' } });
}

export const config = {
  matcher: ['/play', '/play/:path*'],
};
