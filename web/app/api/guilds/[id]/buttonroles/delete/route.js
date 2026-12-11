import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackPanelsStore = globalThis.__buttonrole_store || (globalThis.__buttonrole_store = new Map());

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
    const { panelId } = body;
    if (!panelId) {
      return NextResponse.json({ error: 'panelId eksik' }, { status: 400 });
    }

    // Bellekten sil
    if (fallbackPanelsStore.has(guildId)) {
      const list = fallbackPanelsStore.get(guildId) || [];
      fallbackPanelsStore.set(guildId, list.filter((p) => p.id !== panelId));
    }

    // Prisma'dan sil
    try {
      await prisma.buttonRolePanel.delete({
        where: { id: panelId },
      });
    } catch (e) {}

    // Bot API'ye bildir
    try {
      await fetch(`${BOT_API_URL}/api/buttonroles/delete`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ guildId, panelId }),
      });
    } catch (e) {}

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
