const { Events } = require('discord.js');
const { sendModLog } = require('../modlog');

module.exports = {
  name: Events.MessageUpdate,
  async execute(oldMessage, newMessage, client) {
    if (!newMessage || !newMessage.guild) return;

    // İçerik değişmediyse (örneğin sadece embed yüklendiğinde) yoksay
    if (oldMessage.content === newMessage.content) return;

    try {
      const author = newMessage.author || oldMessage.author;
      const isBot = Boolean(author?.bot);

      const authorText = author
        ? `<@${author.id}> ( ${author.id} )`
        : '`Bilinmeyen Kullanıcı`';

      const oldText = oldMessage.content
        ? `> ${oldMessage.content.split('\n').join('\n> ')}`
        : '*Eski içerik önbellekte yoktu.*';

      const newText = newMessage.content
        ? `> ${newMessage.content.split('\n').join('\n> ')}`
        : '*Yeni içerik boş.*';

      const description = `>> **Bir mesaj düzenlendi!**\n\n**👤 Yazan:** ${authorText}\n**📍 Kanal:** <#${newMessage.channel.id}>\n**🔗 Mesaj:** [Mesaja Git](${newMessage.url})\n\n**📝 Eski İçerik:**\n${oldText}\n\n**📝 Yeni İçerik:**\n${newText}`;

      await sendModLog(client, newMessage.guild.id, 'MESSAGE_EDIT', {
        title: 'Mesaj Düzenlendi!',
        icon: '✏️',
        color: 0xF1C40F, // Sarı / Gold
        description,
        channelId: newMessage.channel.id,
        isBot,
        thumbnail: author ? author.displayAvatarURL() : null,
      });
    } catch (err) {
      console.error('[messageUpdate Log Hatası]:', err);
    }
  },
};
