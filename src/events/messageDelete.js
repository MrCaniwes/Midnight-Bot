const { Events, AuditLogEvent } = require('discord.js');
const { sendModLog } = require('../modlog');

module.exports = {
  name: Events.MessageDelete,
  async execute(message, client) {
    if (!message || !message.guild) return;

    try {
      const author = message.author;
      const isBot = Boolean(author?.bot);

      // 1. Bir yetkili sildiyse Audit Log'a yansır, kontrol edelim
      let executor = null;
      try {
        await new Promise((r) => setTimeout(r, 900)); // Discord API gecikmesi
        if (message.guild.members.me?.permissions.has('ViewAuditLog')) {
          const auditLogs = await message.guild.fetchAuditLogs({
            type: AuditLogEvent.MessageDelete,
            limit: 1,
          }).catch(() => null);

          const log = auditLogs?.entries?.first();

          if (log && log.extra?.channel?.id === message.channel.id) {
            // Makinenin saati bozuk olduğu durumlar için Discord'dan gerçek saati çekmeyi dene
            let currentRealTime = Date.now();
            try {
              const res = await fetch('https://discord.com/api/v10/gateway').catch(() => null);
              const dateHeader = res?.headers?.get?.('date');
              if (dateHeader) currentRealTime = new Date(dateHeader).getTime();
            } catch (e) {}

            // Discord silme işlemlerini 5 dakika boyunca grupladığı için toleransı 5 dakika (300000ms) yapıyoruz
            if (currentRealTime - log.createdTimestamp < 300000) {
              // Eğer silen kişi mesajın sahibi değilse, silen bir yetkilidir
              if (log.executor && log.executor.id !== author?.id) {
                executor = log.executor;
              }
            }
          }
        }
      } catch (err) {}

      const authorText = author
        ? `<@${author.id}> ( ${author.id} )`
        : '`Önbellekte olmayan eski mesaj`';

      let contentText = message.content
        ? `> ${message.content.split('\n').join('\n> ')}`
        : '';
      const attachmentsText = message.attachments?.map((a) => `📎 [Medya/Dosya Linki](${a.url})`).join('\n') || '';

      if (!contentText && !attachmentsText) {
        contentText = '`İçerik okunamadı veya sistemde yok.`';
      } else if (attachmentsText) {
        contentText += `\n\n**Ekler:**\n${attachmentsText}`;
      }

      let description = `>> **Bir mesaj silindi!**\n\n**👤 Yazan:** ${authorText}`;
      if (executor) {
        description += `\n**🛡️ Silen Yetkili:** <@${executor.id}> ( ${executor.id} )`;
      }
      description += `\n**📍 Kanal:** <#${message.channel.id}>\n\n**📝 İçerik:**\n${contentText}`;

      // Eğer silinen mesajda resim varsa, log embedine bu resmi yerleştir
      const firstImage = message.attachments?.find((a) => a.contentType && a.contentType.startsWith('image/'));

      await sendModLog(client, message.guild.id, 'MESSAGE_DELETE', {
        title: 'Mesaj Silindi!',
        icon: '🗑️',
        color: 0xE67E22, // Turuncu
        description,
        channelId: message.channel.id,
        isBot,
        image: firstImage ? firstImage.url : null,
      });
    } catch (err) {
      console.error('[messageDelete Log Hatası]:', err);
    }
  },
};
