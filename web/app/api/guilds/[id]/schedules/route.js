import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackScheduleStore = globalThis.__schedules_store || (globalThis.__schedules_store = new Map());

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

  // 1. Bot API'den al
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/schedules?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
    });
    if (botRes.ok) {
      const data = await botRes.json();
      if (Array.isArray(data.schedules)) {
        fallbackScheduleStore.set(guildId, data.schedules);
        return NextResponse.json({ schedules: data.schedules });
      }
    }
  } catch (err) {
    console.warn('[Web API] Bot API schedules çekilemedi:', err.message);
  }

  // 2. Prisma / Fallback Store
  try {
    let list = [];
    try {
      list = await prisma.scheduledMessage.findMany({
        where: { guildId },
        orderBy: { createdAt: 'asc' },
      });
    } catch (e) {}

    if (list.length === 0 && fallbackScheduleStore.has(guildId)) {
      list = fallbackScheduleStore.get(guildId) || [];
    }

    return NextResponse.json({ schedules: list });
  } catch (err) {
    return NextResponse.json({ schedules: fallbackScheduleStore.get(guildId) || [] });
  }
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

    // Özel Aksiyon: Şimdi Test Et
    if (body.action === 'TEST') {
      try {
        const testRes = await fetch(`${BOT_API_URL}/api/schedules/test`, {
          method: 'POST',
          headers: botApiHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ schedule: { ...body.schedule, guildId } }),
        });
        const testData = await testRes.json();
        if (!testRes.ok) {
          return NextResponse.json({ error: testData.error || 'Test mesajı gönderilemedi.' }, { status: 400 });
        }
        return NextResponse.json({ success: true, channelName: testData.channelName });
      } catch (err) {
        return NextResponse.json({ error: 'Bot API bağlantı hatası: ' + err.message }, { status: 500 });
      }
    }

    // Normal Kaydet / Güncelle
    const schedData = {
      id: body.id || `sched_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      guildId,
      name: body.name || 'Zamanlanmış Mesaj',
      channelId: body.channelId || '',
      mode: ['INTERVAL', 'DAILY', 'POOL'].includes(body.mode) ? body.mode : 'INTERVAL',
      intervalMinutes: Number(body.intervalMinutes) || 120,
      dailyTime: body.dailyTime || '20:00',
      content: body.content || '',
      pool: Array.isArray(body.pool) ? body.pool : [],
      lastPoolIndex: body.lastPoolIndex !== undefined ? Number(body.lastPoolIndex) : -1,
      isEmbed: Boolean(body.isEmbed),
      embedTitle: body.embedTitle || '',
      embedColor: body.embedColor || '#5865F2',
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
    };

    // 1. Prisma Kaydet
    try {
      await prisma.scheduledMessage.upsert({
        where: { id: schedData.id },
        update: schedData,
        create: schedData,
      });
    } catch (e) {
      console.warn('[Web API] Prisma ScheduledMessage kayıt hatası:', e.message);
    }

    // 2. Bot API Bildir
    let botNotified = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/schedules`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ guildId, schedule: schedData }),
      });
      if (botRes.ok) botNotified = true;
    } catch (e) {
      console.warn('[Web API] Bot API schedule senkronizasyon hatası:', e.message);
    }

    // Fallback store güncelle
    const list = fallbackScheduleStore.get(guildId) || [];
    const idx = list.findIndex((x) => x.id === schedData.id);
    if (idx >= 0) list[idx] = schedData;
    else list.push(schedData);
    fallbackScheduleStore.set(guildId, list);

    return NextResponse.json({ success: true, schedule: schedData, botNotified });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' }, { status: 401 });
  }

  const guildId = params.id;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!guildId || !id) {
    return NextResponse.json({ error: 'guildId ve id zorunludur.' }, { status: 400 });
  }

  try {
    try {
      await prisma.scheduledMessage.delete({ where: { id } });
    } catch (e) {}

    try {
      await fetch(`${BOT_API_URL}/api/schedules?guildId=${guildId}&id=${id}`, {
        method: 'DELETE', headers: botApiHeaders(),
      });
    } catch (e) {}

    const list = fallbackScheduleStore.get(guildId) || [];
    fallbackScheduleStore.set(guildId, list.filter((x) => x.id !== id));

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
