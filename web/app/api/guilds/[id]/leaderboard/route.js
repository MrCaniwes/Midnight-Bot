import { NextResponse } from 'next/server';

import { botApiHeaders } from '@/lib/botFetch';
const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  // Herkese açık sorgu - Giriş veya yetki gerektirmez
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/leaderboard?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
    });
    if (botRes.ok) {
      const data = await botRes.json();
      return NextResponse.json(data);
    }
  } catch (err) {
    console.warn('[Web API Leaderboard Public] Bota ulaşılamadı:', err.message);
  }

  return NextResponse.json({
    guild: { id: guildId, name: 'Discord Sunucusu', icon: null, memberCount: 0 },
    levelLeaderboard: [],
    economyLeaderboard: [],
    currencyEmoji: '🪙',
    currencyName: 'Midnight Coin',
  });
}
