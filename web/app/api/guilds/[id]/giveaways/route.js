import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore =
  globalThis.__giveaways_store || (globalThis.__giveaways_store = new Map());

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const botRes = await fetch(`${BOT_API_URL}/api/giveaways?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    if (botRes.ok) {
      const data = await botRes.json();
      if (Array.isArray(data.giveaways)) {
        fallbackStore.set(guildId, data.giveaways);
        return NextResponse.json({ giveaways: data.giveaways });
      }
    }
  } catch (err) {
    console.warn('[Web API] Bot API giveaways çekilemedi:', err.message);
  }

  try {
    let giveaways = [];
    let dbFailed = false;
    try {
      giveaways = await prisma.giveaway.findMany({
        where: { guildId },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      dbFailed = true;
    }

    if (giveaways.length === 0 && fallbackStore.has(guildId)) {
      giveaways = fallbackStore.get(guildId) || [];
    }

    if (dbFailed && !fallbackStore.has(guildId)) return loadFailedResponse();
    return NextResponse.json({ giveaways });
  } catch {
    return NextResponse.json({ giveaways: fallbackStore.get(guildId) || [] });
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();

    const botRes = await fetch(`${BOT_API_URL}/api/giveaways`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...body,
        guildId,
        hostUserId: auth.user.id,
      }),
    });

    const data = await botRes.json().catch(() => ({}));
    if (!botRes.ok) {
      return NextResponse.json(
        { error: data.error || 'Çekiliş işlemi başarısız oldu.' },
        { status: botRes.status || 400 }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return safeErrorResponse('Web API Giveaways POST', err, 'Çekiliş işlemi başarısız oldu.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'id eksik' }, { status: 400 });
  }

  try {
    let botDeleted = false;
    const dbDeleted = await prisma.giveaway
      .deleteMany({ where: { id, guildId } })
      .then(() => true)
      .catch(() => false);

    try {
      const botRes = await fetch(`${BOT_API_URL}/api/giveaways?guildId=${encodeURIComponent(guildId)}&id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: auth.headers,
      });
      botDeleted = botRes.ok;
    } catch {}

    if (!botDeleted && !dbDeleted) return persistResponse({ bot: false, db: false });

    const list = fallbackStore.get(guildId) || [];
    fallbackStore.set(
      guildId,
      list.filter((g) => g.id !== id)
    );

    return persistResponse({ bot: botDeleted, db: dbDeleted });
  } catch (err) {
    return safeErrorResponse('Web API Giveaways DELETE', err, 'Çekiliş silinemedi.', 500);
  }
}
