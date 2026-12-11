import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function POST(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  try {
    const body = await request.json();
    const { panelId, channelId } = body;
    if (!panelId || !channelId) {
      return NextResponse.json({ error: 'panelId ve channelId gereklidir.' }, { status: 400 });
    }

    const botRes = await fetch(`${BOT_API_URL}/api/buttonroles/send`, {
      method: 'POST',
      headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ guildId, panelId, channelId }),
    });

    const data = await botRes.json();
    if (!botRes.ok || !data.success) {
      return NextResponse.json({ error: data.error || 'Bot mesajı gönderemedi.' }, { status: botRes.status || 400 });
    }

    return NextResponse.json({ success: true, messageId: data.messageId, channelId: data.channelId });
  } catch (err) {
    return NextResponse.json({ error: 'Bota ulaşılamadı: ' + err.message }, { status: 500 });
  }
}
