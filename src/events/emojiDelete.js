const { Events } = require('discord.js');
const { sendModLog } = require('../modlog');

module.exports = {
  name: Events.GuildEmojiDelete,
  async execute(emoji, client) {
    if (!emoji || !emoji.guild) return;

    try {
      const description = `>> **:${emoji.name}:** emojisi sunucudan silindi!\n\n**😄 Emoji Adı:** \`:${emoji.name}:\`\n**🆔 ID:** ${emoji.id}`;

      await sendModLog(client, emoji.guild.id, 'EMOJI_EVENTS', {
        title: 'Emoji Silindi!',
        icon: '🗑️',
        color: 0xE74C3C, // Kırmızı
        description,
      });
    } catch (err) {
      console.error('[emojiDelete Log Hatası]:', err);
    }
  },
};
