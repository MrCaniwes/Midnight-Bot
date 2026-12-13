import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySession } from '@/lib/session';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const BOT_API_SECRET = process.env.BOT_API_SECRET || '';

export async function GET(request, { params }) {
  const guildId = params?.guildId;
  if (!guildId || !/^\d{15,22}$/.test(guildId)) {
    return NextResponse.json({ error: 'Geçersiz sunucu ID.' }, { status: 400 });
  }

  const cookieStore = cookies();
  const sessionCookie = cookieStore.get('midnight_user')?.value;
  const user = await verifySession(sessionCookie);

  try {
    const res = await fetch(
      `${BOT_API_URL}/api/captcha/public-info?guildId=${encodeURIComponent(guildId)}&userId=${encodeURIComponent(
        user?.id || ''
      )}`,
      {
        headers: { 'x-api-key': BOT_API_SECRET },
        cache: 'no-store',
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json({ error: data.error || 'Sunucu bilgisi alınamadı.' }, { status: res.status });
    }

    const avatar = user?.avatar
      ? user.avatar.startsWith('http')
        ? user.avatar
        : `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
      : null;

    return NextResponse.json({
      ...data,
      user: user ? { id: user.id, username: user.global_name || user.username, avatar } : null,
      turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '',
    });
  } catch {
    return NextResponse.json({ error: 'Bot sunucusuna ulaşılamadı.' }, { status: 502 });
  }
}

export async function POST(request, { params }) {
  const guildId = params?.guildId;
  if (!guildId || !/^\d{15,22}$/.test(guildId)) {
    return NextResponse.json({ error: 'Geçersiz sunucu ID.' }, { status: 400 });
  }

  const cookieStore = cookies();
  const sessionCookie = cookieStore.get('midnight_user')?.value;
  const user = await verifySession(sessionCookie);
  if (!user?.id) {
    return NextResponse.json({ error: 'Önce Discord hesabınızla giriş yapmalısınız.' }, { status: 401 });
  }

  const secretKey = process.env.TURNSTILE_SECRET_KEY || '';
  if (!secretKey) {
    return NextResponse.json(
      { error: 'Sunucu tarafında Cloudflare TURNSTILE_SECRET_KEY yapılandırılmamış.' },
      { status: 500 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek gövdesi.' }, { status: 400 });
  }

  const token = String(body?.turnstileToken || '').trim();
  if (!token) {
    return NextResponse.json({ error: 'Lütfen "Ben robot değilim" doğrulamasını tamamlayın.' }, { status: 400 });
  }

  // Cloudflare Turnstile sunucu doğrulaması
  const remoteIp =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '';

  try {
    const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: secretKey,
        response: token,
        ...(remoteIp ? { remoteip: remoteIp } : {}),
      }),
    });
    const verifyJson = await verifyRes.json().catch(() => ({}));
    if (!verifyJson.success) {
      return NextResponse.json(
        { error: 'Cloudflare robot doğrulaması başarısız oldu. Lütfen tekrar deneyin.' },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json({ error: 'Cloudflare doğrulama servisine bağlanılamadı.' }, { status: 502 });
  }

  // Bot üzerinde rol verme + kanala otomatik silinecek mesaj gönderme
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/captcha/complete-web`, {
      method: 'POST',
      headers: {
        'x-api-key': BOT_API_SECRET,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ guildId, userId: user.id }),
    });
    const botData = await botRes.json().catch(() => ({}));
    if (!botRes.ok || !botData.success) {
      return NextResponse.json(
        { error: botData.error || 'Rol verilirken bir hata oluştu.' },
        { status: botRes.status || 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Bot API bağlantısı başarısız.' }, { status: 502 });
  }
}
