import { NextResponse } from 'next/server';
import { signSession, verifyOAuthState, sanitizeRedirectPath } from '@/lib/session';

function redirectAndClearOAuthState(url) {
  const response = NextResponse.redirect(url);
  response.cookies.set('midnight_oauth_state', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth/callback',
    maxAge: 0,
  });
  return response;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');
  const state = searchParams.get('state');
  const stateCookie = request.cookies.get('midnight_oauth_state')?.value;

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const proto = request.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`;

  if (error || !code) {
    return redirectAndClearOAuthState(new URL(`/login?auth_error=${encodeURIComponent(error || 'no_code')}`, appUrl));
  }

  const verifiedState = await verifyOAuthState(stateCookie, state);
  if (!verifiedState) {
    return redirectAndClearOAuthState(new URL('/login?auth_error=invalid_state', appUrl));
  }

  const targetUrl = sanitizeRedirectPath(verifiedState.redirect, '/dashboard');

  const clientId = process.env.DISCORD_CLIENT_ID || '1358954913887031338';
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri = `${appUrl}/api/auth/callback`;

  try {
    // 1. Exchange code for access token
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenResponse.ok) {
      const errData = await tokenResponse.text();
      console.error('Discord OAuth Token Error:', errData);
      return redirectAndClearOAuthState(new URL('/login?auth_error=token_failed', appUrl));
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    // 2. Fetch User Profile
    const userResponse = await fetch('https://discord.com/api/users/@me', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!userResponse.ok) {
      return redirectAndClearOAuthState(new URL('/login?auth_error=user_fetch_failed', appUrl));
    }

    const userData = await userResponse.json();

    let avatarUrl = null;
    if (userData.avatar) {
      const ext = userData.avatar.startsWith('a_') ? 'gif' : 'png';
      avatarUrl = `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.${ext}?size=128`;
    } else {
      let defaultIdx = 0;
      try {
        if (userData.discriminator && userData.discriminator !== '0') {
          defaultIdx = parseInt(userData.discriminator, 10) % 5;
        } else {
          defaultIdx = Number((BigInt(userData.id) >> 22n) % 6n);
        }
      } catch {
        defaultIdx = 0;
      }
      avatarUrl = `https://cdn.discordapp.com/embed/avatars/${defaultIdx}.png`;
    }

    // 3. Construct user session object
    const sessionUser = {
      id: userData.id,
      username: userData.username,
      global_name: userData.global_name || userData.username,
      avatar: avatarUrl,
    };

    const sessionValue = await signSession(sessionUser);

    // 4. Set Cookie, consume OAuth state & Redirect to targetUrl (/dashboard or requested subpage)
    const response = redirectAndClearOAuthState(new URL(targetUrl, appUrl));
    response.cookies.set('midnight_user', sessionValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    return response;
  } catch (err) {
    console.error('Discord Auth Callback Exception:', err);
    return redirectAndClearOAuthState(new URL('/login?auth_error=exception', appUrl));
  }
}
