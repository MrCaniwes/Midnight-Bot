import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__autorole_store || (globalThis.__autorole_store = new Map());

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  // 1. Önce doğrudan bota sor (bot hem veritabanını hem kendi canlı önbelleğini bilir)
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/autorole?guildId=${encodeURIComponent(guildId)}`, {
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

  // 2. Bot API ulaşılamazsa Prisma veya fallbackStore
  try {
    let settings = null;
    let dbFailed = false;
    try {
      settings = await prisma.autoRole.findUnique({ where: { id: guildId } });
    } catch (e) {
      dbFailed = true;
    }

    if (!settings && fallbackStore.has(guildId)) {
      settings = fallbackStore.get(guildId);
    }

    if (!settings && dbFailed) return loadFailedResponse();

    if (!settings) {
      settings = {
        id: guildId,
        enabled: false,
        roleId: '',
        channelId: '',
        sendMessage: false,
        messageType: 'EMBED',
        normalContent: '<kullanıcıetiket> sunucuya katıldı ve <roletiket> rolü verildi! 🎉',
        embedTitle: '🎉 Otomatik Rol Verildi!',
        embedDescription:
          '<kullanıcıetiket> sunucumuza hoş geldin! Sana <roletiket> rolü başarıyla tanımlandı.\n\nSeninle birlikte **<üyesayısı>** kişi olduk!',
        embedColor: '#5865F2',
        embedFooter: 'Midnight Otorol Sistemi',
        containerTitle: '📦 Yeni Üye Katıldı & Rol Tanımlandı',
        containerText:
          'Discord.js Components V2 mimarisiyle hazırlanan ContainerBuilder kutusu.\n---\n• **Kullanıcı:** <kullanıcıetiket>\n• **Verilen Rol:** <roletiket>\n---\n• **Toplam Üye:** **<üyesayısı>** kişi olduk!',
        containerSubText: '*Midnight Network • discord.js Components V2*',
        outsideText: '',
        hasButton: true,
        buttonType: 'ACTION',
        buttonText: 'Aramıza Hoş Geldin!',
        buttonEmoji: '👋',
        buttonStyle: 'PRIMARY',
        buttonUrl: 'https://mrcaniwes.store',
      };
    }

    return NextResponse.json({ settings });
  } catch (err) {
    return safeErrorResponse('Web API Autorole GET', err, 'Otorol ayarları getirilemedi.', 500);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { settings } = body;

    if (!settings) {
      return NextResponse.json({ error: 'settings verisi gerekli' }, { status: 400 });
    }

    // 1. Doğrudan Bota Gönder (Bot anında kendi belleğine ve veritabanına yazar)
    let savedSettings = null;
    let botSaved = false;
    let dbSaved = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/autorole`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) {
        botSaved = true;
        const botData = await botRes.json().catch(() => ({}));
        if (botData.settings) {
          savedSettings = botData.settings;
        }
      }
    } catch (botErr) {
      console.warn('[Web API] Bota iletilemedi:', botErr.message);
    }

    // 2. Prisma ile de kaydetmeyi dene
    try {
      const payload = {
        enabled: Boolean(settings.enabled),
        roleId: settings.roleId || null,
        channelId: settings.channelId || null,
        sendMessage: Boolean(settings.sendMessage),
        messageType: settings.messageType || 'EMBED',
        normalContent: settings.normalContent || '',
        embedTitle: settings.embedTitle || '',
        embedDescription: settings.embedDescription || '',
        embedColor: settings.embedColor || '#5865F2',
        embedFooter: settings.embedFooter || '',
        containerTitle: settings.containerTitle || '📦 Yeni Üye Katıldı & Rol Tanımlandı',
        containerText: settings.containerText || '',
        containerSubText: settings.containerSubText || '',
        outsideText: settings.outsideText || '',
        hasButton: settings.hasButton !== false,
        buttonType: settings.buttonType || 'ACTION',
        buttonText: settings.buttonText || 'Aramıza Hoş Geldin!',
        buttonEmoji: settings.buttonEmoji || '👋',
        buttonStyle: settings.buttonStyle || 'PRIMARY',
        buttonUrl: settings.buttonUrl || 'https://mrcaniwes.store',
      };

      const updated = await prisma.autoRole.upsert({
        where: { id: guildId },
        update: payload,
        create: { id: guildId, ...payload },
      });
      savedSettings = updated;
      dbSaved = true;
    } catch (prismaErr) {
      console.warn('[Web API] Prisma kaydetme uyarısı:', prismaErr.message);
    }

    const result = savedSettings || { id: guildId, ...settings };
    if (botSaved || dbSaved) fallbackStore.set(guildId, result);
    return persistResponse({ bot: botSaved, db: dbSaved }, { settings: result });
  } catch (err) {
    return safeErrorResponse('Web API Autorole POST', err, 'Otorol ayarları kaydedilemedi.', 500);
  }
}
