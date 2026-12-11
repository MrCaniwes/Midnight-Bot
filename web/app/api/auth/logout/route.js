import { NextResponse } from 'next/server';
import {
  sanitizeRedirectPath,
  verifySession,
  markSessionRevokedLocally,
} from '@/lib/session';
import { botApiHeaders } from '@/lib/botFetch';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET() {
  return NextResponse.json(
    { error: 'Method Not Allowed. Use POST to log out.' },
    { status: 405, headers: { Allow: 'POST' } }
  );
}

export async function POST(request) {
  let redirectTarget = '/login';
  try {
    const { searchParams } = new URL(request.url);
    const paramRedirect = searchParams.get('redirect');
    if (paramRedirect) redirectTarget = paramRedirect;
  } catch {}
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

  const response = NextResponse.json({ success: true, redirect: safeRedirect });
  response.cookies.delete('midnight_user');
  return response;
}
