import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/guild-assets?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API GuildAssets GET', err, 'Emoji ve sticker listesi alınamadı.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const res = await fetch(`${BOT_API_URL}/api/guild-assets`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, guildId }),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API GuildAssets POST', err, 'Emoji/Sticker işlemi başarısız oldu.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type');
  const id = searchParams.get('id');
  if (!type || !id) {
    return NextResponse.json({ error: 'type ve id parametreleri gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/guild-assets?guildId=${encodeURIComponent(guildId)}&type=${encodeURIComponent(
        type
      )}&id=${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: auth.headers,
      }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API GuildAssets DELETE', err, 'Silme işlemi başarısız oldu.', 500);
  }
}
