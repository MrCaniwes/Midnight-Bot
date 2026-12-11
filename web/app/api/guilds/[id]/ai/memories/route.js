import { NextResponse } from 'next/server';
import { requireGuildManager, isValidSnowflake, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/ai/memories?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API AI Memories GET] Bota ulaşılamadı:', err.message);
  }

  return NextResponse.json({ success: true, memories: [] });
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const targetUserId = body.targetUserId || body.userId;
    if (!isValidSnowflake(targetUserId)) {
      return NextResponse.json({ error: 'Geçerli bir targetUserId gerekli.' }, { status: 400 });
    }

    const res = await fetch(`${BOT_API_URL}/api/ai/memories`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId, userId: targetUserId, data: body.data }),
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: 'Kaydedilemedi.' }, { status: res.status || 500 });
  } catch (err) {
    return safeErrorResponse('Web API AI Memories POST', err, 'Hafıza kaydedilemedi.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const targetUserId = searchParams.get('targetUserId') || searchParams.get('userId');

  if (!isValidSnowflake(targetUserId)) {
    return NextResponse.json({ error: 'Geçerli bir targetUserId gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/ai/memories?guildId=${encodeURIComponent(guildId)}&userId=${encodeURIComponent(targetUserId)}`,
      {
        method: 'DELETE',
        headers: auth.headers,
      }
    );
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ success: false, error: 'Silinemedi.' }, { status: res.status || 500 });
  } catch (err) {
    return safeErrorResponse('Web API AI Memories DELETE', err, 'Hafıza silinemedi.', 500);
  }
}
