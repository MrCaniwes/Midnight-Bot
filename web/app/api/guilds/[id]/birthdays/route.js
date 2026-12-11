import { NextResponse } from 'next/server';
import { requireGuildManager, isValidSnowflake, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/birthdays?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API Birthdays GET', err, 'Doğum günü verileri alınamadı.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const action = body.action || 'save-settings';

    if (action === 'set-user' && !isValidSnowflake(body.userId)) {
      return NextResponse.json({ error: 'Geçerli bir Discord Kullanıcı ID girin.' }, { status: 400 });
    }

    const res = await fetch(`${BOT_API_URL}/api/birthdays`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, guildId }),
    });

    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API Birthdays POST', err, 'Doğum günü işlemi başarısız oldu.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');
  if (!isValidSnowflake(userId)) {
    return NextResponse.json({ error: 'Geçerli bir userId gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/birthdays?guildId=${encodeURIComponent(guildId)}&userId=${encodeURIComponent(userId)}`,
      {
        method: 'DELETE',
        headers: auth.headers,
      }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API Birthdays DELETE', err, 'Doğum günü kaydı silinemedi.', 500);
  }
}
