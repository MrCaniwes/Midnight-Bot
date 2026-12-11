import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';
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
    const botRes = await fetch(`${BOT_API_URL}/api/guard?guildId=${guildId}`, {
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
    console.warn('[Web API] Bota ulaşılamadı (guard), veritabanı kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma / Fallback Store
  try {
    let settings = null;
    try {
      settings = await prisma.guardSettings.findUnique({ where: { id: guildId } });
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
    try {
      await prisma.guardSettings.upsert({
        where: { id: guildId },
        update: settings,
        create: settings,
      });
    } catch (prismaErr) {
      console.warn('[Web API] Prisma Guard kaydı başarısız, belleğe yazılıyor:', prismaErr.message);
    }

    fallbackStore.set(guildId, settings);

    // 2. Bot API Bildir
    let botNotified = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/guard`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) botNotified = true;
    } catch (e) {
      console.warn('[Web API] Bot API guard ayarları senkronizasyon hatası:', e.message);
    }

    return NextResponse.json({
      success: true,
      botNotified,
      settings,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
