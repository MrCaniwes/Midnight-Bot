import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/reactionroles?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API ReactionRoles GET', err, 'Emoji rol panelleri alınamadı.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const res = await fetch(`${BOT_API_URL}/api/reactionroles`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, guildId }),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API ReactionRoles POST', err, 'Emoji rol işlemi başarısız oldu.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const panelId = searchParams.get('panelId');
  if (!panelId) {
    return NextResponse.json({ error: 'panelId gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/reactionroles?guildId=${encodeURIComponent(guildId)}&panelId=${encodeURIComponent(panelId)}`,
      {
        method: 'DELETE',
        headers: auth.headers,
      }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API ReactionRoles DELETE', err, 'Panel silinemedi.', 500);
  }
}
