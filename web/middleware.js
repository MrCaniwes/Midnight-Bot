import { NextResponse } from 'next/server';
import { verifySession, sanitizeRedirectPath } from './lib/session';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const guildAuthCache =
  globalThis.__guild_auth_cache || (globalThis.__guild_auth_cache = new Map());
const CACHE_TTL_MS = 30000;

export const config = {
  matcher: [
    '/dashboard',
    '/dashboard/:path*',
    '/api/guilds',
    '/api/guilds/:path*',
    '/login',
  ],
};

export async function middleware(request) {
  const { pathname, search } = request.nextUrl;

  // Herkese açık liderlik tablosu ucu
  if (
    request.method === 'GET' &&
    /^\/api\/guilds\/[^/]+\/leaderboard\/?$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get('midnight_user')?.value;
  const user = await verifySession(sessionCookie);
  const loggedIn = Boolean(user && user.id);

  // 1. /login yönlendirmesi
  if (pathname === '/login') {
    if (loggedIn) {
      const redirectTarget =
        request.nextUrl.searchParams.get('redirect') || '/dashboard';
      const safeTarget = sanitizeRedirectPath(redirectTarget, '/dashboard');
      return NextResponse.redirect(new URL(safeTarget, request.url));
    }
    return NextResponse.next();
  }

  // 2. /dashboard sayfa koruması
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    if (!loggedIn) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname + search);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 3. /api/guilds API koruması
  if (pathname.startsWith('/api/guilds')) {
    if (!loggedIn) {
      return NextResponse.json(
        { error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' },
        { status: 401 }
      );
    }

    const guildMatch = pathname.match(/^\/api\/guilds\/([^/]+)(\/.*)?$/);
    if (guildMatch && guildMatch[1]) {
      const guildId = guildMatch[1];
      const subPath = guildMatch[2] || '';
      const isSensitiveRoute = /^\/(server-builder|guard|economy|bot-profile|messages|buttonroles|tickets|levels|warnings)/.test(subPath);
      const cacheKey = `${user.id}:${guildId}`;
      const cached = guildAuthCache.get(cacheKey);

      if (!isSensitiveRoute && cached && cached.expiresAt > Date.now()) {
        if (!cached.allowed) {
          return NextResponse.json(
            { error: 'Bu sunucuyu yönetme yetkiniz bulunmuyor.' },
            { status: 403 }
          );
        }
        return NextResponse.next();
      }

      try {
        const headers = {};
        if (process.env.BOT_API_SECRET) {
          headers['x-api-key'] = process.env.BOT_API_SECRET;
        }

        const checkRes = await fetch(
          `${BOT_API_URL}/api/auth/check-guild?guildId=${encodeURIComponent(guildId)}&userId=${encodeURIComponent(user.id)}`,
          { headers, cache: 'no-store' }
        );

        if (!checkRes.ok) {
          return NextResponse.json(
            { error: 'Sunucu yetki doğrulaması yapılamadı.' },
            { status: 503 }
          );
        }

        const data = await checkRes.json().catch(() => ({}));
        const allowed = Boolean(data.allowed);
        guildAuthCache.set(cacheKey, {
          allowed,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });

        if (!allowed) {
          return NextResponse.json(
            { error: 'Bu sunucuyu yönetme yetkiniz bulunmuyor.' },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: 'Bot yetki doğrulama servisine ulaşılamadı.' },
          { status: 503 }
        );
      }
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}
