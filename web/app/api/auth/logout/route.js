import { NextResponse } from 'next/server';
import {
  sanitizeRedirectPath,
  verifySession,
  markSessionRevokedLocally,
} from '@/lib/session';
import { botApiHeaders } from '@/lib/botFetch';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const redirectTarget = searchParams.get('redirect') || '/login';
  const safeRedirect = sanitizeRedirectPath(redirectTarget, '/login');

  const sessionCookie = request.cookies.get('midnight_user')?.value;
  if (sessionCookie) {
    try {
      const user = await verifySession(sessionCookie, { skipRemoteRevocationCheck: true });
      if (user?.jti) {
        markSessionRevokedLocally(user.jti, user.exp);
        await fetch(`${BOT_API_URL}/api/auth/revoke`, {
          method: 'POST',
          headers: botApiHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ jti: user.jti, exp: user.exp }),
          cache: 'no-store',
        }).catch(() => {});
      }
    } catch {}
  }

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const proto = request.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`;

  const response = NextResponse.redirect(new URL(safeRedirect, appUrl));
  response.cookies.delete('midnight_user');
  return response;
}
