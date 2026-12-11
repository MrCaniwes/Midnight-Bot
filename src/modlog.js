const Discord = require('discord.js');
const {
  EmbedBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
} = Discord;
const { getModLogSettings } = require('./db');

/**
 * Mod-Log Gönderici Motoru
 * @param {import('discord.js').Client} client 
 * @param {string} guildId 
 * @param {string} category 'MESSAGE_DELETE' | 'MESSAGE_EDIT' | 'MEMBER_JOIN' | 'MEMBER_LEAVE' | 'MEMBER_UPDATE' | 'ROLE_EVENTS' | 'CHANNEL_EVENTS' | 'VOICE_EVENTS' | 'MOD_EVENTS' | 'EMOJI_EVENTS'
 * @param {Object} data 
 * {
 *   title: string,
 *   color: string (hex örn: '#EF4444'),
 *   icon: string,
 *   fields: Array<{ label: string, value: string }>,
 *   subText: string,
 *   channelId: string (olayın gerçekleştiği kanal),
 *   isBot: boolean (olayı yapan/hedef bot mu),
 *   thumbnail: string (opsiyonel avatar URL),
 * }
 */
async function sendModLog(client, guildId, category, data) {
  if (!client || !guildId || !data) return;

  try {
    const settings = await getModLogSettings(guildId);
    if (!settings || !settings.enabled || !settings.channelId) {
      return;
    }

    // 1. Kategori Bazlı Aç/Kapat (Toggle) Kontrolü
    const categoryMap = {
      MESSAGE_DELETE: settings.logMessageDelete,
      MESSAGE_EDIT: settings.logMessageEdit,
      MEMBER_JOIN: settings.logMemberJoin,
      MEMBER_LEAVE: settings.logMemberLeave,
      MEMBER_UPDATE: settings.logMemberUpdate,
      ROLE_EVENTS: settings.logRoleEvents,
      CHANNEL_EVENTS: settings.logChannelEvents,
      VOICE_EVENTS: settings.logVoiceEvents,
      MOD_EVENTS: settings.logModEvents,
      EMOJI_EVENTS: settings.logEmojiEvents,
    };

    if (categoryMap[category] === false) {
      return; // Bu kategori kullanıcı tarafından kapatılmış
    }

    // 2. Bot İşlemlerini Yoksay Kontrolü
    if (settings.ignoreBots && data.isBot) {
      return;
    }

    // 3. Kanal Yoksayma Kontrolü (Log kanalının kendisi veya yoksayılan kanallar)
    if (data.channelId) {
      if (data.channelId === settings.channelId) {
        return; // Sonsuz log döngüsünü önle
      }
      if (settings.ignoredChannels) {
        const ignoredList = settings.ignoredChannels.split(',').map((id) => id.trim()).filter(Boolean);
        if (ignoredList.includes(data.channelId)) {
          return;
        }
      }
    }

    // 4. Hedef Log Kanalını Bul
    const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
    if (!guild) return;

    const logChannel = guild.channels.cache.get(settings.channelId) || (await guild.channels.fetch(settings.channelId).catch(() => null));
    if (!logChannel || !logChannel.isTextBased()) {
      return;
    }

    let colorInt = 0x5865F2;
    if (typeof data.color === 'number') {
      colorInt = data.color;
    } else if (typeof data.color === 'string') {
      const cleanHex = data.color.replace('#', '');
      colorInt = parseInt(cleanHex, 16) || 0x5865F2;
    }
    const timeUnix = Math.floor(Date.now() / 1000);

    // 5. Components V2 Container Modu
    if (settings.messageType === 'CONTAINER' && ContainerBuilder && TextDisplayBuilder) {
      const container = new ContainerBuilder();
      container.setAccentColor(colorInt);

      // Başlık
      const titleText = data.icon ? `${data.icon} ${data.title}` : data.title;
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`### ${titleText}`)
      );

      // Ayırıcı
      if (SeparatorBuilder) {
        container.addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        );
      }

      // Detaylar (Doğrudan description varsa onu, yoksa fields'ı kullan)
      if (data.description) {
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(data.description)
        );
      } else if (Array.isArray(data.fields) && data.fields.length > 0) {
        const fieldLines = data.fields
          .map((f) => `• **${f.label}:** ${f.value}`)
          .join('\n');
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(fieldLines)
        );
      }

      // Zaman & Alt Metin
      const footerText = data.subText
        ? `*${data.subText} • <t:${timeUnix}:R>*`
        : `*<t:${timeUnix}:R>*`;

      if (SeparatorBuilder) {
        container.addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        );
      }
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(footerText)
      );

      // Gönder (Content kesinlikle eklenmemeli - IS_COMPONENTS_V2 kuralı)
      await logChannel.send({
        components: [container],
        flags: MessageFlags.IS_COMPONENTS_V2 || MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [], roles: [], users: [] },
      });
      return;
    }

    // 6. Embed Modu (veya Container Desteklenmeyen Durum)
    const embed = new EmbedBuilder()
      .setColor(colorInt)
      .setTitle(data.icon ? `${data.icon} ${data.title}` : data.title)
      .setTimestamp();

    if (data.description) {
      embed.setDescription(data.description);
    } else if (Array.isArray(data.fields) && data.fields.length > 0) {
      for (const f of data.fields) {
        embed.addFields({ name: f.label, value: f.value || '-', inline: f.inline || false });
      }
    }

    if (data.image) {
      embed.setImage(data.image);
    }

    if (data.thumbnail) {
      embed.setThumbnail(data.thumbnail);
    }

    if (data.subText) {
      embed.setFooter({ text: data.subText });
    }

    await logChannel.send({
      embeds: [embed],
      allowedMentions: { parse: [], roles: [], users: [] },
    });
  } catch (err) {
    console.error(`[ModLog] Hata (${guildId}/${category}):`, err.message);
  }
}

module.exports = {
  sendModLog,
};
