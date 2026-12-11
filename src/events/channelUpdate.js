const { Events } = require('discord.js');
const { sendModLog } = require('../modlog');

module.exports = {
  name: Events.ChannelUpdate,
  async execute(oldChannel, newChannel, client) {
    if (!newChannel || !newChannel.guild) return;

    try {
      const changes = [];
      if (oldChannel.name !== newChannel.name) {
        changes.push(`**📛 İsim:** \`#${oldChannel.name}\` ➔ \`#${newChannel.name}\``);
      }
      if (oldChannel.topic !== newChannel.topic) {
        changes.push(`**📌 Konu:** \`${oldChannel.topic || 'Yok'}\` ➔ \`${newChannel.topic || 'Yok'}\``);
      }
      if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) {
        changes.push(`**⏱️ Yavaş Mod:** \`${oldChannel.rateLimitPerUser || 0}s\` ➔ \`${newChannel.rateLimitPerUser || 0}s\``);
      }
      if (oldChannel.nsfw !== newChannel.nsfw) {
        changes.push(`**🔞 NSFW:** \`${oldChannel.nsfw ? 'Açık' : 'Kapalı'}\` ➔ \`${newChannel.nsfw ? 'Açık' : 'Kapalı'}\``);
      }

      if (changes.length === 0) return;

      const description = `>> **#${newChannel.name}** kanalı güncellendi!\n\n**📍 Kanal:** <#${newChannel.id}>\n${changes.join('\n')}`;

      await sendModLog(client, newChannel.guild.id, 'CHANNEL_EVENTS', {
        title: 'Kanal Güncellendi!',
        icon: '⚙️',
        color: 0x3498DB, // Mavi
        description,
        channelId: newChannel.id,
      });
    } catch (err) {
      console.error('[channelUpdate Log Hatası]:', err);
    }
  },
};
