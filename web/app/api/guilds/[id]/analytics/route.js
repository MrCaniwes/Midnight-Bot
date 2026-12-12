import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const days = Math.max(7, Math.min(90, Number(searchParams.get('days')) || 14));

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/analytics?guildId=${encodeURIComponent(guildId)}&days=${days}`,
      {
        headers: auth.headers,
        cache: 'no-store',
      }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return safeErrorResponse('Web API Analytics GET', err, 'Analitik verileri alınamadı.', 502);
  }
}
