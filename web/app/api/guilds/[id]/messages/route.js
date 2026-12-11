import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__custom_messages_store || (globalThis.__custom_messages_store = new Map());

export async function GET(request, { params }) {
  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/custom-messages?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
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
    try {
      if (prisma.customMessage) {
        messages = await prisma.customMessage.findMany({
          where: { guildId },
          orderBy: { createdAt: 'desc' },
        });
      }
    } catch (e) {}

    if (!messages && fallbackStore.has(guildId)) {
      messages = fallbackStore.get(guildId);
    }

    return NextResponse.json({ messages: messages || [] });
  } catch (err) {
    return NextResponse.json({ error: 'Mesaj verisi getirilemedi', details: err.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  try {
    const body = await request.json();
    const action = body.action || 'send'; // 'send' | 'edit' | 'delete'

    let targetEndpoint = `${BOT_API_URL}/api/custom-messages/send`;
    if (action === 'edit') targetEndpoint = `${BOT_API_URL}/api/custom-messages/edit`;
    if (action === 'delete') targetEndpoint = `${BOT_API_URL}/api/custom-messages/delete`;

    // 1. Bot API'ye ilet
    try {
      const botRes = await fetch(targetEndpoint, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ ...body, guildId }),
      });

      const botData = await botRes.json();
      if (!botRes.ok) {
        return NextResponse.json(
          { error: botData.error || 'Discord işlemi başarısız oldu' },
          { status: botRes.status }
        );
      }

      // Başarılıysa Prisma ve fallback'i senkronize et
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
      console.error('[Web API] Bota bağlanılamadı:', botErr.message);
      return NextResponse.json(
        {
          error:
            'Discord botuna ulaşılamadı. Lütfen botun aktif olduğundan emin olun.',
          details: botErr.message,
        },
        { status: 503 }
      );
    }
  } catch (err) {
    console.error('Mesaj kaydetme/gönderme hatası:', err);
    return NextResponse.json({ error: 'İşlem başarısız', details: err.message }, { status: 500 });
  }
}
