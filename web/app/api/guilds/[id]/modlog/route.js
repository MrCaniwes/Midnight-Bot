import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__modlog_store || (globalThis.__modlog_store = new Map());

const defaultSettings = (guildId) => ({
  id: guildId,
  enabled: false,
  channelId: '',
  messageType: 'CONTAINER',

  logMessageDelete: true,
  logMessageEdit: true,
  logMemberJoin: true,
  logMemberLeave: true,
  logMemberUpdate: true,
  logRoleEvents: true,
  logChannelEvents: true,
  logVoiceEvents: true,
  logModEvents: true,
  logEmojiEvents: false,

  ignoredChannels: '',
  ignoreBots: true,
});

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/modlog?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers, cache: 'no-store',
    });
    if (botRes.ok) {
      const botData = await botRes.json();
      if (botData.settings) {
        fallbackStore.set(guildId, botData.settings);
        return NextResponse.json({ settings: botData.settings });
      }
    }
  } catch (botErr) {
    console.warn('[Web API] Bota ulaşılamadı, yerel yedek kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma veya fallbackStore
  try {
    let settings = null;
    let dbFailed = false;
    try {
      if (prisma.modLogSettings) {
        settings = await prisma.modLogSettings.findUnique({ where: { id: guildId } });
      }
    } catch (e) {
      dbFailed = true;
    }

    if (!settings && fallbackStore.has(guildId)) {
      settings = fallbackStore.get(guildId);
    }

    if (!settings && dbFailed) return loadFailedResponse();

    if (!settings) {
      settings = defaultSettings(guildId);
    }

    return NextResponse.json({ settings });
  } catch (err) {
    return safeErrorResponse('Web API ModLog GET', err, 'Mod-Log ayarları getirilemedi.', 500);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const settings = {
      ...defaultSettings(guildId),
      ...body.settings,
      id: guildId,
    };

    let savedSettings = settings;
    let botSaved = false;
    let dbSaved = false;

    // 1. Bot API'ye kaydet
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/modlog`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) {
        botSaved = true;
        const botData = await botRes.json().catch(() => ({}));
        if (botData.settings) savedSettings = botData.settings;
      }
    } catch (botErr) {
      console.warn('[Web API] Bota ayar gönderilemedi, veritabanına doğrudan yazılıyor:', botErr.message);
    }

    // 2. Prisma'ya kaydet
    try {
      if (prisma.modLogSettings) {
        await prisma.modLogSettings.upsert({
          where: { id: guildId },
          update: settings,
          create: settings,
        });
        dbSaved = true;
      }
    } catch (prismaErr) {
      console.warn('Prisma kayıt uyarısı:', prismaErr.message);
    }

    if (botSaved || dbSaved) fallbackStore.set(guildId, savedSettings);
    return persistResponse({ bot: botSaved, db: dbSaved }, { settings: savedSettings });
  } catch (err) {
    return safeErrorResponse('Web API ModLog POST', err, 'Mod-Log ayarları kaydedilemedi.', 500);
  }
}
