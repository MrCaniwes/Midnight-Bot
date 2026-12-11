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
    const res = await fetch(`${BOT_API_URL}/api/invites?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API Invites GET] Bota ulaşılamadı:', err.message);
  }

  return NextResponse.json({
    settings: {
      guildId,
      enabled: true,
      channelId: null,
      leaveChannelId: null,
      fakeThresholdDays: 7,
      messageType: 'EMBED',
      welcomeMessage: '🎉 {user} sunucuya katıldı! Davet eden: {inviter} (**{total}** davet)',
      leaveMessage: '📤 {user} aramızdan ayrıldı. Davet eden: {inviter} (Kalan: **{total}** davet)',
      vanityMessage: '🎉 {user} sunucuya **Özel URL (Vanity)** ile katıldı!',
      directMessage: '🎉 {user} sunucuya doğrudan veya bot ile katıldı!',
      embedTitle: '📥 Yeni Üye Katıldı!',
      embedColor: '#5865F2',
      rewards: [],
    },
    leaderboard: [],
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
    const settings = body.settings || body;
    const res = await fetch(`${BOT_API_URL}/api/invites`, {
      method: 'POST',
      headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ guildId, settings }),
    });

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
    return NextResponse.json({ error: 'Bot API ayarları kaydedemedi.' }, { status: 500 });
  } catch (err) {
    return NextResponse.json({ error: 'Sunucu hatası: ' + err.message }, { status: 500 });
  }
}
