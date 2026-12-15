import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const res = await fetch(`${BOT_API_URL}/api/custom-commands/vars?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return NextResponse.json(data);
    return NextResponse.json({ error: data.error || 'Değişkenler alınamadı.' }, { status: res.status || 500 });
  } catch (err) {
    return safeErrorResponse('Web API Custom Vars GET', err, 'Değişkenler yüklenemedi.', 502);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const res = await fetch(`${BOT_API_URL}/api/custom-commands/vars`, {
      method: 'POST',
      headers: { ...auth.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guildId,
        scope: body.scope || 'SERVER',
        targetId: body.targetId || '',
        varKey: body.varKey || '',
        value: body.value ?? '0',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return NextResponse.json(data);
    return NextResponse.json({ error: data.error || 'Değişken kaydedilemedi.' }, { status: res.status || 500 });
  } catch (err) {
    return safeErrorResponse('Web API Custom Vars POST', err, 'Değişken kaydedilemedi.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope') || 'SERVER';
    const targetId = searchParams.get('targetId') || '';
    const varKey = searchParams.get('varKey') || '';

    const res = await fetch(
      `${BOT_API_URL}/api/custom-commands/vars?guildId=${encodeURIComponent(guildId)}&scope=${encodeURIComponent(
        scope
      )}&targetId=${encodeURIComponent(targetId)}&varKey=${encodeURIComponent(varKey)}`,
      { method: 'DELETE', headers: auth.headers }
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok) return NextResponse.json(data);
    return NextResponse.json({ error: data.error || 'Değişken silinemedi.' }, { status: res.status || 500 });
  } catch (err) {
    return safeErrorResponse('Web API Custom Vars DELETE', err, 'Değişken silinemedi.', 500);
  }
}
