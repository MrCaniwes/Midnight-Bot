const { PermissionFlagsBits } = require('discord.js');

const EMOJI_SLOT_LIMITS = { 0: 50, 1: 100, 2: 150, 3: 250 };
const STICKER_SLOT_LIMITS = { 0: 5, 1: 15, 2: 30, 3: 60 };

const MAX_EMOJI_BYTES = 256 * 1024;
const MAX_STICKER_BYTES = 512 * 1024;

function getManageExpressionsFlag() {
  return (
    PermissionFlagsBits?.ManageGuildExpressions ??
    PermissionFlagsBits?.ManageEmojisAndStickers
  );
}

function botHasManageExpressions(guild) {
  const me = guild?.members?.me;
  const flag = getManageExpressionsFlag();
  if (!me || !flag) return false;
  return Boolean(me.permissions?.has(flag));
}

function memberHasManageExpressions(member) {
  const flag = getManageExpressionsFlag();
  if (!member || !flag) return false;
  return Boolean(
    member.permissions?.has(flag) ||
      member.permissions?.has(PermissionFlagsBits?.Administrator)
  );
}

function getAssetSlotLimits(premiumTier = 0) {
  const tier = [0, 1, 2, 3].includes(Number(premiumTier)) ? Number(premiumTier) : 0;
  const emojiLimit = EMOJI_SLOT_LIMITS[tier] || 50;
  const stickerLimit = STICKER_SLOT_LIMITS[tier] || 5;
  return {
    tier,
    staticEmoji: emojiLimit,
    animatedEmoji: emojiLimit,
    sticker: stickerLimit,
  };
}

function sanitizeEmojiName(raw) {
  const trMap = {
    ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G',
    ı: 'i', İ: 'I', ö: 'o', Ö: 'O',
    ş: 's', Ş: 'S', ü: 'u', Ü: 'U',
  };
  const ascii = String(raw || '')
    .trim()
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, (ch) => trMap[ch] || '')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  return ascii.slice(0, 32);
}

function sanitizeStickerName(raw) {
  return String(raw || '').trim().slice(0, 30);
}

function parseCustomEmojiCode(raw) {
  const text = String(raw || '').trim();
  const match = text.match(/^<(a?):([a-zA-Z0-9_]{2,32}):(\d{15,22})>$/);
  if (!match) return null;
  const animated = match[1] === 'a';
  const name = match[2];
  const id = match[3];
  const ext = animated ? 'gif' : 'png';
  return {
    animated,
    name,
    id,
    url: `https://cdn.discordapp.com/emojis/${id}.${ext}?size=128&quality=lossless`,
  };
}

function isPrivateOrBlockedHost(hostname) {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }

  // IPv6 loopback / private / link-local / IPv4-mapped checks
  if (host.includes(':')) {
    if (
      host === '::' ||
      host === '::1' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('::ffff:')
    ) {
      return true;
    }
  }

  // IPv4 private / loopback / link-local / unspecified
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  return false;
}

function isSafeExternalImageUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateOrBlockedHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function resolveAssetBuffer({ dataUri, url, emojiCode, maxBytes = MAX_EMOJI_BYTES }) {
  let targetUrl = url ? String(url).trim() : '';
  let suggestedName = '';

  if (emojiCode) {
    const parsedCode = parseCustomEmojiCode(emojiCode);
    if (!parsedCode) {
      return {
        ok: false,
        error: 'Geçersiz emoji kodu! Örnek format: `<:ad:123456789012345678>` veya `<a:ad:123456789012345678>`.',
      };
    }
    targetUrl = parsedCode.url;
    suggestedName = parsedCode.name;
  }

  if (dataUri) {
    const str = String(dataUri).trim();
    const match = str.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif|apng));base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      return {
        ok: false,
        error: 'Desteklenmeyen dosya formatı. Yalnızca PNG, JPG, WEBP, GIF veya APNG yükleyebilirsiniz.',
      };
    }
    const contentType = match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (!buffer.length) {
      return { ok: false, error: 'Yüklenen görsel verisi boş.' };
    }
    if (buffer.length > maxBytes) {
      return {
        ok: false,
        error: `Dosya boyutu çok büyük (${Math.ceil(buffer.length / 1024)} KB). Maksimum sınır ${Math.floor(maxBytes / 1024)} KB.`,
      };
    }
    return { ok: true, buffer, contentType, suggestedName };
  }

  if (targetUrl) {
    if (!isSafeExternalImageUrl(targetUrl)) {
      return {
        ok: false,
        error: 'Yalnızca herkese açık geçerli HTTPS görsel URL adresleri kabul edilir.',
      };
    }

    let res;
    try {
      res = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'MidnightBot/2.4 (Guild Asset Importer)',
        },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      return { ok: false, error: 'Görsel URL adresinden indirilemedi (zaman aşımı veya bağlantı hatası).' };
    }

    if (!res.ok) {
      return { ok: false, error: `Görsel indirilemedi (HTTP ${res.status}).` };
    }

    const contentType = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const isDiscordCdn = targetUrl.startsWith('https://cdn.discordapp.com/') || targetUrl.startsWith('https://media.discordapp.net/');
    if (!contentType.startsWith('image/') && !(isDiscordCdn && contentType === 'application/octet-stream')) {
      return { ok: false, error: 'Belirtilen URL geçerli bir görsel dosyası döndürmedi.' };
    }

    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > maxBytes) {
      return {
        ok: false,
        error: `Görsel boyutu çok büyük (${Math.ceil(contentLength / 1024)} KB). Maksimum ${Math.floor(maxBytes / 1024)} KB.`,
      };
    }

    const arrBuf = await res.arrayBuffer();
    const buffer = Buffer.from(arrBuf);
    if (!buffer.length) {
      return { ok: false, error: 'İndirilen görsel boş.' };
    }
    if (buffer.length > maxBytes) {
      return {
        ok: false,
        error: `Görsel boyutu çok büyük (${Math.ceil(buffer.length / 1024)} KB). Maksimum ${Math.floor(maxBytes / 1024)} KB.`,
      };
    }

    return { ok: true, buffer, contentType, suggestedName };
  }

  return { ok: false, error: 'Görsel dosyası, URL veya emoji kodu belirtmelisiniz.' };
}

