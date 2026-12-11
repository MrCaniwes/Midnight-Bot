import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';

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
    const botRes = await fetch(`${BOT_API_URL}/api/levels?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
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
  const cached = fallbackStore.get(guildId) || { ...DEFAULT_SETTINGS, guildId };
  return NextResponse.json({
    settings: cached,
    leaderboard: [],
    roles: [],
    channels: [],
  });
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

    fallbackStore.set(guildId, settings);

    // Bot API'ye kaydet
    let botNotified = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/levels`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) botNotified = true;
    } catch (e) {
      console.warn('[Web API Levels] Bot senkronizasyon hatası:', e.message);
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
