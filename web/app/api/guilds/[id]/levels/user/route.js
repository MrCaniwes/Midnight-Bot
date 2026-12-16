import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { userId, level, xp, action, resetStats } = body || {};

    if (!userId || !/^\d{17,20}$/.test(String(userId))) {
      return NextResponse.json(
        { error: 'Geçerli bir kullanıcı ID gerekli.' },
        { status: 400 }
      );
    }

    const payload = {
      guildId,
      userId: String(userId),
      action: action === 'reset' ? 'reset' : 'set',
      resetStats: Boolean(resetStats),
    };

    if (payload.action !== 'reset') {
      const numLevel = Number(level);
      const numXp = Number(xp);
      if (
        !Number.isFinite(numLevel) ||
        numLevel < 0 ||
        !Number.isFinite(numXp) ||
        numXp < 0
      ) {
        return NextResponse.json(
          { error: 'Seviye ve XP değerleri geçerli, negatif olmayan sayılar olmalıdır.' },
          { status: 400 }
        );
      }
      payload.level = Math.min(1000, Math.floor(numLevel));
      payload.xp = Math.min(1000000000, Math.floor(numXp));
    }

    const botRes = await fetch(`${BOT_API_URL}/api/levels/user`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await botRes.json().catch(() => ({}));
    if (!botRes.ok || !data.success) {
      return NextResponse.json(
        { error: data.error || 'Üye seviyesi güncellenemedi.' },
        { status: botRes.status || 500 }
      );
    }

    return NextResponse.json({
      success: true,
      user: data.user,
    });
  } catch (err) {
    return safeErrorResponse(
      'Web API Levels User POST',
      err,
      'Üye seviyesi güncellenemedi.',
      500
    );
  }
}
