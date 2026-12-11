import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';
const fallbackStore = globalThis.__ai_store || (globalThis.__ai_store = new Map());

const DEFAULT_AI_SETTINGS = {
  enabled: true,
  channelId: null,
  mentionEnabled: true,
  replyEnabled: true,
  model: 'gemini/gemini-3.5-flash-lite',
  systemPrompt: "Sen Midnight Bot'sun; samimi, hafif esprili, gece kuşu ve zeki bir Discord asistanısın. Cevapların kısa, öz, doğrudan ve Discord markdown biçimlendirmesine uygun olsun. Gereksiz uzun açıklamalardan kaçın.",
  maxTokens: 300,
  cooldownSeconds: 3,
};

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/ai?guildId=${encodeURIComponent(guildId)}`, {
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
    console.warn('[Web API AI] Bota ulaşılamadı:', err.message);
  }

  // 2. Fallback
  const cached = fallbackStore.get(guildId) || { ...DEFAULT_AI_SETTINGS, guildId };
  return NextResponse.json({
    settings: cached,
    channels: [],
    models: [
      {
        id: 'gemini/gemini-3.5-flash-lite',
        name: 'Gemini 3.5 Flash Lite',
        provider: 'Google Gemini',
        badge: 'Tavsiye Edilen • Ultra Hızlı & Düşük Token',
        recommended: true,
      },
      {
        id: 'gemini/gemini-3.1-flash-lite-preview',
        name: 'Gemini 3.1 Flash Lite',
        provider: 'Google Gemini',
        badge: 'Akıllı & Hızlı',
        recommended: false,
      },
    ],
  });
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const settings = body.settings || body;

    // 1. Bot API'ye gönder
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/ai`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) {
        const data = await botRes.json();
        fallbackStore.set(guildId, data.settings);
        return NextResponse.json(data);
      }
    } catch (err) {
      console.warn('[Web API AI Save] Bota ulaşılamadı:', err.message);
    }

    // 2. Fallback
    fallbackStore.set(guildId, { ...settings, guildId });
    return NextResponse.json({ success: true, settings });
  } catch (err) {
    return safeErrorResponse('Web API AI POST', err, 'AI ayarları kaydedilemedi.', 500);
  }
}
