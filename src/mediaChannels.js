const { PermissionsBitField } = require('discord.js');
const { getMediaChannel } = require('./db');
const logger = require('./logger');

const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;
const VIDEO_EXTENSIONS = /\.(mp4|webm|mov|mkv|avi|flv|m4v)$/i;

const VIDEO_LINK_PATTERNS = [
  /https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//i,
  /https?:\/\/(?:www\.)?tiktok\.com\//i,
  /https?:\/\/(?:www\.)?streamable\.com\//i,
  /https?:\/\/(?:www\.)?vimeo\.com\//i,
  /https?:\/\/(?:clips\.)?twitch\.tv\//i,
  /https?:\/\/(?:twitter\.com|x\.com)\/[^/]+\/status\//i,
  /https?:\/\/(?:www\.)?instagram\.com\/(?:reel|p)\//i,
];

const IMAGE_LINK_PATTERNS = [
  /https?:\/\/(?:www\.)?tenor\.com\/view\//i,
  /https?:\/\/(?:media\.)?tenor\.com\//i,
  /https?:\/\/(?:www\.)?giphy\.com\/gifs\//i,
  /https?:\/\/(?:i\.)?imgur\.com\//i,
  /https?:\/\/(?:www\.)?prnt\.sc\//i,
  /https?:\/\/cdn\.discordapp\.com\/attachments\//i,
];

/**
 * Bir mesajın medya kanalı kurallarına uyup uymadığını denetler.
 */
async function handleMediaChannelMessage(message, client) {
  if (!message || !message.guild || !message.channel || message.author.bot) {
    return null;
  }

  const guildId = message.guild.id;
  const channelId = message.channel.id;

  const config = await getMediaChannel(guildId, channelId);
  if (!config) return null;

  // 1. Muafiyet Kontrolü (Yönetici, Mesajları Yönet veya muaf roller)
  if (
    message.member?.permissions.has(PermissionsBitField.Flags.Administrator) ||
    message.member?.permissions.has(PermissionsBitField.Flags.ManageMessages)
  ) {
    return null;
  }

  if (config.exemptRoleIds) {
    const exemptList = config.exemptRoleIds.split(',').map((id) => id.trim()).filter(Boolean);
    const hasExemptRole = exemptList.some((roleId) => message.member?.roles.cache.has(roleId));
    if (hasExemptRole) return null;
  }

  // 2. Ek Dosyaları (Attachments) İncele
  let hasImage = false;
  let hasVideo = false;

  for (const [, attachment] of message.attachments) {
    const contentType = attachment.contentType || '';
    const name = attachment.name || '';

    if (contentType.startsWith('image/') || IMAGE_EXTENSIONS.test(name)) {
      hasImage = true;
    }
    if (contentType.startsWith('video/') || VIDEO_EXTENSIONS.test(name)) {
      hasVideo = true;
    }
  }

  // 3. Link İncelemesi (Eğer allowLinks açıksa)
  let hasImageLink = false;
  let hasVideoLink = false;

  if (config.allowLinks && message.content) {
    const urls = message.content.match(/https?:\/\/[^\s]+/gi) || [];
    for (const url of urls) {
      if (IMAGE_EXTENSIONS.test(url) || IMAGE_LINK_PATTERNS.some((p) => p.test(url))) {
        hasImageLink = true;
      }
      if (VIDEO_EXTENSIONS.test(url) || VIDEO_LINK_PATTERNS.some((p) => p.test(url))) {
        hasVideoLink = true;
      }
    }
  }

  const hasAnyImage = hasImage || hasImageLink;
  const hasAnyVideo = hasVideo || hasVideoLink;

  // 4. Kural Doğrulama
  let isValid = false;
  let ruleDesc = '';

  if (config.allowedType === 'IMAGE_ONLY') {
    ruleDesc = 'sadece resim / fotoğraf';
    isValid = hasAnyImage && !hasAnyVideo;
  } else if (config.allowedType === 'VIDEO_ONLY') {
    ruleDesc = 'sadece video';
    isValid = hasAnyVideo && !hasAnyImage;
  } else {
    // ALL_MEDIA
    ruleDesc = 'resim veya video';
    isValid = hasAnyImage || hasAnyVideo;
  }

  // 5. Kurala Uymuyorsa Mesajı Sil ve Geçici Uyarı Gönder
  if (!isValid) {
    await message.delete().catch(() => {});

    const warningSeconds = Number(config.deleteWarningSeconds) || 5;
    if (warningSeconds > 0) {
      try {
        const warnMsg = await message.channel.send({
          content: `⚠️ <@${message.author.id}>, bu kanalda sohbet etmek yasaktır! Lütfen **${ruleDesc}** paylaşın. *(Bu uyarı ${warningSeconds} saniye sonra silinecektir)*`,
        });

        setTimeout(() => {
          warnMsg.delete().catch(() => {});
        }, warningSeconds * 1000);
      } catch (err) {}
    }

    return { deleted: true };
  }

  // 6. Kurala Uyuyorsa: Otomatik Tepki (Reactions)
  if (config.autoReactions) {
    const emojis = config.autoReactions.split(',').map((e) => e.trim()).filter(Boolean);
    for (const emoji of emojis) {
      try {
        await message.react(emoji);
      } catch (err) {}
    }
  }

  // 7. Kurala Uyuyorsa: Otomatik Tartışma Başlığı (Thread)
  if (config.autoThread && message.channel.isTextBased()) {
    try {
      const username = message.author.username.replace(/[^a-zA-Z0-9_\-\u00C0-\u017F\s]/g, '').slice(0, 15) || 'Üye';
      await message.startThread({
        name: `💬・${username} Paylaşımı`,
        autoArchiveDuration: 1440, // 24 saat
      });
    } catch (err) {
      logger.warn('MEDIA_CHANNEL', `Thread açılamadı: ${err.message}`);
    }
  }

  return { deleted: false };
}

module.exports = {
  handleMediaChannelMessage,
};
