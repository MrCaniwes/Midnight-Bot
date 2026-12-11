import { NextResponse } from 'next/server';
import { requireGuildManager, isValidSnowflake, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/warnings?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API Warnings GET', err, 'Uyarı & sicil verileri alınamadı.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const action = body.action || 'save-settings';

    if (action === 'warn' && !isValidSnowflake(body.userId)) {
      return NextResponse.json({ error: 'Geçerli bir Discord Kullanıcı ID girin.' }, { status: 400 });
    }

    const res = await fetch(`${BOT_API_URL}/api/warnings`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, guildId }),
    });

    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API Warnings POST', err, 'Uyarı işlemi başarısız oldu.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const userId = searchParams.get('userId');
  const clearAll = searchParams.get('clearAll') === '1';

  if (!id && !(clearAll && isValidSnowflake(userId))) {
    return NextResponse.json({ error: 'id veya clearAll + geçerli userId gerekli.' }, { status: 400 });
  }

  try {
    const qs = new URLSearchParams({ guildId });
    if (id) qs.set('id', id);
    if (clearAll && userId) {
      qs.set('userId', userId);
      qs.set('clearAll', '1');
    }

    const res = await fetch(`${BOT_API_URL}/api/warnings?${qs.toString()}`, {
      method: 'DELETE',
      headers: auth.headers,
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API Warnings DELETE', err, 'Uyarı kaydı silinemedi.', 500);
  }
}
