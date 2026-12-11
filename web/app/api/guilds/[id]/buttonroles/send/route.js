import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { panelId, channelId } = body;
    if (!panelId || !channelId) {
      return NextResponse.json({ error: 'panelId ve channelId gereklidir.' }, { status: 400 });
    }

    const botRes = await fetch(`${BOT_API_URL}/api/buttonroles/send`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId, panelId, channelId }),
    });

    const data = await botRes.json();
    if (!botRes.ok || !data.success) {
      return NextResponse.json({ error: data.error || 'Bot mesajı gönderemedi.' }, { status: botRes.status || 400 });
    }

    return NextResponse.json({ success: true, messageId: data.messageId, channelId: data.channelId });
  } catch (err) {
    return safeErrorResponse('Web API ButtonRoles Send', err, 'Bota ulaşılamadı.', 500);
  }
}
