import { NextResponse } from 'next/server';
import { requireGuildManager, safeErrorResponse } from '@/lib/guildAuth';
import { loadFailedResponse } from '@/lib/persist';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__custom_messages_store || (globalThis.__custom_messages_store = new Map());

export async function GET(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/custom-messages?guildId=${encodeURIComponent(guildId)}`, {
      headers: auth.headers, cache: 'no-store',
    });
    if (botRes.ok) {
      const botData = await botRes.json();
      if (Array.isArray(botData.messages)) {
        fallbackStore.set(guildId, botData.messages);
        return NextResponse.json({ messages: botData.messages });
      }
    }
  } catch (botErr) {
    console.warn('[Web API] Bota ulaşılamadı, yerel yedek kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma veya fallbackStore
  try {
    let messages = null;
    let dbFailed = false;
    try {
      if (prisma.customMessage) {
        messages = await prisma.customMessage.findMany({
          where: { guildId },
          orderBy: { createdAt: 'desc' },
        });
      }
    } catch {
      dbFailed = true;
    }

    if (!messages && fallbackStore.has(guildId)) {
      messages = fallbackStore.get(guildId);
    }

    if (dbFailed && !fallbackStore.has(guildId)) return loadFailedResponse();
    return NextResponse.json({ messages: messages || [] });
  } catch (err) {
    return safeErrorResponse('Web API Messages GET', err, 'Mesaj verisi getirilemedi.', 500);
  }
}

export async function POST(request, { params }) {
  const guildId = params?.id;
  const auth = await requireGuildManager(guildId, { bypassCache: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const action = body.action || 'send'; // 'send' | 'edit' | 'delete'

    let targetEndpoint = `${BOT_API_URL}/api/custom-messages/send`;
    if (action === 'edit') targetEndpoint = `${BOT_API_URL}/api/custom-messages/edit`;
    if (action === 'delete') targetEndpoint = `${BOT_API_URL}/api/custom-messages/delete`;

    try {
      const botRes = await fetch(targetEndpoint, {
        method: 'POST',
        headers: { ...auth.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, guildId }),
      });

      const botData = await botRes.json();
      if (!botRes.ok) {
        return NextResponse.json(
          { error: botData.error || 'Discord işlemi başarısız oldu' },
          { status: botRes.status }
        );
      }

      if (action === 'delete') {
        try {
          if (prisma.customMessage) {
            await prisma.customMessage.deleteMany({
              where: { guildId, OR: [{ id: body.id }, { messageId: body.messageId }] },
            });
          }
        } catch {}
      } else if (botData.message) {
        try {
          if (prisma.customMessage) {
            await prisma.customMessage.upsert({
              where: { id: botData.message.id },
              update: botData.message,
              create: botData.message,
            });
          }
        } catch {}
      }

      return NextResponse.json({ success: true, ...botData });
    } catch (botErr) {
      return safeErrorResponse(
        'Web API Messages Bot',
        botErr,
        'Discord botuna ulaşılamadı. Lütfen botun aktif olduğundan emin olun.',
        503
      );
    }
  } catch (err) {
    return safeErrorResponse('Web API Messages POST', err, 'İşlem başarısız oldu.', 500);
  }
}
