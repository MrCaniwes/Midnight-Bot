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
    const res = await fetch(`${BOT_API_URL}/api/ai/memories?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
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
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const guildId = params.id;
  try {
    const body = await request.json();
    const res = await fetch(`${BOT_API_URL}/api/ai/memories`, {
      method: 'POST',
      headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ guildId, userId: body.userId, data: body.data }),
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API AI Memories POST] Hata:', err.message);
  }

  return NextResponse.json({ error: 'Kaydedilemedi' }, { status: 500 });
}

export async function DELETE(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const guildId = params.id;
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!guildId || !userId) {
    return NextResponse.json({ error: 'guildId ve userId gerekli.' }, { status: 400 });
  }

  try {
    const res = await fetch(`${BOT_API_URL}/api/ai/memories?guildId=${guildId}&userId=${userId}`, {
      method: 'DELETE', headers: botApiHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API AI Memories DELETE] Hata:', err.message);
  }

  return NextResponse.json({ success: false }, { status: 500 });
}
