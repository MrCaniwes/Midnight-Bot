import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySession } from '@/lib/session';
import { botApiHeaders } from '@/lib/botFetch';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const routeGuildAuthCache =
  globalThis.__route_guild_auth_cache || (globalThis.__route_guild_auth_cache = new Map());
const CACHE_TTL_MS = 30_000;

export function isValidSnowflake(id) {
  return typeof id === 'string' && /^\d{17,20}$/.test(id);
}

function generateRequestId() {
  const bytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function safeErrorResponse(logPrefix, err, message = 'İşlem başarısız oldu.', status = 500) {
  const requestId = generateRequestId();
  console.error(`[${requestId}] ${logPrefix}:`, err?.message || err);
  return NextResponse.json({ error: message, requestId }, { status });
}

/**
 * Route-level authentication + Discord guild manage permission verification.
 */
export async function requireGuildManager(guildId, { bypassCache = false } = {}) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  const user = await verifySession(session?.value);

  if (!user || !user.id) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' },
        { status: 401 }
      ),
    };
  }

  if (!isValidSnowflake(guildId)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Geçersiz sunucu ID.' }, { status: 400 }),
    };
  }

  const cacheKey = `${user.id}:${guildId}`;
  if (!bypassCache) {
    const cached = routeGuildAuthCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      if (!cached.allowed) {
        return {
          ok: false,
          response: NextResponse.json(
            { error: 'Bu sunucuyu yönetme yetkiniz bulunmuyor.' },
            { status: 403 }
          ),
        };
      }
      return {
        ok: true,
        user,
        headers: botApiHeaders({ 'x-actor-id': user.id }),
      };
    }
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/auth/check-guild?guildId=${encodeURIComponent(guildId)}&userId=${encodeURIComponent(user.id)}`,
      { headers: botApiHeaders(), cache: 'no-store' }
    );

    if (!res.ok) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Sunucu yetki doğrulaması yapılamadı.' },
          { status: 503 }
        ),
      };
    }

    const data = await res.json().catch(() => ({}));
    const allowed = Boolean(data.allowed);

    routeGuildAuthCache.set(cacheKey, {
      allowed,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    if (!allowed) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Bu sunucuyu yönetme yetkiniz bulunmuyor.' },
          { status: 403 }
        ),
      };
    }

    return {
      ok: true,
      user,
      headers: botApiHeaders({ 'x-actor-id': user.id }),
    };
  } catch (err) {
    return {
      ok: false,
      response: safeErrorResponse(
        'Guild Auth Check',
        err,
        'Bot yetki doğrulama servisine ulaşılamadı.',
        503
      ),
    };
  }
}
