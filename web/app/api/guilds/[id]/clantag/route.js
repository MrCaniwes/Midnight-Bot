import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__clantag_store || (globalThis.__clantag_store = new Map());

const defaultSettings = (guildId) => ({
  id: guildId,
  enabled: false,
  roleId: '',
  logChannelId: '',
  tagText: '',
  checkClanTag: true,
  checkNameTag: false,
  messageType: 'CONTAINER',
  addMessageTitle: '🎗️ Sunucu Etiketi Alındı!',
  addMessageDesc: '<kullanıcı> sunucu etiketimizi profiline eklediği için yetkilendirildi.',
  removeMessageTitle: '🎗️ Sunucu Etiketi Çıkarıldı',
  removeMessageDesc: '<kullanıcı> sunucu etiketini profilinden çıkardığı için yetkileri alındı.',
});

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/clantag?guildId=${encodeURIComponent(guildId)}`, {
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
    console.warn('[Web API] Bota ulaşılamadı (clantag), veritabanı kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma / Fallback Store
  try {
    let settings = null;
    try {
      settings = await prisma.clanTagSettings.findUnique({ where: { id: guildId } });
    } catch (e) {}

    if (!settings && fallbackStore.has(guildId)) {
      settings = fallbackStore.get(guildId);
    }

    if (!settings) {
      settings = defaultSettings(guildId);
    }

    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json({ settings: defaultSettings(guildId) });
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
      ...body,
      id: guildId,
      enabled: Boolean(body.enabled),
      roleId: body.roleId || '',
      logChannelId: body.logChannelId || '',
      tagText: body.tagText || '',
      checkClanTag: body.checkClanTag !== undefined ? Boolean(body.checkClanTag) : true,
      checkNameTag: body.checkNameTag !== undefined ? Boolean(body.checkNameTag) : false,
      messageType: body.messageType || 'CONTAINER',
      addMessageTitle: body.addMessageTitle || '🎗️ Sunucu Etiketi Alındı!',
      addMessageDesc: body.addMessageDesc || '<kullanıcı> sunucu etiketimizi profiline eklediği için yetkilendirildi.',
      removeMessageTitle: body.removeMessageTitle || '🎗️ Sunucu Etiketi Çıkarıldı',
      removeMessageDesc: body.removeMessageDesc || '<kullanıcı> sunucu etiketini profilinden çıkardığı için yetkileri alındı.',
    };

    fallbackStore.set(guildId, settings);

    // 1. Bot API'ye kaydet
    let botSaved = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/clantag`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) {
        botSaved = true;
      }
    } catch (botErr) {
      console.warn('[Web API] Bota kaydedilemedi (clantag):', botErr.message);
    }

    // 2. Prisma'ya kaydet
    try {
      await prisma.clanTagSettings.upsert({
        where: { id: guildId },
        update: settings,
        create: settings,
      });
    } catch (prismaErr) {
      console.warn('[Web API] Prisma upsert uyarısı (clantag):', prismaErr.message);
    }

    return NextResponse.json({ success: true, settings });
  } catch (err) {
    return safeErrorResponse('Web API ClanTag POST', err, 'Ayarlar kaydedilemedi.', 500);
  }
}
