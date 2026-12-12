import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { checkRateLimit } from '@/lib/rateLimit';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

function actorHeaders(auth) {
  const displayName = auth.user.global_name || auth.user.username || 'Yetkili';
  return {
    ...auth.headers,
    'x-actor-name': encodeURIComponent(String(displayName).slice(0, 64)),
  };
}

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/server-builder/backups?guildId=${encodeURIComponent(guildId)}`,
      {
        headers: actorHeaders(auth),
        cache: 'no-store',
      }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API SB Backups GET', err, 'Yedekler alınamadı.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  const limit = checkRateLimit('sb_backup', guildId, {
    windowMs: 60 * 60_000,
    max: 15,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Saatlik yedekleme limitine ulaşıldı. Lütfen ${limit.retryAfterSec} saniye bekleyin.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  try {
    const body = await request.json();
    const res = await fetch(`${BOT_API_URL}/api/server-builder/backups`, {
      method: 'POST',
      headers: { ...actorHeaders(auth), 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, guildId }),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API SB Backups POST', err, 'Sunucu yedeği oluşturulamadı.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Silinecek yedek ID gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/server-builder/backups?guildId=${encodeURIComponent(guildId)}&id=${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: actorHeaders(auth),
      }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API SB Backups DELETE', err, 'Yedek silinemedi.', 500);
  }
}
