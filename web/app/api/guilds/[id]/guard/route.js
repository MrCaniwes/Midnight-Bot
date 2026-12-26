import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__guard_store || (globalThis.__guard_store = new Map());

const defaultSettings = (guildId) => ({
  id: guildId,
  enabled: false,
  logChannelId: '',
  jailRoleId: '',
  exemptRoleIds: '',
  exemptChannelIds: '',

  // 1. Tuzak Kanalı
  honeypotEnabled: false,
  honeypotChannelId: '',
  honeypotAction: 'JAIL',

  // 2. Spam Koruması
  antiSpamEnabled: false,
  spamThreshold: 5,
  spamAction: 'TIMEOUT',

  // 3. Küfür / Argo Koruması
  antiProfanityEnabled: false,
  customBlacklistWords: '',

  // 4. Büyük Harf Koruması
  antiCapsEnabled: false,
  capsPercentage: 70,

  // 5. Fake / Yeni Hesap Koruması
  fakeAccountEnabled: false,
  minAccountAgeDays: 7,
  fakeAccountAction: 'JAIL',

  // 6. Limit Koruması
  rateLimitEnabled: false,
  maxChannelDeletes: 3,
  maxRoleDeletes: 3,
  maxBans: 5,
  rateLimitAction: 'STRIP_ROLES',

  // 7. Reklam / Link Engelleyici
  antiLinkEnabled: false,
  blockInvites: true,
  blockAllLinks: false,
});

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/guard?guildId=${encodeURIComponent(guildId)}`, {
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
    console.warn('[Web API] Bota ulaşılamadı (guard), veritabanı kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma / Fallback Store
  try {
    let settings = null;
    let dbFailed = false;
    try {
      settings = await prisma.guardSettings.findUnique({ where: { id: guildId } });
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
    return safeErrorResponse('Web API GET', err, 'Ayarlar getirilemedi.', 500);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const settings = {
      ...defaultSettings(guildId),
      ...body,
      id: guildId,
      enabled: Boolean(body.enabled),
      logChannelId: body.logChannelId || '',
      jailRoleId: body.jailRoleId || '',
      exemptRoleIds: body.exemptRoleIds || '',
      exemptChannelIds: body.exemptChannelIds || '',

      honeypotEnabled: Boolean(body.honeypotEnabled),
      honeypotChannelId: body.honeypotChannelId || '',
      honeypotAction: body.honeypotAction || 'JAIL',

      antiSpamEnabled: Boolean(body.antiSpamEnabled),
      spamThreshold: Number(body.spamThreshold) || 5,
      spamAction: body.spamAction || 'TIMEOUT',

      antiProfanityEnabled: Boolean(body.antiProfanityEnabled),
      customBlacklistWords: body.customBlacklistWords || '',

      antiCapsEnabled: Boolean(body.antiCapsEnabled),
      capsPercentage: Number(body.capsPercentage) || 70,

      fakeAccountEnabled: Boolean(body.fakeAccountEnabled),
      minAccountAgeDays: Number(body.minAccountAgeDays) || 7,
      fakeAccountAction: body.fakeAccountAction || 'JAIL',

      rateLimitEnabled: Boolean(body.rateLimitEnabled),
      maxChannelDeletes: Number(body.maxChannelDeletes) || 3,
      maxRoleDeletes: Number(body.maxRoleDeletes) || 3,
      maxBans: Number(body.maxBans) || 5,
      rateLimitAction: body.rateLimitAction || 'STRIP_ROLES',

      antiLinkEnabled: Boolean(body.antiLinkEnabled),
      blockInvites: Boolean(body.blockInvites !== false),
      blockAllLinks: Boolean(body.blockAllLinks),
    };

    // 1. Prisma Kaydet
    let dbSaved = false;
    try {
      await prisma.guardSettings.upsert({
        where: { id: guildId },
        update: settings,
        create: settings,
      });
      dbSaved = true;
    } catch (prismaErr) {
      console.warn('[Web API] Prisma Guard kaydı başarısız:', prismaErr.message);
    }

    // 2. Bot API Bildir
    let botNotified = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/guard`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) botNotified = true;
    } catch (e) {
      console.warn('[Web API] Bot API guard ayarları senkronizasyon hatası:', e.message);
    }

    if (botNotified || dbSaved) fallbackStore.set(guildId, settings);
    return persistResponse({ bot: botNotified, db: dbSaved }, { settings });
  } catch (err) {
    return safeErrorResponse('Web API Guard POST', err, 'Koruma ayarları kaydedilemedi.', 500);
  }
}
