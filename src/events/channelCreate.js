const { Events, ChannelType } = require('discord.js');
const { sendModLog } = require('../modlog');

function getChannelTypeName(type) {
  switch (type) {
    case ChannelType.GuildText: return 'Metin Kanalı';
    case ChannelType.GuildVoice: return 'Ses Kanalı';
    case ChannelType.GuildCategory: return 'Kategori';
    case ChannelType.GuildAnnouncement: return 'Duyuru Kanalı';
    case ChannelType.GuildStageVoice: return 'Sahne Kanalı';
    case ChannelType.GuildForum: return 'Forum Kanalı';
    default: return 'Kanal';
  }
}

module.exports = {
  name: Events.ChannelCreate,
  async execute(channel, client) {
    if (!channel || !channel.guild) return;

    try {
      const description = `>> **#${channel.name}** kanalı oluşturuldu!\n\n**📍 Kanal:** <#${channel.id}>\n**📁 Tür:** ${getChannelTypeName(channel.type)}\n**🆔 ID:** ${channel.id}`;

      await sendModLog(client, channel.guild.id, 'CHANNEL_EVENTS', {
        title: 'Kanal Oluşturuldu!',
        icon: '📁',
        color: 0x2ECC71, // Yeşil
        description,
      });
    } catch (err) {
      console.error('[channelCreate Log Hatası]:', err);
    }
  },
};
