const crypto = require('crypto');
const zlib = require('zlib');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
} = require('discord.js');
const { getCaptchaSettings, saveCaptchaSettings } = require('./db');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const activeChallenges = new Map(); // `${guildId}:${userId}` -> challengeState

// 5x7 piksel bitmap glifleri
const GLYPHS_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
};

// CRC32 lookup table for PNG chunks
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function generateCaptchaCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  }
  return code;
}

function generateCaptchaPng(code) {
  const width = 360;
  const height = 120;
  const raw = Buffer.alloc(height * (1 + width * 3), 255); // PNG filter 0 + white RGB

  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // filter none
  }

  const setPixel = (x, y, r, g, b) => {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || px >= width || py < 0 || py >= height) return;
    const idx = py * (1 + width * 3) + 1 + px * 3;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
  };

  const drawLine = (x0, y0, x1, y1, r, g, b, thickness = 1) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      for (let dx = -thickness; dx <= thickness; dx++) {
        for (let dy = -thickness; dy <= thickness; dy++) {
          setPixel(cx + dx, cy + dy, r, g, b);
        }
      }
    }
  };

  const drawDisc = (cx, cy, radius, r, g, b) => {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        if (dx * dx + dy * dy <= radius * radius) {
          setPixel(cx + dx, cy + dy, r, g, b);
        }
      }
    }
  };

  // Arka plan renkli gürültü benekleri
  for (let i = 0; i < 650; i++) {
    const rx = crypto.randomInt(0, width);
    const ry = crypto.randomInt(0, height);
    const r = crypto.randomInt(60, 220);
    const g = crypto.randomInt(60, 220);
    const b = crypto.randomInt(60, 220);
    drawDisc(rx, ry, crypto.randomInt(1, 3), r, g, b);
  }

  // Arka plan çapraz çizgiler
  for (let i = 0; i < 6; i++) {
    drawLine(
      crypto.randomInt(0, width),
      crypto.randomInt(0, height),
      crypto.randomInt(0, width),
      crypto.randomInt(0, height),
      40,
      40,
      50,
      1
    );
  }

  // Karakterleri hafif dalga/kayma ile çiz
  const chars = String(code || '').toUpperCase().split('');
  const charStep = Math.floor((width - 44) / Math.max(1, chars.length));
  const scaleX = 8;
  const scaleY = 8;

  chars.forEach((ch, idx) => {
    const glyph = GLYPHS_5X7[ch];
    if (!glyph) return;
    const baseX = 24 + idx * charStep + crypto.randomInt(-3, 4);
    const baseY = 26 + crypto.randomInt(-8, 12);
    const shear = (crypto.randomInt(-3, 4)) * 0.08;

    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] !== '1') continue;
        const gx = baseX + col * scaleX + row * shear * 6;
        const gy = baseY + row * scaleY + Math.round(Math.sin((idx * 1.4) + col * 0.7) * 2);
        for (let sx = 0; sx < scaleX; sx++) {
          for (let sy = 0; sy < scaleY; sy++) {
            setPixel(gx + sx, gy + sy, 18, 22, 30);
          }
        }
      }
    }
  });

  // Ön plan şaşırtıcı daireler ve çizgiler
  for (let i = 0; i < 14; i++) {
    drawDisc(crypto.randomInt(15, width - 15), crypto.randomInt(15, height - 15), crypto.randomInt(2, 5), 24, 24, 30);
  }
  for (let i = 0; i < 3; i++) {
    drawLine(0, crypto.randomInt(15, height - 15), width, crypto.randomInt(15, height - 15), 25, 25, 30, 1);
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idatData = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idatData),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clearChallenge(guildId, userId) {
  const key = `${guildId}:${userId}`;
  const state = activeChallenges.get(key);
  if (state?.timer) {
    clearTimeout(state.timer);
  }
  activeChallenges.delete(key);
  return state;
}

async function sendAuditLog(guild, settings, embed) {
  if (!settings?.logChannelId) return;
  const logCh =
    guild.channels.cache.get(settings.logChannelId) ||
    (await guild.channels.fetch(settings.logChannelId).catch(() => null));
  if (logCh && logCh.isTextBased()) {
    await logCh.send({ embeds: [embed] }).catch(() => {});
  }
}

