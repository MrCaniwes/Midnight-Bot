import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/media-channels?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API Media GET] Bota ulaşılamadı:', err.message);
  }

  return NextResponse.json({
    items: [],
    textChannels: [],
    roles: [],
  });
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const res = await fetch(`${BOT_API_URL}/api/media-channels`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId, channel: body.channel || body }),
    });

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: 'Ayarlar kaydedilemedi.' }, { status: 500 });
  } catch (err) {
    return safeErrorResponse('Web API Media POST', err, 'Medya kanalı kaydedilemedi.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const channelId = searchParams.get('channelId');

  if (!channelId) {
    return NextResponse.json({ error: 'channelId gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/media-channels?guildId=${encodeURIComponent(guildId)}&channelId=${encodeURIComponent(channelId)}`,
      {
        method: 'DELETE',
        headers: auth.headers,
      }
    );
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: 'Silinemedi.' }, { status: 500 });
  } catch (err) {
    return safeErrorResponse('Web API Media DELETE', err, 'Medya kanalı silinemedi.', 500);
  }
}
