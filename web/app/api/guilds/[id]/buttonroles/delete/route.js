import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackPanelsStore = globalThis.__buttonrole_store || (globalThis.__buttonrole_store = new Map());

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { panelId } = body;
    if (!panelId) {
      return NextResponse.json({ error: 'panelId eksik' }, { status: 400 });
    }

    let botDeleted = false;
    let dbDeleted = false;

    // Prisma'dan sil (guildId sahipliği ile sınırlandırılmış)
    try {
      await prisma.buttonRolePanel.deleteMany({
        where: { id: panelId, guildId },
      });
      dbDeleted = true;
    } catch (e) {}

    // Bot API'ye bildir
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/buttonroles/delete`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, panelId }),
      });
      botDeleted = botRes.ok;
    } catch (e) {}

    if ((botDeleted || dbDeleted) && fallbackPanelsStore.has(guildId)) {
      const list = fallbackPanelsStore.get(guildId) || [];
      fallbackPanelsStore.set(guildId, list.filter((p) => p.id !== panelId));
    }

    return persistResponse({ bot: botDeleted, db: dbDeleted });
  } catch (err) {
    return safeErrorResponse('Web API ButtonRoles Delete', err, 'Panel silinemedi.', 500);
  }
}
