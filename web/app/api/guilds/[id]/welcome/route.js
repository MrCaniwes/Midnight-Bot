import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__welcome_store || (globalThis.__welcome_store = new Map());

function getDefaultSettings(guildId) {
  return {
    id: guildId,
    welcomeEnabled: false,
    welcomeChannelId: '',
    welcomeMessageType: 'CONTAINER',
    welcomeNormalContent: '👋 <kullanıcıetiket> aramıza katıldı! Sunucumuza hoş geldin!',
    welcomeEmbedTitle: '👋 Sunucumuza Hoş Geldin!',
    welcomeEmbedDescription:
      '<kullanıcıetiket> aramıza katıldı!\n\nSeninle birlikte **<üyesayısı>** kişi olduk. Kuralları okumayı unutma!',
    welcomeEmbedColor: '#10B981',
    welcomeEmbedFooter: 'Midnight Hoş Geldin Sistemi',
    welcomeContainerTitle: '👋 Yeni Bir Üye Katıldı!',
    welcomeContainerText:
      'Sunucumuza hoş geldin <kullanıcıetiket>!\n---\n• **Kullanıcı:** <kullanıcıetiket>\n• **Sunucu:** <sunucuadı>\n• **Toplam Üye:** **<üyesayısı>** kişi olduk!\n---\nKeyifli vakit geçirmeni dileriz.',
    welcomeContainerSubText: '*Midnight Network • Hoş Geldin Bildirimi*',
    welcomeOutsideText: '',
    welcomeHasButton: true,
    welcomeButtonType: 'ACTION',
    welcomeButtonText: 'Aramıza Hoş Geldin!',
    welcomeButtonEmoji: '👋',
    welcomeButtonStyle: 'SUCCESS',
    welcomeButtonUrl: 'https://mrcaniwes.store',

    leaveEnabled: false,
    leaveChannelId: '',
    leaveMessageType: 'CONTAINER',
    leaveNormalContent: '👋 <kullanıcıadı> sunucumuzdan ayrıldı. Görüşmek üzere...',
    leaveEmbedTitle: '👋 Güle Güle...',
    leaveEmbedDescription: '**<kullanıcıadı>** aramızdan ayrıldı.\n\nKalan üye sayısı: **<üyesayısı>**',
    leaveEmbedColor: '#EF4444',
    leaveEmbedFooter: 'Midnight Ayrılış Bildirimi',
    leaveContainerTitle: '🚪 Bir Üye Aramızdan Ayrıldı',
    leaveContainerText:
      '**<kullanıcıadı>** sunucumuzdan ayrıldı.\n---\n• **Ayrılan:** <kullanıcıadı>\n• **Kalan Üye Sayısı:** **<üyesayısı>**\n---\nKendisine hayatında başarılar dileriz.',
    leaveContainerSubText: '*Midnight Network • Ayrılış Bildirimi*',
    leaveOutsideText: '',
    leaveHasButton: false,
    leaveButtonType: 'ACTION',
    leaveButtonText: 'Görüşmek Üzere',
    leaveButtonEmoji: '👋',
    leaveButtonStyle: 'SECONDARY',
    leaveButtonUrl: 'https://mrcaniwes.store',
    welcomeImageConfig: {
      bgColor: '#0B0709',
      accentColor: '#10B981',
      bgImageUrl: '',
      overlayOpacity: 0.45,
      showArcs: true,
      borderRadius: 24,
      avatar: { enabled: true, x: 450, y: 112, size: 116, borderColor: '#10B981', borderWidth: 3, glow: true },
      username: { enabled: true, x: 450, y: 224, fontSize: 42, color: '#FFFFFF', align: 'middle' },
      subtitle: { enabled: true, text: '<kullanıcıadı> sunucuya katıldı!', x: 450, y: 266, fontSize: 20, color: '#A1A1AA', align: 'middle' },
      serverInfo: { enabled: true, showServerName: true, showMemberCount: true, memberLabel: 'Üye', x: 450, y: 344, fontSize: 16, color: '#E4E4E7', showPill: true },
    },
    leaveImageConfig: {
      bgColor: '#0B0709',
      accentColor: '#EF4444',
      bgImageUrl: '',
      overlayOpacity: 0.45,
      showArcs: true,
      borderRadius: 24,
      avatar: { enabled: true, x: 450, y: 112, size: 116, borderColor: '#EF4444', borderWidth: 3, glow: true },
      username: { enabled: true, x: 450, y: 224, fontSize: 42, color: '#FFFFFF', align: 'middle' },
      subtitle: { enabled: true, text: '<kullanıcıadı> sunucudan ayrıldı.', x: 450, y: 266, fontSize: 20, color: '#A1A1AA', align: 'middle' },
      serverInfo: { enabled: true, showServerName: true, showMemberCount: true, memberLabel: 'Kalan Üye', x: 450, y: 344, fontSize: 16, color: '#E4E4E7', showPill: true },
    },
  };
}

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  // 1. Önce doğrudan bota sor
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/welcome?guildId=${encodeURIComponent(guildId)}`, {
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
      if (prisma.welcomeSettings) {
        settings = await prisma.welcomeSettings.findUnique({ where: { id: guildId } });
      }
    } catch (e) {
      dbFailed = true;
    }

    if (!settings && fallbackStore.has(guildId)) {
      settings = fallbackStore.get(guildId);
    }

    if (!settings && dbFailed) return loadFailedResponse();

    if (!settings) {
      settings = getDefaultSettings(guildId);
    }

    return NextResponse.json({ settings });
  } catch (err) {
    return safeErrorResponse('Web API Welcome GET', err, 'Giriş-Çıkış ayarları getirilemedi.', 500);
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

    let savedSettings = null;
    let botSaved = false;
    let dbSaved = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/welcome`, {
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
      console.warn('[Web API] Bota ayar gönderilemedi:', botErr.message);
    }

    if (!botSaved) {
      try {
        if (prisma.welcomeSettings) {
          savedSettings = await prisma.welcomeSettings.upsert({
            where: { id: guildId },
            create: { id: guildId, ...settings },
            update: { ...settings },
          });
          dbSaved = true;
        }
      } catch (dbErr) {
        console.warn('[Web API] Prisma veritabanına kaydedilemedi:', dbErr.message);
      }
    }

    const result = savedSettings || { id: guildId, ...settings };
    if (botSaved || dbSaved) fallbackStore.set(guildId, result);
    return persistResponse({ bot: botSaved, db: dbSaved }, { settings: result });
  } catch (err) {
    return safeErrorResponse('Web API Welcome POST', err, 'Ayarlar kaydedilemedi.', 500);
  }
}
