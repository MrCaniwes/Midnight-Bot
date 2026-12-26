import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { persistResponse, loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackScheduleStore = globalThis.__schedules_store || (globalThis.__schedules_store = new Map());

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  // 1. Bot API'den al
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/schedules?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers, cache: 'no-store',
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
    let dbFailed = false;
    try {
      list = await prisma.scheduledMessage.findMany({
        where: { guildId },
        orderBy: { createdAt: 'asc' },
      });
    } catch {
      dbFailed = true;
    }

    if (list.length === 0 && fallbackScheduleStore.has(guildId)) {
      list = fallbackScheduleStore.get(guildId) || [];
    }

    if (dbFailed && !fallbackScheduleStore.has(guildId)) return loadFailedResponse();
    return NextResponse.json({ schedules: list });
  } catch (err) {
    return NextResponse.json({ schedules: fallbackScheduleStore.get(guildId) || [] });
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();

    // Özel Aksiyon: Şimdi Test Et
    if (body.action === 'TEST') {
      try {
        const testRes = await fetch(`${BOT_API_URL}/api/schedules/test`, {
          method: 'POST',
          headers: { ...auth.headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ schedule: { ...body.schedule, guildId } }),
        });
        const testData = await testRes.json();
        if (!testRes.ok) {
          return NextResponse.json({ error: testData.error || 'Test mesajı gönderilemedi.' }, { status: 400 });
        }
        return NextResponse.json({ success: true, channelName: testData.channelName });
      } catch (err) {
        return safeErrorResponse('Web API Schedules Test', err, 'Bot API bağlantı hatası.', 500);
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
    let dbSaved = false;
    try {
      await prisma.scheduledMessage.upsert({
        where: { id: schedData.id },
        update: schedData,
        create: schedData,
      });
      dbSaved = true;
    } catch (e) {
      console.warn('[Web API] Prisma ScheduledMessage kayıt hatası:', e.message);
    }

    // 2. Bot API Bildir
    let botNotified = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/schedules`, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId, schedule: schedData }),
      });
      if (botRes.ok) botNotified = true;
    } catch (e) {
      console.warn('[Web API] Bot API schedule senkronizasyon hatası:', e.message);
    }

    if (!botNotified && !dbSaved) return persistResponse({ bot: false, db: false });

    // Fallback store güncelle
    const list = fallbackScheduleStore.get(guildId) || [];
    const idx = list.findIndex((x) => x.id === schedData.id);
    if (idx >= 0) list[idx] = schedData;
    else list.push(schedData);
    fallbackScheduleStore.set(guildId, list);

    return persistResponse({ bot: botNotified, db: dbSaved }, { schedule: schedData });
  } catch (err) {
    return safeErrorResponse('Web API Schedules POST', err, 'Zamanlanmış mesaj kaydedilemedi.', 500);
  }
}

export async function DELETE(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'id zorunludur.' }, { status: 400 });
  }

  try {
    let botDeleted = false;
    let dbDeleted = false;
    try {
      await prisma.scheduledMessage.deleteMany({ where: { id, guildId } });
      dbDeleted = true;
    } catch (e) {}

    try {
      const botRes = await fetch(`${BOT_API_URL}/api/schedules?guildId=${encodeURIComponent(guildId)}&id=${encodeURIComponent(id)}`, {
        method: 'DELETE', headers: auth.headers,
      });
      botDeleted = botRes.ok;
    } catch (e) {}

    if (!botDeleted && !dbDeleted) return persistResponse({ bot: false, db: false });

    const list = fallbackScheduleStore.get(guildId) || [];
    fallbackScheduleStore.set(guildId, list.filter((x) => x.id !== id));

    return persistResponse({ bot: botDeleted, db: dbDeleted });
  } catch (err) {
    return safeErrorResponse('Web API Schedules DELETE', err, 'Zamanlanmış mesaj silinemedi.', 500);
  }
}
