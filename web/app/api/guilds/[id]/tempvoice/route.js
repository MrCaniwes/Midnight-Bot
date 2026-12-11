import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/tempvoice?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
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
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const settings = body.settings || body;
    const res = await fetch(`${BOT_API_URL}/api/tempvoice`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId, settings }),
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: 'Ayarlar kaydedilemedi.' }, { status: 500 });
  } catch (err) {
    return safeErrorResponse('Web API TempVoice POST', err, 'Özel ses odası ayarları kaydedilemedi.', 500);
  }
}
