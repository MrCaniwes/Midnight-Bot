import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__ticket_store || (globalThis.__ticket_store = new Map());

const defaultSettings = (guildId) => ({
  id: guildId,
  enabled: false,
  panelChannelId: '',
  panelMessageId: '',
  logChannelId: '',
  defaultStaffRoleId: '',
  defaultCategoryId: '',
  panelTitle: '🎫 Destek & Talep Sistemi',
  panelDescription: 'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.\nYetkili ekibimiz en kısa sürede size yardımcı olacaktır.',
  panelColor: '#5865F2',
  messageType: 'CONTAINER',
  menuPlaceholder: '📂 Bir destek kategorisi seçin...',
  maxOpenTickets: 1,
  ticketCounter: 0,
  categories: [
    {
      id: 'genel',
      label: 'Genel Destek',
      description: 'Sunucu ve genel sorularınız için destek alın.',
      emoji: '💬',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Yetkili ekibimiz birazdan burada olacak. Lütfen sorunuzu detaylı bir şekilde açıklayın.',
    },
    {
      id: 'satin_alim',
      label: 'Satın Alım & Ödeme',
      description: 'Ödeme, bağış veya VIP işlemleriniz için talep açın.',
      emoji: '💳',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Satın alım talebiniz alındı. Lütfen işlem dekontunuzu veya detayları iletin.',
    },
    {
      id: 'yetkili_basvuru',
      label: 'Yetkili Başvurusu',
      description: 'Ekibimize katılmak için başvuru yapın.',
      emoji: '🛡️',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Yetkili başvuru talebiniz açıldı. Lütfen yaşınızı, deneyimlerinizi ve kendinizi tanıtın.',
    },
    {
      id: 'sikayet',
      label: 'Şikayet & Bildirim',
      description: 'Kural ihlallerini veya sorunları bildirin.',
      emoji: '⚠️',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Şikayet talebiniz oluşturuldu. Lütfen şikayetçi olduğunuz kişiyi ve kanıtları iletin.',
    },
  ],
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
    const botRes = await fetch(`${BOT_API_URL}/api/tickets?guildId=${guildId}`, {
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
    console.warn('[Web API] Bota ulaşılamadı (tickets), veritabanı kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma / Fallback Store
  try {
    let settings = null;
    try {
      settings = await prisma.ticketSettings.findUnique({ where: { id: guildId } });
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
      panelChannelId: body.panelChannelId || '',
      panelMessageId: body.panelMessageId || '',
      logChannelId: body.logChannelId || '',
      defaultStaffRoleId: body.defaultStaffRoleId || '',
      defaultCategoryId: body.defaultCategoryId || '',
      panelTitle: body.panelTitle || '🎫 Destek & Talep Sistemi',
      panelDescription: body.panelDescription !== undefined ? body.panelDescription : 'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.\nYetkili ekibimiz en kısa sürede size yardımcı olacaktır.',
      panelColor: body.panelColor || '#5865F2',
      messageType: body.messageType || 'CONTAINER',
      menuPlaceholder: body.menuPlaceholder || '📂 Bir destek kategorisi seçin...',
      maxOpenTickets: Number(body.maxOpenTickets) || 1,
      categories: Array.isArray(body.categories) ? body.categories : defaultSettings(guildId).categories,
    };

    fallbackStore.set(guildId, settings);

    // Prisma'ya yaz
    try {
      await prisma.ticketSettings.upsert({
        where: { id: guildId },
        create: { ...settings, categories: settings.categories },
        update: { ...settings, categories: settings.categories },
      });
    } catch (dbErr) {
      console.warn('[Web API] Prisma ticketSettings kaydetme hatası:', dbErr.message);
    }

    // Bot API'ye bildir
    try {
      await fetch(`${BOT_API_URL}/api/tickets`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ guildId, settings }),
      });
    } catch (botErr) {
      console.warn('[Web API] Bota ayarlar iletilemedi:', botErr.message);
    }

    return NextResponse.json({ success: true, settings });
  } catch (err) {
    console.error('Ticket ayarları kaydetme hatası:', err);
    return NextResponse.json({ error: 'Ayarlar kaydedilemedi: ' + err.message }, { status: 500 });
  }
}
