import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackPanelsStore = globalThis.__buttonrole_store || (globalThis.__buttonrole_store = new Map());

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
    const botRes = await fetch(`${BOT_API_URL}/api/buttonroles?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
    });
    if (botRes.ok) {
      const botData = await botRes.json();
      if (Array.isArray(botData.panels)) {
        fallbackPanelsStore.set(guildId, botData.panels);
        return NextResponse.json({ panels: botData.panels });
      }
    }
  } catch (botErr) {
    console.warn('[Web API] Bota ulaşılamadı (buttonroles), veritabanı kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma / Fallback Store
  try {
    let panels = [];
    try {
      panels = await prisma.buttonRolePanel.findMany({
        where: { guildId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (e) {}

    if ((!panels || panels.length === 0) && fallbackPanelsStore.has(guildId)) {
      panels = fallbackPanelsStore.get(guildId) || [];
    }

    return NextResponse.json({ panels: panels || [] });
  } catch (err) {
    return NextResponse.json({ panels: fallbackPanelsStore.get(guildId) || [] });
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
    const panelData = body.panel || body;

    const id = panelData.id || `brp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const normalized = {
      ...panelData,
      id,
      guildId,
      name: panelData.name || 'Rol Alma Paneli',
      title: panelData.title || 'Rol Alma Paneli',
      description: panelData.description !== undefined ? panelData.description : 'Aşağıdaki butonları kullanarak rol alabilirsiniz.',
      mode: panelData.mode || 'TOGGLE',
      messageType: panelData.messageType || 'CONTAINER',
      accentColor: panelData.accentColor || '#5865F2',
      channelId: panelData.channelId || null,
      messageId: panelData.messageId || null,
      buttons: Array.isArray(panelData.buttons) ? panelData.buttons : [],
      buttonLabel: panelData.buttonLabel || '🏆 Özel Rolünü Ayarla',
      buttonEmoji: panelData.buttonEmoji !== undefined ? panelData.buttonEmoji : '🏆',
      buttonStyle: panelData.buttonStyle || 'SUCCESS',
      modalTitle: panelData.modalTitle || 'Özel Rol Ayarları',
      requiredRoleId: panelData.requiredRoleId || null,
      baseRoleId: panelData.baseRoleId || null,
      allowGradient: panelData.allowGradient !== undefined ? Boolean(panelData.allowGradient) : true,
    };

    // Belleğe yaz
    const currentList = fallbackPanelsStore.get(guildId) || [];
    const existingIdx = currentList.findIndex((p) => p.id === id);
    if (existingIdx >= 0) {
      currentList[existingIdx] = normalized;
    } else {
      currentList.unshift(normalized);
    }
    fallbackPanelsStore.set(guildId, currentList);

    // Prisma'ya yaz
    try {
      await prisma.buttonRolePanel.upsert({
        where: { id },
        create: { ...normalized, buttons: normalized.buttons },
        update: { ...normalized, buttons: normalized.buttons },
      });
    } catch (dbErr) {
      console.warn('[Web API] Prisma buttonRolePanel kaydetme hatası:', dbErr.message);
    }

    // Bot API'ye bildir
    try {
      await fetch(`${BOT_API_URL}/api/buttonroles`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ guildId, panel: normalized }),
      });
    } catch (botErr) {
      console.warn('[Web API] Bota panel iletilemedi:', botErr.message);
    }

    return NextResponse.json({ success: true, panel: normalized });
  } catch (err) {
    console.error('Buton rol kaydetme hatası:', err);
    return NextResponse.json({ error: 'Ayarlar kaydedilemedi: ' + err.message }, { status: 500 });
  }
}
