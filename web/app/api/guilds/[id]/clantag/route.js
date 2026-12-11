import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';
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
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' }, { status: 401 });
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/clantag?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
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
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' }, { status: 401 });
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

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
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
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
    console.error('[Web API] ClanTag kaydetme hatası:', err);
    return NextResponse.json({ error: 'Ayarlar kaydedilemedi: ' + err.message }, { status: 500 });
  }
}
