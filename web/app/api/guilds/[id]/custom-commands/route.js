import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/custom-commands?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: data.error || 'Özel komutlar alınamadı.' }, { status: res.status || 500 });
  } catch (err) {
    return safeErrorResponse('Web API Custom Commands GET', err, 'Bot API bağlantısı kurulamadı.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const commands = Array.isArray(body?.commands) ? body.commands : [];

    const res = await fetch(`${BOT_API_URL}/api/custom-commands`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId, commands }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: data.error || 'Özel komutlar kaydedilemedi.' }, { status: res.status || 500 });
  } catch (err) {
    return safeErrorResponse('Web API Custom Commands POST', err, 'Özel komutlar kaydedilemedi.', 500);
  }
}
