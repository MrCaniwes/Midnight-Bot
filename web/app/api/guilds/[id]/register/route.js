import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__register_store || (globalThis.__register_store = new Map());

const defaultSettings = (guildId) => ({
  id: guildId,
  enabled: false,

  registerChannelId: '',
  chatChannelId: '',
  staffRoleId: '',
  unregisteredRoleId: '',

  genderMode: true,
  maleRoleId: '',
  femaleRoleId: '',
  registeredRoleId: '',

  autoRename: true,
  nameFormat: '{isim} | {yaş}',
  ageRequired: false,

  welcomePingText: '{yetkilirol}, {kullanıcı} sunucuya giriş yaptı.',
  welcomeTitle: '👋 Yeni Bir Kullanıcı Katıldı, {kullanıcıadı}!',
  welcomeSubtitle: '{sunucuadı}',
  welcomeDescription: '{sunucuadı} sunucumuza hoş geldin **{kullanıcıadı}**!\nSeninle birlikte **{üyesayısı}** kişiyiz. Kayıt olmak için {yetkilirol} rolündeki yetkililerimizi beklemen yeterlidir.',
  welcomeColor: '#3B82F6',
  welcomeFooter: 'Midnight Kayıt Sistemi',

  successTitle: 'Kayıt Yapıldı!',
  successColor: '#10B981',

  chatWelcomeTitle: 'Kayıt Yapıldı!',
  chatWelcomeText: '{kullanıcı} aramıza {roller} rolleriyle katıldı.\n\n• **Kaydı Gerçekleştiren Yetkili:** {yetkili}\n• **Aramıza Hoş Geldin:** {kullanıcı}',
  chatWelcomeColor: '#8B5CF6',
  chatWelcomeFooter: 'Midnight Kayıt Sistemi',
});

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/register?guildId=${encodeURIComponent(guildId)}`, {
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
      if (prisma?.registerSettings) {
        settings = await prisma.registerSettings.findUnique({
          where: { id: guildId },
        });
      }
    } catch (e) {
      dbFailed = true;
    }

    if (!settings && dbFailed && !fallbackStore.has(guildId)) return loadFailedResponse();
    if (!settings) {
      settings = fallbackStore.get(guildId) || defaultSettings(guildId);
    }

    return NextResponse.json({ settings });
  } catch (err) {
    return safeErrorResponse('Web API Register GET', err, 'Ayarlar getirilemedi.', 500);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const settings = body.settings || body;

    // 1. Bot API'ye kaydet
    let botOk = false;
    let dbSaved = false;
    let botSaved = null;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/register`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) {
        botOk = true;
        const botData = await botRes.json().catch(() => ({}));
        botSaved = botData.settings;
      }
    } catch (botErr) {
      console.warn('[Web API] Bota kaydedilemedi:', botErr.message);
    }

    // 2. Prisma veya fallbackStore'a kaydet
    let savedSettings = botSaved || settings;
    try {
      if (prisma?.registerSettings) {
        savedSettings = await prisma.registerSettings.upsert({
          where: { id: guildId },
          update: settings,
          create: { id: guildId, ...settings },
        });
        dbSaved = true;
      }
    } catch (dbErr) {
      console.warn('[Web API] Prisma kayıt uyarısı:', dbErr.message);
    }

    if (botOk || dbSaved) fallbackStore.set(guildId, savedSettings);
    return persistResponse({ bot: botOk, db: dbSaved }, { settings: savedSettings });
  } catch (err) {
    return safeErrorResponse('Web API Register POST', err, 'Ayarlar kaydedilemedi.', 500);
  }
}
