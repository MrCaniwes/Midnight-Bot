const { Events } = require('discord.js');
const { sendModLog } = require('../modlog');

module.exports = {
  name: Events.GuildEmojiCreate,
  async execute(emoji, client) {
    if (!emoji || !emoji.guild) return;

    try {
      const description = `>> **:${emoji.name}:** emojisi sunucuya eklendi!\n\n**😄 Emoji:** ${emoji} (\`:${emoji.name}:\`)\n**🆔 ID:** ${emoji.id}`;

      await sendModLog(client, emoji.guild.id, 'EMOJI_EVENTS', {
        title: 'Emoji Eklendi!',
        icon: '😄',
        color: 0x2ECC71, // Yeşil
        description,
        thumbnail: emoji.imageURL ? emoji.imageURL() : null,
      });
    } catch (err) {
      console.error('[emojiCreate Log Hatası]:', err);
    }
  },
};
