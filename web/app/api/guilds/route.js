import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySession } from '@/lib/session';
import { botApiHeaders } from '@/lib/botFetch';
import { safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET() {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  const user = await verifySession(session?.value);

  if (!user || !user.id) {
    return NextResponse.json(
      { error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' },
      { status: 401 }
    );
  }

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/auth/user-guilds?userId=${encodeURIComponent(user.id)}`,
      {
        headers: botApiHeaders(),
        cache: 'no-store',
      }
    );
    const data = await res.json();
    return NextResponse.json({
      guilds: data.guilds || [],
    });
  } catch (err) {
    return safeErrorResponse('Web API Guilds', err, 'Bota ulaşılamadı.', 502);
  }
}
