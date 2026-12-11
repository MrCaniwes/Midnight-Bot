import { NextResponse } from 'next/server';
import { sanitizeRedirectPath } from '@/lib/session';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const redirectTarget = searchParams.get('redirect') || '/login';
  const safeRedirect = sanitizeRedirectPath(redirectTarget, '/login');

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const proto = request.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`;

  const response = NextResponse.redirect(new URL(safeRedirect, appUrl));
  response.cookies.delete('midnight_user');
  return response;
}
