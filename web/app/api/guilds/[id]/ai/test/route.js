import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { checkRateLimit } from '@/lib/rateLimit';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const limit = checkRateLimit('ai_test', auth.user.id, {
    windowMs: 60_000,
    max: 5,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Çok fazla AI test isteği gönderildi. Lütfen ${limit.retryAfterSec} saniye bekleyin.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  try {
    const body = await request.json();

    const botRes = await fetch(`${BOT_API_URL}/api/ai/test`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, guildId }),
    });

    if (botRes.ok) {
      const data = await botRes.json();
      return NextResponse.json(data);
    }

    const errData = await botRes.json().catch(() => ({}));
    return NextResponse.json(
      { success: false, error: errData.error || `Bot API hatası (${botRes.status})` },
      { status: botRes.status }
    );
  } catch (err) {
    return safeErrorResponse('Web API AI Test', err, 'AI test işlemi başarısız oldu.', 500);
  }
}
