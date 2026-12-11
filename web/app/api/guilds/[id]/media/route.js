import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  try {
    const res = await fetch(`${BOT_API_URL}/api/media-channels?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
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
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const guildId = params.id;
  try {
    const body = await request.json();
    const res = await fetch(`${BOT_API_URL}/api/media-channels`, {
      method: 'POST',
      headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ guildId, channel: body.channel || body }),
    });

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: 'Ayarlar kaydedilemedi.' }, { status: 500 });
  } catch (err) {
    return NextResponse.json({ error: 'Sunucu hatası: ' + err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const guildId = params.id;
  const { searchParams } = new URL(request.url);
  const channelId = searchParams.get('channelId');

  if (!channelId) {
    return NextResponse.json({ error: 'channelId gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(`${BOT_API_URL}/api/media-channels?guildId=${guildId}&channelId=${channelId}`, {
      method: 'DELETE', headers: botApiHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: 'Silinemedi.' }, { status: 500 });
  } catch (err) {
    return NextResponse.json({ error: 'Sunucu hatası: ' + err.message }, { status: 500 });
  }
}
