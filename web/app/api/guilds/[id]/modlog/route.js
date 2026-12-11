import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';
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
    const botRes = await fetch(`${BOT_API_URL}/api/modlog?guildId=${guildId}`, {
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
    console.warn('[Web API] Bota ulaşılamadı, yerel yedek kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma veya fallbackStore
  try {
    let settings = null;
    try {
      if (prisma.modLogSettings) {
        settings = await prisma.modLogSettings.findUnique({ where: { id: guildId } });
      }
    } catch (e) {}

    if (!settings && fallbackStore.has(guildId)) {
      settings = fallbackStore.get(guildId);
    }

    if (!settings) {
      settings = defaultSettings(guildId);
    }

    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json({ error: 'Mod-Log ayarları getirilemedi', details: err.message }, { status: 500 });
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
      ...body.settings,
      id: guildId,
    };

    fallbackStore.set(guildId, settings);

    // 1. Bot API'ye kaydet
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/modlog`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) {
        const botData = await botRes.json();
        if (botData.settings) {
          fallbackStore.set(guildId, botData.settings);
        }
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
      }
    } catch (prismaErr) {
      console.warn('Prisma kayıt uyarısı:', prismaErr.message);
    }

    return NextResponse.json({ success: true, settings });
  } catch (err) {
    console.error('Mod-Log kaydetme hatası:', err);
    return NextResponse.json({ error: 'Ayarlar kaydedilemedi', details: err.message }, { status: 500 });
  }
}
