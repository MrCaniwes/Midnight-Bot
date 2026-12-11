import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { verifySession } from '@/lib/session';
import { botApiHeaders } from '@/lib/botFetch';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore =
  globalThis.__giveaways_store || (globalThis.__giveaways_store = new Map());

export async function GET(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json(
      { error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' },
      { status: 401 }
    );
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  try {
    const botRes = await fetch(`${BOT_API_URL}/api/giveaways?guildId=${guildId}`, {
      headers: botApiHeaders(),
      cache: 'no-store',
    });
    if (botRes.ok) {
      const data = await botRes.json();
      if (Array.isArray(data.giveaways)) {
        fallbackStore.set(guildId, data.giveaways);
        return NextResponse.json({ giveaways: data.giveaways });
      }
    }
  } catch (err) {
    console.warn('[Web API] Bot API giveaways çekilemedi:', err.message);
  }

  try {
    let giveaways = [];
    try {
      giveaways = await prisma.giveaway.findMany({
        where: { guildId },
        orderBy: { createdAt: 'desc' },
      });
    } catch {}

    if (giveaways.length === 0 && fallbackStore.has(guildId)) {
      giveaways = fallbackStore.get(guildId) || [];
    }

    return NextResponse.json({ giveaways });
  } catch {
    return NextResponse.json({ giveaways: fallbackStore.get(guildId) || [] });
  }
}

export async function POST(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json(
      { error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' },
      { status: 401 }
    );
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  try {
    const body = await request.json();
    const sessionUser = await verifySession(session.value);
    const hostUserId = sessionUser?.id || null;

    const botRes = await fetch(`${BOT_API_URL}/api/giveaways`, {
      method: 'POST',
      headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        ...body,
        guildId,
        hostUserId: body.hostUserId || hostUserId,
      }),
    });

    const data = await botRes.json().catch(() => ({}));
    if (!botRes.ok) {
      return NextResponse.json(
        { error: data.error || 'Çekiliş işlemi başarısız oldu.' },
        { status: botRes.status || 400 }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: 'Bot API bağlantı hatası: ' + err.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json(
      { error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' },
      { status: 401 }
    );
  }

  const guildId = params.id;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!guildId || !id) {
    return NextResponse.json({ error: 'guildId ve id eksik' }, { status: 400 });
  }

  try {
    await prisma.giveaway.deleteMany({ where: { id, guildId } }).catch(() => {});

    try {
      await fetch(`${BOT_API_URL}/api/giveaways?guildId=${guildId}&id=${id}`, {
        method: 'DELETE',
        headers: botApiHeaders(),
      });
    } catch {}

    const list = fallbackStore.get(guildId) || [];
    fallbackStore.set(
      guildId,
      list.filter((g) => g.id !== id)
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
