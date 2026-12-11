import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore =
  globalThis.__streams_store || (globalThis.__streams_store = new Map());

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const botRes = await fetch(`${BOT_API_URL}/api/streams?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers, cache: 'no-store',
    });
    if (botRes.ok) {
      const data = await botRes.json();
      if (Array.isArray(data.items)) {
        fallbackStore.set(guildId, data.items);
        return NextResponse.json({ items: data.items });
      }
    }
  } catch (err) {
    console.warn('[Web API] Bot API streams çekilemedi:', err.message);
  }

  try {
    let items = [];
    try {
      items = await prisma.streamNotification.findMany({
        where: { guildId },
        orderBy: { createdAt: 'desc' },
      });
    } catch {}

    if (items.length === 0 && fallbackStore.has(guildId)) {
      items = fallbackStore.get(guildId) || [];
    }

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: fallbackStore.get(guildId) || [] });
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();

    if (body.action === 'test') {
      const testRes = await fetch(`${BOT_API_URL}/api/streams`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          guildId,
          item: body.item,
        }),
      });
      const testData = await testRes.json().catch(() => ({}));
      if (!testRes.ok) {
        return NextResponse.json(
          { error: testData.error || 'Test bildirimi gönderilemedi.' },
          { status: 400 }
        );
      }
      return NextResponse.json({ success: true });
    }

    const raw = body.item || body;
    const itemData = {
      id: raw.id || `str_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      guildId,
      channelId: raw.channelId || '',
      platform: String(raw.platform || 'KICK').toUpperCase(),
      username: String(raw.username || '').trim(),
      displayName: String(raw.displayName || '').trim(),
      mentionRoleId: String(raw.mentionRoleId || ''),
      customMessage:
        raw.customMessage ||
        '🔴 **{yayinci}** şu an **{platform}** üzerinde yayında! Kaçırma!',
      enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : true,
      isLive: Boolean(raw.isLive),
      lastNotifiedId: raw.lastNotifiedId || null,
    };

    try {
      await prisma.streamNotification.upsert({
        where: { id: itemData.id },
        update: itemData,
        create: itemData,
      });
    } catch (e) {
      console.warn('[Web API] Prisma StreamNotification kayıt hatası:', e.message);
    }

    let botNotified = false;
    let savedItem = itemData;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/streams`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          guildId,
          item: itemData,
        }),
      });
      if (botRes.ok) {
        botNotified = true;
        const botJson = await botRes.json().catch(() => ({}));
        if (botJson.item) savedItem = botJson.item;
      }
    } catch {}

    const list = fallbackStore.get(guildId) || [];
    const idx = list.findIndex((x) => x.id === savedItem.id);
    if (idx >= 0) list[idx] = savedItem;
    else list.unshift(savedItem);
    fallbackStore.set(guildId, list);

    return NextResponse.json({ success: true, item: savedItem, botNotified });
  } catch (err) {
    return safeErrorResponse('Web API Streams POST', err, 'Yayın bildirimi kaydedilemedi.', 500);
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
    await prisma.streamNotification
      .deleteMany({ where: { id, guildId } })
      .catch(() => {});

    try {
      await fetch(`${BOT_API_URL}/api/streams?guildId=${encodeURIComponent(guildId)}&id=${encodeURIComponent(id)}`, {
        method: 'DELETE', headers: auth.headers,
      });
    } catch {}

    const list = fallbackStore.get(guildId) || [];
    fallbackStore.set(
      guildId,
      list.filter((s) => s.id !== id)
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    return safeErrorResponse('Web API Streams DELETE', err, 'Yayın bildirimi silinemedi.', 500);
  }
}
