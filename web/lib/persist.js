import { NextResponse } from 'next/server';

export const BOT_UNREACHABLE_WARNING =
  'Veritabanına kaydedildi ama bota ulaşılamadı. Değişiklik bota hemen yansımayabilir.';

/**
 * Kayıt sonucunu dürüstçe bildirir: ayar ne bota ne veritabanına yazılabildiyse
 * "başarılı" demek yerine hata döner. Yalnızca bot eksikse uyarı ekler.
 */
export function persistResponse({ bot, db }, payload = {}) {
  if (!bot && !db) {
    return NextResponse.json(
      { error: 'Kaydedilemedi: bota ve veritabanına ulaşılamadı. Lütfen tekrar deneyin.' },
      { status: 503 }
    );
  }
  return NextResponse.json({
    success: true,
    botNotified: Boolean(bot),
    ...(bot ? {} : { warning: BOT_UNREACHABLE_WARNING }),
    ...payload,
  });
}

/** Gerçek ayarlar okunamadığında varsayılanları göstermek yerine kullanılır. */
export function loadFailedResponse() {
  return NextResponse.json(
    { error: 'Kayıtlı ayarlar okunamadı: bota ve veritabanına ulaşılamadı.' },
    { status: 503 }
  );
}