async function listGuildAssets(guild) {
  if (!guild) {
    return {
      emojis: [],
      stickers: [],
      limits: getAssetSlotLimits(0),
      botCanManage: false,
    };
  }

  const fetchedEmojis = await guild.emojis.fetch().catch(() => guild.emojis.cache);
  const fetchedStickers = await guild.stickers.fetch().catch(() => guild.stickers.cache);

  const emojis = Array.from(fetchedEmojis.values())
    .map((e) => ({
      id: e.id,
      name: e.name,
      animated: Boolean(e.animated),
      available: e.available !== false,
      url: e.imageURL ? e.imageURL({ size: 128 }) : `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}?size=128`,
      code: e.animated ? `<a:${e.name}:${e.id}>` : `<:${e.name}:${e.id}>`,
      createdAt: e.createdTimestamp || null,
    }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const stickers = Array.from(fetchedStickers.values())
    .map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description || '',
      tags: s.tags || '',
      format: s.format || 1,
      available: s.available !== false,
      url: s.url || `https://media.discordapp.net/stickers/${s.id}.png?size=160`,
      createdAt: s.createdTimestamp || null,
    }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  return {
    emojis,
    stickers,
    limits: getAssetSlotLimits(guild.premiumTier),
    botCanManage: botHasManageExpressions(guild),
  };
}

async function createGuildEmoji(guild, { name, dataUri, url, emojiCode, reason = 'Midnight Bot Emoji Yöneticisi' }) {
  if (!botHasManageExpressions(guild)) {
    return { ok: false, error: 'Botun bu sunucuda **İfadeleri Yönet** (Manage Guild Expressions) yetkisi yok.' };
  }

  const resolved = await resolveAssetBuffer({ dataUri, url, emojiCode, maxBytes: MAX_EMOJI_BYTES });
  if (!resolved.ok) return resolved;

  const finalName = sanitizeEmojiName(name || resolved.suggestedName);
  if (!finalName || finalName.length < 2) {
    return {
      ok: false,
      error: 'Geçerli bir emoji adı girin (en az 2 karakter, yalnızca harf, rakam ve alt çizgi).',
    };
  }

  try {
    const created = await guild.emojis.create({
      attachment: resolved.buffer,
      name: finalName,
      reason,
    });
    return {
      ok: true,
      emoji: {
        id: created.id,
        name: created.name,
        animated: Boolean(created.animated),
        url: created.imageURL ? created.imageURL({ size: 128 }) : `https://cdn.discordapp.com/emojis/${created.id}.${created.animated ? 'gif' : 'png'}?size=128`,
        code: created.animated ? `<a:${created.name}:${created.id}>` : `<:${created.name}:${created.id}>`,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: `Emoji oluşturulamadı: ${err.message || 'Discord API hatası (slot dolu veya görsel uygunsuz olabilir).'}`,
    };
  }
}

async function renameGuildEmoji(guild, emojiId, newName) {
  if (!botHasManageExpressions(guild)) {
    return { ok: false, error: 'Botun **İfadeleri Yönet** yetkisi yok.' };
  }

  const cleanName = sanitizeEmojiName(newName);
  if (!cleanName || cleanName.length < 2) {
    return { ok: false, error: 'Geçerli bir yeni emoji adı girin (en az 2 karakter, `[a-zA-Z0-9_]`).' };
  }

  const emoji =
    guild.emojis.cache.get(emojiId) ||
    (await guild.emojis.fetch(emojiId).catch(() => null));
  if (!emoji || emoji.guild?.id !== guild.id) {
    return { ok: false, error: 'Belirtilen emoji bu sunucuda bulunamadı.' };
  }

  try {
    const updated = await emoji.setName(cleanName, 'Midnight Bot Emoji Yöneticisi');
    return {
      ok: true,
      emoji: {
        id: updated.id,
        name: updated.name,
        animated: Boolean(updated.animated),
        code: updated.animated ? `<a:${updated.name}:${updated.id}>` : `<:${updated.name}:${updated.id}>`,
      },
    };
  } catch (err) {
    return { ok: false, error: `Emoji adı güncellenemedi: ${err.message}` };
  }
}

async function deleteGuildEmoji(guild, emojiId) {
  if (!botHasManageExpressions(guild)) {
    return { ok: false, error: 'Botun **İfadeleri Yönet** yetkisi yok.' };
  }

  const emoji =
    guild.emojis.cache.get(emojiId) ||
    (await guild.emojis.fetch(emojiId).catch(() => null));
  if (!emoji || emoji.guild?.id !== guild.id) {
    return { ok: false, error: 'Belirtilen emoji bu sunucuda bulunamadı.' };
  }

  try {
    await emoji.delete('Midnight Bot Emoji Yöneticisi');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: `Emoji silinemedi: ${err.message}` };
  }
}

async function createGuildSticker(guild, { name, tags, description = '', dataUri, url, reason = 'Midnight Bot Sticker Yöneticisi' }) {
  if (!botHasManageExpressions(guild)) {
    return { ok: false, error: 'Botun bu sunucuda **İfadeleri Yönet** (Manage Guild Expressions) yetkisi yok.' };
  }

  const cleanName = sanitizeStickerName(name);
  if (!cleanName || cleanName.length < 2) {
    return { ok: false, error: 'Sticker adı 2 ile 30 karakter arasında olmalıdır.' };
  }

  const cleanTags = String(tags || '').trim().slice(0, 30);
  if (!cleanTags) {
    return { ok: false, error: 'Sticker için ilgili emoji veya etiket girmelisiniz (örn: 🔥 veya smile).' };
  }

  const resolved = await resolveAssetBuffer({ dataUri, url, maxBytes: MAX_STICKER_BYTES });
  if (!resolved.ok) return resolved;

  try {
    const created = await guild.stickers.create({
      file: resolved.buffer,
      name: cleanName,
      tags: cleanTags,
      description: String(description || '').trim().slice(0, 100),
      reason,
    });
    return {
      ok: true,
      sticker: {
        id: created.id,
        name: created.name,
        tags: created.tags || cleanTags,
        description: created.description || '',
        url: created.url || `https://media.discordapp.net/stickers/${created.id}.png?size=160`,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: `Sticker oluşturulamadı: ${err.message || 'Discord API hatası (slot dolu veya dosya 512KB / PNG-APNG kuralına uymuyor olabilir).'}`,
    };
  }
}

async function deleteGuildSticker(guild, stickerId) {
  if (!botHasManageExpressions(guild)) {
    return { ok: false, error: 'Botun **İfadeleri Yönet** yetkisi yok.' };
  }

  const sticker =
    guild.stickers.cache.get(stickerId) ||
    (await guild.stickers.fetch(stickerId).catch(() => null));
  if (!sticker || sticker.guildId !== guild.id && sticker.guild?.id !== guild.id) {
    return { ok: false, error: 'Belirtilen sticker bu sunucuda bulunamadı.' };
  }

  try {
    await sticker.delete('Midnight Bot Sticker Yöneticisi');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: `Sticker silinemedi: ${err.message}` };
  }
}

module.exports = {
  MAX_EMOJI_BYTES,
  MAX_STICKER_BYTES,
  getAssetSlotLimits,
  botHasManageExpressions,
  memberHasManageExpressions,
  sanitizeEmojiName,
  sanitizeStickerName,
  parseCustomEmojiCode,
  isSafeExternalImageUrl,
  resolveAssetBuffer,
  listGuildAssets,
  createGuildEmoji,
  renameGuildEmoji,
  deleteGuildEmoji,
  createGuildSticker,
  deleteGuildSticker,
};
