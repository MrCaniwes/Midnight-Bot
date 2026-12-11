import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' }, { status: 401 });
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  try {
    const res = await fetch(`${BOT_API_URL}/api/tempvoice?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API TempVoice GET] Bota ulaşılamadı:', err.message);
  }

  return NextResponse.json({
    settings: {
      guildId,
      enabled: false,
      creatorChannelId: null,
      categoryId: null,
      defaultName: '{user} Odası',
      defaultUserLimit: 0,
      panelEnabled: true,
    },
    voiceChannels: [],
    categories: [],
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
    const settings = body.settings || body;
    const res = await fetch(`${BOT_API_URL}/api/tempvoice`, {
      method: 'POST',
      headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ guildId, settings }),
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API TempVoice POST] Hata:', err.message);
  }

  return NextResponse.json({ error: 'Ayarlar kaydedilemedi' }, { status: 500 });
}
