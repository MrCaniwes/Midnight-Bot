import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/minigames?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API MiniGames GET', err, 'Oyun ayarları alınamadı.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const res = await fetch(`${BOT_API_URL}/api/minigames`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, guildId }),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API MiniGames POST', err, 'Oyun işlemi başarısız oldu.', 500);
  }
}
