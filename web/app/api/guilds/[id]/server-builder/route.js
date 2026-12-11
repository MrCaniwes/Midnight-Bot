import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function POST(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' }, { status: 401 });
  }

  const guildId = params.id;
  try {
    const body = await request.json();
    const action = body.action || 'generate';

    if (action === 'generate') {
      const res = await fetch(`${BOT_API_URL}/api/server-builder/generate`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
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
      const res = await fetch(`${BOT_API_URL}/api/server-builder/apply`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          guildId,
          structure: body.structure,
          mode: body.mode || 'APPEND',
          allowAdministrator: Boolean(body.allowAdministrator),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return NextResponse.json(data);
      }
      return NextResponse.json({ error: data.error || 'Sunucuya aktarılamadı.' }, { status: res.status || 500 });
    }

    if (action === 'fetch-current') {
      const res = await fetch(`${BOT_API_URL}/api/server-builder/current?guildId=${guildId}`, {
        method: 'GET',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return NextResponse.json(data);
      }
      return NextResponse.json({ error: data.error || 'Mevcut sunucu yapısı alınamadı.' }, { status: res.status || 500 });
    }

    return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: 'Sunucu hatası: ' + err.message }, { status: 500 });
  }
}
