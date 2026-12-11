import { NextResponse } from 'next/server';
import { generateRandomState, signOAuthState, sanitizeRedirectPath } from '@/lib/session';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const redirectTarget = searchParams.get('redirect') || '/dashboard';
  const safeRedirect = sanitizeRedirectPath(redirectTarget, '/dashboard');

  const clientId = process.env.DISCORD_CLIENT_ID || '1358954913887031338';
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const proto = request.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`;
  const redirectUri = `${appUrl}/api/auth/callback`;

  if (!clientSecret) {
    // If client secret is not yet configured, notify the login UI with instructions
    return NextResponse.redirect(
      new URL(`/login?auth_warning=need_secret&redirect=${encodeURIComponent(safeRedirect)}&redirect_uri=${encodeURIComponent(redirectUri)}`, appUrl)
    );
  }

  let stateCookieValue;
  const nonce = generateRandomState();
  try {
    stateCookieValue = await signOAuthState({ nonce, redirect: safeRedirect });
  } catch (err) {
    console.error('OAuth state imzalama hatası:', err.message);
    return NextResponse.redirect(new URL('/login?auth_error=server_config', appUrl));
  }

  const discordAuthUrl = new URL('https://discord.com/api/oauth2/authorize');
  discordAuthUrl.searchParams.set('client_id', clientId);
  discordAuthUrl.searchParams.set('redirect_uri', redirectUri);
  discordAuthUrl.searchParams.set('response_type', 'code');
  discordAuthUrl.searchParams.set('scope', 'identify guilds');
  discordAuthUrl.searchParams.set('prompt', 'consent');
  discordAuthUrl.searchParams.set('state', nonce);

  const response = NextResponse.redirect(discordAuthUrl.toString());
  response.cookies.set('midnight_oauth_state', stateCookieValue, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth/callback',
    maxAge: 600,
  });
  return response;
}
