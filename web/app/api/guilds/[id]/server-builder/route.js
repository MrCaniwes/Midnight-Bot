import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { checkRateLimit } from '@/lib/rateLimit';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const action = body.action || 'generate';

    if (action === 'generate') {
      const genLimit = checkRateLimit('sb_generate', auth.user.id, {
        windowMs: 60 * 60_000,
        max: 20,
      });
      if (!genLimit.allowed) {
        return NextResponse.json(
          { error: `Saatlik AI şablon üretim limitine ulaşıldı. Lütfen ${genLimit.retryAfterSec} saniye bekleyin.` },
          { status: 429, headers: { 'Retry-After': String(genLimit.retryAfterSec) } }
        );
      }

      const res = await fetch(`${BOT_API_URL}/api/server-builder/generate`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guildId,
          prompt: body.prompt,
          theme: body.theme,
          currentStructure: body.currentStructure,
          revisionPrompt: body.revisionPrompt,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return NextResponse.json(data);
      }
      return NextResponse.json({ error: data.error || 'AI şablon üretemedi.' }, { status: res.status || 500 });
    }

    if (action === 'apply') {
      const applyLimit = checkRateLimit('sb_apply', guildId, {
        windowMs: 60 * 60_000,
        max: 10,
      });
      if (!applyLimit.allowed) {
        return NextResponse.json(
          { error: `Bu sunucu için saatlik kurulum limitine ulaşıldı. Lütfen ${applyLimit.retryAfterSec} saniye bekleyin.` },
          { status: 429, headers: { 'Retry-After': String(applyLimit.retryAfterSec) } }
        );
      }

      const res = await fetch(`${BOT_API_URL}/api/server-builder/apply`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guildId,
          structure: body.structure,
          mode: body.mode || 'APPEND',
          allowAdministrator: Boolean(body.allowAdministrator),
          confirmCleanInstall: Boolean(body.confirmCleanInstall),
          confirmGuildId: typeof body.confirmGuildId === 'string' ? body.confirmGuildId : '',
          deleteMissingChannels: Boolean(body.deleteMissingChannels),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return NextResponse.json(data);
      }
      return NextResponse.json({ error: data.error || 'Sunucuya aktarılamadı.' }, { status: res.status || 500 });
    }

    if (action === 'fetch-current') {
      const res = await fetch(`${BOT_API_URL}/api/server-builder/current?guildId=${encodeURIComponent(guildId)}`, {
        method: 'GET',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return NextResponse.json(data);
      }
      return NextResponse.json({ error: data.error || 'Mevcut sunucu yapısı alınamadı.' }, { status: res.status || 500 });
    }

    return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 });
  } catch (err) {
    return safeErrorResponse('Web API Server Builder', err, 'Sunucu mimarı işlemi başarısız oldu.', 500);
  }
}
