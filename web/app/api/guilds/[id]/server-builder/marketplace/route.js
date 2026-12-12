import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { checkRateLimit } from '@/lib/rateLimit';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

function actorHeaders(auth) {
  const displayName = auth.user.global_name || auth.user.username || 'Topluluk Mimarı';
  return {
    ...auth.headers,
    'x-actor-name': encodeURIComponent(String(displayName).slice(0, 64)),
  };
}

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const qs = new URLSearchParams();
  for (const key of ['shareCode', 'mine', 'category', 'search', 'sort']) {
    const val = searchParams.get(key);
    if (val) qs.set(key, val);
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/server-builder/marketplace?${qs.toString()}`,
      {
        headers: actorHeaders(auth),
        cache: 'no-store',
      }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API SB Marketplace GET', err, 'Marketplace şablonları alınamadı.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const action = body.action || 'publish';

    if (action === 'publish') {
      const limit = checkRateLimit('sb_publish', auth.user.id, {
        windowMs: 60 * 60_000,
        max: 10,
      });
      if (!limit.allowed) {
        return NextResponse.json(
          { error: `Saatlik şablon paylaşım limitine ulaşıldı. Lütfen ${limit.retryAfterSec} saniye bekleyin.` },
          { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
        );
      }
    }

    const res = await fetch(`${BOT_API_URL}/api/server-builder/marketplace`, {
      method: 'POST',
      headers: { ...actorHeaders(auth), 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, guildId }),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API SB Marketplace POST', err, 'Marketplace işlemi başarısız oldu.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Silinecek şablon ID gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/server-builder/marketplace?id=${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: actorHeaders(auth),
      }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API SB Marketplace DELETE', err, 'Şablon silinemedi.', 500);
  }
}
