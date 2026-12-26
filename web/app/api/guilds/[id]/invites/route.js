import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { loadFailedResponse } from '@/lib/persist';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/invites?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers, cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API Invites GET] Bota ulaşılamadı:', err.message);
  }

  return loadFailedResponse();
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const settings = body.settings || body;
    const res = await fetch(`${BOT_API_URL}/api/invites`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId, settings }),
    });

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: 'Bot API ayarları kaydedemedi.' }, { status: 500 });
  } catch (err) {
    return safeErrorResponse('Web API Invites POST', err, 'Davet ayarları kaydedilemedi.', 500);
  }
}