async function completeMemberVerification(client, guildId, userId, sourceLabel = 'CAPTCHA') {
  if (!client || !guildId || !userId) {
    return { success: false, error: 'Eksik parametreler.' };
  }

  const settings = await getCaptchaSettings(guildId);
  if (!settings.enabled || !settings.verifiedRoleId) {
    return { success: false, error: 'Bu sunucuda doğrulama sistemi aktif veya rolü tanımlı değil.' };
  }

  const guild =
    client.guilds.cache.get(guildId) ||
    (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

  const member =
    guild.members.cache.get(userId) ||
    (await guild.members.fetch(userId).catch(() => null));
  if (!member) return { success: false, error: 'Bu sunucunun üyesi değilsiniz.' };

  const botMember = guild.members.me || (await guild.members.fetchMe().catch(() => null));
  const verifiedRole =
    guild.roles.cache.get(settings.verifiedRoleId) ||
    (await guild.roles.fetch(settings.verifiedRoleId).catch(() => null));
  if (!verifiedRole) {
    return { success: false, error: 'Doğrulama rolü sunucuda bulunamadı.' };
  }
  if (botMember && verifiedRole.position >= botMember.roles.highest.position) {
    return { success: false, error: 'Botun rol hiyerarşisi doğrulama rolünü vermeye yetmiyor.' };
  }

  clearChallenge(guildId, userId);

  try {
    if (!member.roles.cache.has(verifiedRole.id)) {
      await member.roles.add(verifiedRole, `Midnight Captcha Doğrulama (${sourceLabel})`);
    }
    if (settings.unverifiedRoleId && member.roles.cache.has(settings.unverifiedRoleId)) {
      const unvRole = guild.roles.cache.get(settings.unverifiedRoleId);
      if (!unvRole || !botMember || unvRole.position < botMember.roles.highest.position) {
        await member.roles.remove(settings.unverifiedRoleId, 'Captcha doğrulaması tamamlandı').catch(() => {});
      }
    }
  } catch (err) {
    return { success: false, error: `Rol atanamadı: ${err.message}` };
  }

  // Doğrulama kanalına başarı bildirimi gönder (ayarlanan süre sonra otomatik silinir)
  if (settings.verifyChannelId) {
    const vCh =
      guild.channels.cache.get(settings.verifyChannelId) ||
      (await guild.channels.fetch(settings.verifyChannelId).catch(() => null));
    if (vCh && vCh.isTextBased()) {
      const successEmbed = new EmbedBuilder()
        .setColor('#10B981')
        .setTitle('✅ Doğrulama Tamamlandı!')
        .setDescription(
          `<@${userId}> doğrulamayı başarıyla geçti ve **${guild.name}** sunucusuna erişim kazandı!`
        )
        .setFooter({ text: `Yöntem: ${sourceLabel}` })
        .setTimestamp();

      const sent = await vCh.send({ embeds: [successEmbed] }).catch(() => null);
      if (sent && settings.notifyDeleteSeconds > 0) {
        setTimeout(() => {
          sent.delete().catch(() => {});
        }, settings.notifyDeleteSeconds * 1000);
      }
    }
  }

  const logEmbed = new EmbedBuilder()
    .setColor('#10B981')
    .setTitle('🛡️ Captcha Doğrulandı')
    .setDescription(
      `**Üye:** <@${userId}> (\`${userId}\`)\n` +
        `**Yöntem:** ${sourceLabel}\n` +
        `**Verilen Rol:** <@&${verifiedRole.id}>`
    )
    .setTimestamp();
  await sendAuditLog(guild, settings, logEmbed);

  return { success: true };
}

async function startMemberCaptcha(member, client, overrideSettings = null) {
  if (!member || !member.guild || member.user?.bot) {
    return { started: false, reason: 'INVALID_MEMBER' };
  }

  const guildId = member.guild.id;
  const userId = member.id;
  const settings = overrideSettings || (await getCaptchaSettings(guildId));

  if (!settings.enabled || !settings.verifiedRoleId) {
    return { started: false, reason: 'DISABLED' };
  }

  // Zaten doğrulanmışsa tekrar sorma
  if (member.roles.cache.has(settings.verifiedRoleId)) {
    return { started: false, reason: 'ALREADY_VERIFIED' };
  }

  // Doğrulanmamış karantina rolü varsa ver
  if (settings.unverifiedRoleId && !member.roles.cache.has(settings.unverifiedRoleId)) {
    const botMember = member.guild.members.me || (await member.guild.members.fetchMe().catch(() => null));
    const unvRole = member.guild.roles.cache.get(settings.unverifiedRoleId);
    if (unvRole && (!botMember || unvRole.position < botMember.roles.highest.position)) {
      await member.roles.add(unvRole, 'Captcha doğrulama bekliyor').catch(() => {});
    }
  }

  // Web Turnstile modunda kullanıcı paneldeki butondan siteye gider
  if (settings.mode === 'WEB_TURNSTILE') {
    return { started: true, mode: 'WEB_TURNSTILE' };
  }

  clearChallenge(guildId, userId);

  const code = generateCaptchaCode(6);
  const pngBuffer = generateCaptchaPng(code);
  const attachment = new AttachmentBuilder(pngBuffer, { name: 'captcha.png' });

  const embed = new EmbedBuilder()
    .setColor('#5865F2')
    .setTitle(`🛡️ ${member.guild.name} — Doğrulama`)
    .setDescription(
      `**Ben Robot Değilim**\n` +
        `<@${userId}>, sunucuya erişim kazanmak için aşağıdaki görseldeki **6 haneli kodu** ` +
        `**${settings.timeoutSeconds} saniye** içinde ${
          settings.mode === 'IMAGE_DM' ? 'buraya (DM)' : 'bu kanala'
        } yazın.`
    )
    .setImage('attachment://captcha.png')
    .setFooter({
      text: settings.kickOnFail
        ? 'Süre dolarsa veya hak biterse sunucudan atılırsınız.'
        : `Maksimum ${settings.maxAttempts} deneme hakkınız var.`,
    })
    .setTimestamp();

  let promptMsg = null;
  let actualMode = settings.mode;

  if (settings.mode === 'IMAGE_DM') {
    promptMsg = await member.send({ embeds: [embed], files: [attachment] }).catch(() => null);
    if (!promptMsg) {
      // DM kapalıysa doğrulama kanalına fallback
      actualMode = 'IMAGE_CHANNEL';
    }
  }

  if (actualMode === 'IMAGE_CHANNEL') {
    if (!settings.verifyChannelId) {
      return { started: false, reason: 'NO_CHANNEL' };
    }
    const ch =
      member.guild.channels.cache.get(settings.verifyChannelId) ||
      (await member.guild.channels.fetch(settings.verifyChannelId).catch(() => null));
    if (!ch || !ch.isTextBased()) {
      return { started: false, reason: 'INVALID_CHANNEL' };
    }
    promptMsg = await ch
      .send({ content: `<@${userId}>`, embeds: [embed], files: [attachment] })
      .catch(() => null);
  }

  if (!promptMsg) {
    return { started: false, reason: 'SEND_FAILED' };
  }

  const timer = setTimeout(async () => {
    const expired = clearChallenge(guildId, userId);
    if (!expired) return;
    if (expired.promptMsg) {
      expired.promptMsg.delete().catch(() => {});
    }
    if (settings.kickOnFail) {
      const m = await member.guild.members.fetch(userId).catch(() => null);
      if (m && !m.roles.cache.has(settings.verifiedRoleId) && m.kickable) {
        await m.kick('Captcha doğrulama süresi doldu').catch(() => {});
      }
    }
  }, settings.timeoutSeconds * 1000);

  activeChallenges.set(`${guildId}:${userId}`, {
    guildId,
    userId,
    code,
    mode: actualMode,
    channelId: promptMsg.channelId,
    promptMsg,
    attemptsLeft: settings.maxAttempts,
    timer,
  });

  return { started: true, mode: actualMode };
}

async function handleCaptchaMessage(message, client) {
  if (!message || message.author?.bot || !message.content) return false;

  const userId = message.author.id;
  let challenge = null;

  if (message.guild) {
    const key = `${message.guild.id}:${userId}`;
    const candidate = activeChallenges.get(key);
    if (candidate && candidate.channelId === message.channel.id) {
      challenge = candidate;
    } else {
      // Doğrulama kanalına doğrulamasız ekstra mesaj atılırsa kanal düzenini korumak için kontrol et
      const settings = await getCaptchaSettings(message.guild.id);
      if (
        settings.enabled &&
        settings.verifyChannelId === message.channel.id &&
        (settings.mode === 'IMAGE_CHANNEL' || settings.mode === 'WEB_TURNSTILE')
      ) {
        if (candidate && message.content.trim().toUpperCase() === candidate.code) {
          challenge = candidate;
        }
      }
    }
  } else {
    // DM mesajı: Kullanıcının aktif DM challenge'ını bul
    for (const ch of activeChallenges.values()) {
      if (ch.userId === userId && ch.mode === 'IMAGE_DM') {
        challenge = ch;
        break;
      }
    }
  }

  if (!challenge) return false;

  const guess = message.content.trim().toUpperCase();
  const settings = await getCaptchaSettings(challenge.guildId);

  if (guess === challenge.code) {
    if (challenge.promptMsg && message.guild) {
      challenge.promptMsg.delete().catch(() => {});
    }
    if (message.guild) {
      message.delete().catch(() => {});
    } else {
      await message.reply('✅ Doğrulama başarılı! Sunucu rolünüz tanımlandı.').catch(() => {});
    }
    await completeMemberVerification(
      client,
      challenge.guildId,
      userId,
      challenge.mode === 'IMAGE_DM' ? 'DM Resimli Captcha' : 'Kanal Resimli Captcha'
    );
    return true;
  }

  challenge.attemptsLeft -= 1;
  if (message.guild) {
    message.delete().catch(() => {});
  }

  if (challenge.attemptsLeft <= 0) {
    clearChallenge(challenge.guildId, userId);
    if (challenge.promptMsg && message.guild) {
      challenge.promptMsg.delete().catch(() => {});
    }
    const failMsg = await message.channel
      .send(`❌ <@${userId}> doğrulama hakkınız doldu!`)
      .catch(() => null);
    if (failMsg && message.guild) {
      setTimeout(() => failMsg.delete().catch(() => {}), 5000);
    }

    if (settings.kickOnFail) {
      const guild = client.guilds.cache.get(challenge.guildId);
      const member = guild ? await guild.members.fetch(userId).catch(() => null) : null;
      if (member && member.kickable) {
        await member.kick('Captcha başarısız deneme limiti aşıldı').catch(() => {});
      }
    }
    return true;
  }

  const warnMsg = await message.channel
    .send(`⚠️ <@${userId}> hatalı kod! Kalan deneme hakkı: **${challenge.attemptsLeft}**`)
    .catch(() => null);
  if (warnMsg && message.guild) {
    setTimeout(() => warnMsg.delete().catch(() => {}), 5000);
  }
  return true;
}

async function sendCaptchaPanel(client, guildId) {
  const settings = await getCaptchaSettings(guildId);
  if (!settings.verifyChannelId) {
    return { success: false, error: 'Doğrulama kanalı seçilmemiş.' };
  }

  const guild =
    client.guilds.cache.get(guildId) ||
    (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

  const channel =
    guild.channels.cache.get(settings.verifyChannelId) ||
    (await guild.channels.fetch(settings.verifyChannelId).catch(() => null));
  if (!channel || channel.guildId !== guild.id || !channel.isTextBased()) {
    return { success: false, error: 'Seçilen doğrulama kanalı bulunamadı.' };
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://midnight.mrcaniwes.store').replace(/\/+$/, '');
  const embed = new EmbedBuilder()
    .setColor(settings.mode === 'WEB_TURNSTILE' ? '#F59E0B' : '#10B981')
    .setTitle(settings.panelTitle || '🛡️ Sunucu Doğrulama')
    .setDescription(
      settings.panelDescription ||
        'Sunucuya erişmek için aşağıdaki butona tıklayarak robot olmadığınızı doğrulayın.'
    )
    .setFooter({
      text:
        settings.mode === 'WEB_TURNSTILE'
          ? 'Discord Hesabı + Cloudflare Turnstile Doğrulaması'
          : 'Midnight Captcha Koruma Sistemi',
    })
    .setTimestamp();

  const btn =
    settings.mode === 'WEB_TURNSTILE'
      ? new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setURL(`${appUrl}/verify/${guildId}`)
          .setLabel(settings.panelButtonLabel || 'Ben Robot Değilim')
          .setEmoji('🛡️')
      : new ButtonBuilder()
          .setCustomId(`captcha_start_${guildId}`)
          .setStyle(ButtonStyle.Success)
          .setLabel(settings.panelButtonLabel || 'Ben Robot Değilim')
          .setEmoji('🛡️');

  const row = new ActionRowBuilder().addComponents(btn);

  let sentMsg = null;
  if (settings.panelMessageId) {
    const existing = await channel.messages.fetch(settings.panelMessageId).catch(() => null);
    if (existing) {
      sentMsg = await existing.edit({ embeds: [embed], components: [row] }).catch(() => null);
    }
  }
  if (!sentMsg) {
    sentMsg = await channel.send({ embeds: [embed], components: [row] }).catch(() => null);
  }
  if (!sentMsg) {
    return { success: false, error: 'Doğrulama paneli kanala gönderilemedi.' };
  }

  const saved = await saveCaptchaSettings(guildId, {
    ...settings,
    panelMessageId: sentMsg.id,
  });

  return { success: true, settings: saved, messageId: sentMsg.id };
}

module.exports = {
  generateCaptchaCode,
  generateCaptchaPng,
  startMemberCaptcha,
  completeMemberVerification,
  handleCaptchaMessage,
  sendCaptchaPanel,
};
