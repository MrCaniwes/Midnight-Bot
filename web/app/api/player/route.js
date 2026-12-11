import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySession } from '@/lib/session';
import { botApiHeaders } from '@/lib/botFetch';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET(request) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  const user = await verifySession(session?.value);

  if (!user || !user.id) {
    return NextResponse.json(
      { error: 'Müzik oynatıcısını görüntülemek için Discord ile giriş yapmalısınız.' },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') || searchParams.get('type') || 'status';
  const guildId = searchParams.get('guildId') || '';
  const q = searchParams.get('query') || searchParams.get('q') || '';
  const userId = user.id;

  try {
    let endpoint = `${BOT_API_URL}/api/player/status`;
    if (action === 'search') {
      endpoint = `${BOT_API_URL}/api/player/search?q=${encodeURIComponent(q)}`;
    } else {
      const params = new URLSearchParams();
      if (guildId) params.append('guildId', guildId);
      params.append('userId', userId);
      endpoint += `?${params.toString()}`;
    }

    const res = await fetch(endpoint, {
      headers: botApiHeaders(),
      cache: 'no-store',
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    return NextResponse.json(
      { error: 'Bota ulaşılamadı. Botun çalıştığından emin olun.', details: error.message },
      { status: 502 }
    );
  }
}

export async function POST(request) {
  try {
    const cookieStore = cookies();
    const session = cookieStore.get('midnight_user');
    const user = await verifySession(session?.value);

    if (!user || !user.id) {
      return NextResponse.json(
        { error: 'Müzik kontrolü için Discord ile giriş yapmalısınız.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    body.userId = user.id;
    body.username = user.username;

    const res = await fetch(`${BOT_API_URL}/api/player/action`, {
      method: 'POST',
      headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    return NextResponse.json(
      { error: 'İşlem bota iletilemedi.', details: error.message },
      { status: 502 }
    );
  }
}
