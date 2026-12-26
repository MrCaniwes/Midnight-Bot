import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__autoresponder_store || (globalThis.__autoresponder_store = new Map());

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/autoresponder?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers, cache: 'no-store',
    });
    if (botRes.ok) {
      const botData = await botRes.json();
      if (Array.isArray(botData.items)) {
        fallbackStore.set(guildId, botData.items);
        return NextResponse.json({ items: botData.items });
      }
    }
  } catch (botErr) {
    console.warn('[Web API] Bota ulaşılamadı, yerel yedek kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma veya fallbackStore
  try {
    let items = null;
    let dbFailed = false;
    try {
      if (prisma.autoResponder) {
        items = await prisma.autoResponder.findMany({
          where: { guildId },
          orderBy: { createdAt: 'asc' },
        });
      }
    } catch {
      dbFailed = true;
    }

    if (!items && fallbackStore.has(guildId)) {
      items = fallbackStore.get(guildId);
    }

    if (dbFailed && !fallbackStore.has(guildId)) return loadFailedResponse();
    return NextResponse.json({ items: items || [] });
  } catch (err) {
    return safeErrorResponse('Web API Autoresponder GET', err, 'Oto-Cevaplayıcı verisi getirilemedi.', 500);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { items } = body;

    if (!Array.isArray(items)) {
      return NextResponse.json({ error: 'items dizisi gerekli' }, { status: 400 });
    }

    let savedItems = null;
    let botSaved = false;
    let dbSaved = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/autoresponder`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, items }),
      });
      if (botRes.ok) {
        botSaved = true;
        const botData = await botRes.json().catch(() => ({}));
        if (Array.isArray(botData.items)) savedItems = botData.items;
      }
    } catch (botErr) {
      console.warn('[Web API] Bota ayar gönderilemedi:', botErr.message);
    }

    // Prisma senkronizasyonu
    if (!botSaved) {
      try {
        if (prisma.autoResponder) {
          await prisma.autoResponder.deleteMany({ where: { guildId } });
          if (items.length > 0) {
            await prisma.autoResponder.createMany({
              data: items.map((it) => ({
                id: it.id || `ar_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                guildId,
                trigger: it.trigger,
                matchType: it.matchType || 'EXACT',
                caseSensitive: Boolean(it.caseSensitive),
                enabled: it.enabled !== false,
                channelScope: it.channelScope || 'ALL',
                channelIds: it.channelIds || '',
                replyType: it.replyType || 'REPLY',
                messageType: it.messageType || 'NORMAL',
                normalContent: it.normalContent,
                embedTitle: it.embedTitle,
                embedDescription: it.embedDescription,
                embedColor: it.embedColor,
                embedFooter: it.embedFooter,
                containerTitle: it.containerTitle,
                containerText: it.containerText,
                containerSubText: it.containerSubText,
                hasButton: Boolean(it.hasButton),
                buttonType: it.buttonType || 'ACTION',
                buttonText: it.buttonText,
                buttonEmoji: it.buttonEmoji,
                buttonStyle: it.buttonStyle || 'PRIMARY',
                buttonUrl: it.buttonUrl,
              })),
            });
          }
          dbSaved = true;
        }
      } catch (dbErr) {
        console.warn('[Web API] Prisma veritabanına kaydedilemedi:', dbErr.message);
      }
    }

    if (botSaved || dbSaved) fallbackStore.set(guildId, savedItems || items);
    return persistResponse({ bot: botSaved, db: dbSaved }, { items: savedItems || items });
  } catch (err) {
    return safeErrorResponse('Web API Autoresponder POST', err, 'Oto-Cevaplayıcı ayarları kaydedilemedi.', 500);
  }
}
