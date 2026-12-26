import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';
const fallbackStore = globalThis.__level_store || (globalThis.__level_store = new Map());

const DEFAULT_SETTINGS = {
  enabled: true,
  minXp: 15,
  maxXp: 25,
  cooldownSeconds: 60,
  voiceXpEnabled: true,
  voiceXpPerMinute: 10,
  channelType: 'CURRENT', // 'CURRENT', 'CUSTOM', 'DM'
  logChannelId: null,
  messageType: 'CONTAINER', // 'CONTAINER', 'EMBED'
  levelUpMessage: 'Tebrikler <kullanıcı>! Seviye atladın ve Seviye **<seviye>** oldun! 🎉',
  rewards: [], // [{ level: 5, roleId: "...", roleName: "..." }]
  ignoredChannelIds: [],
  ignoredRoleIds: [],
  boosterMultiplier: 1.5,
};

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/levels?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers, cache: 'no-store',
    });
    if (botRes.ok) {
      const data = await botRes.json();
      if (data.settings) {
        fallbackStore.set(guildId, data.settings);
        return NextResponse.json(data);
      }
    }
  } catch (err) {
    console.warn('[Web API Levels] Bota ulaşılamadı:', err.message);
  }

  // 2. Fallback
  const cached = fallbackStore.get(guildId);
  if (!cached) return loadFailedResponse();
  return NextResponse.json({
    settings: cached,
    leaderboard: [],
    roles: [],
    channels: [],
  });
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const current = fallbackStore.get(guildId) || DEFAULT_SETTINGS;

    const settings = {
      ...current,
      ...body,
      guildId,
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
      minXp: Number(body.minXp) || 15,
      maxXp: Number(body.maxXp) || 25,
      cooldownSeconds: Number(body.cooldownSeconds) || 60,
      voiceXpEnabled: body.voiceXpEnabled !== undefined ? Boolean(body.voiceXpEnabled) : true,
      voiceXpPerMinute: Number(body.voiceXpPerMinute) || 10,
      channelType: body.channelType || 'CURRENT',
      logChannelId: body.logChannelId || null,
      messageType: body.messageType || 'CONTAINER',
      levelUpMessage: body.levelUpMessage || DEFAULT_SETTINGS.levelUpMessage,
      rewards: Array.isArray(body.rewards) ? body.rewards : [],
      ignoredChannelIds: Array.isArray(body.ignoredChannelIds) ? body.ignoredChannelIds : [],
      ignoredRoleIds: Array.isArray(body.ignoredRoleIds) ? body.ignoredRoleIds : [],
      boosterMultiplier: Number(body.boosterMultiplier) || 1.5,
    };

    // Bot API'ye kaydet
    let botNotified = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/levels`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) botNotified = true;
    } catch (e) {
      console.warn('[Web API Levels] Bot senkronizasyon hatası:', e.message);
    }

    if (botNotified) fallbackStore.set(guildId, settings);
    return persistResponse({ bot: botNotified, db: false }, { settings });
  } catch (err) {
    return safeErrorResponse('Web API Levels POST', err, 'Seviye ayarları kaydedilemedi.', 500);
  }
}
