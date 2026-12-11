import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const redirectTarget = searchParams.get('redirect') || '/dashboard';
  const safeRedirect = redirectTarget.startsWith('/') ? redirectTarget : '/dashboard';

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

  const discordAuthUrl = new URL('https://discord.com/api/oauth2/authorize');
  discordAuthUrl.searchParams.set('client_id', clientId);
  discordAuthUrl.searchParams.set('redirect_uri', redirectUri);
  discordAuthUrl.searchParams.set('response_type', 'code');
  discordAuthUrl.searchParams.set('scope', 'identify guilds');
  discordAuthUrl.searchParams.set('prompt', 'consent');
  discordAuthUrl.searchParams.set('state', safeRedirect);

  return NextResponse.redirect(discordAuthUrl.toString());
}
