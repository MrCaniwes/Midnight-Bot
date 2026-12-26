import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackPanelsStore = globalThis.__buttonrole_store || (globalThis.__buttonrole_store = new Map());

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/buttonroles?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers, cache: 'no-store',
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
    let dbFailed = false;
    try {
      panels = await prisma.buttonRolePanel.findMany({
        where: { guildId },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      dbFailed = true;
    }

    if ((!panels || panels.length === 0) && fallbackPanelsStore.has(guildId)) {
      panels = fallbackPanelsStore.get(guildId) || [];
    }

    if (dbFailed && !fallbackPanelsStore.has(guildId)) return loadFailedResponse();
    return NextResponse.json({ panels: panels || [] });
  } catch (err) {
    return NextResponse.json({ panels: fallbackPanelsStore.get(guildId) || [] });
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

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

    let botSaved = false;
    let dbSaved = false;

    // Prisma'ya yaz
    try {
      await prisma.buttonRolePanel.upsert({
        where: { id },
        create: { ...normalized, buttons: normalized.buttons },
        update: { ...normalized, buttons: normalized.buttons },
      });
      dbSaved = true;
    } catch (dbErr) {
      console.warn('[Web API] Prisma buttonRolePanel kaydetme hatası:', dbErr.message);
    }

    // Bot API'ye bildir
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/buttonroles`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, panel: normalized }),
      });
      botSaved = botRes.ok;
    } catch (botErr) {
      console.warn('[Web API] Bota panel iletilemedi:', botErr.message);
    }

    if (botSaved || dbSaved) {
      const currentList = fallbackPanelsStore.get(guildId) || [];
      const existingIdx = currentList.findIndex((p) => p.id === id);
      if (existingIdx >= 0) {
        currentList[existingIdx] = normalized;
      } else {
        currentList.unshift(normalized);
      }
      fallbackPanelsStore.set(guildId, currentList);
    }

    return persistResponse({ bot: botSaved, db: dbSaved }, { panel: normalized });
  } catch (err) {
    return safeErrorResponse('Web API ButtonRoles POST', err, 'Ayarlar kaydedilemedi.', 500);
  }
}
