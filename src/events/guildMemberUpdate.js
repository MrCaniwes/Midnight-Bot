const { Events } = require('discord.js');
const { sendModLog } = require('../modlog');
const { checkClanTag } = require('../clantag');

module.exports = {
  name: Events.GuildMemberUpdate,
  async execute(oldMember, newMember, client) {
    if (!newMember || !newMember.guild) return;

    // Klan / İsim Tag Sistemi Kontrolü
    try {
      await checkClanTag(newMember, client);
    } catch (tagErr) {
      console.warn('[guildMemberUpdate Tag Hatası]:', tagErr.message);
    }

    try {
      const isBot = Boolean(newMember.user?.bot);

      // 1. Rol Değişiklikleri
      const addedRoles = newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id));
      const removedRoles = oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id));

      if (addedRoles.size > 0 || removedRoles.size > 0) {
        let description = `>> **${newMember.user.username}** rolleri güncellendi!\n\n**👤 Kullanıcı:** <@${newMember.id}> ( ${newMember.id} )`;
        if (addedRoles.size > 0) {
          description += `\n**➕ Eklenen Roller:** ${addedRoles.map((r) => `<@&${r.id}>`).join(' ')}`;
        }
        if (removedRoles.size > 0) {
          description += `\n**➖ Alınan Roller:** ${removedRoles.map((r) => `<@&${r.id}>`).join(' ')}`;
        }

        await sendModLog(client, newMember.guild.id, 'MEMBER_UPDATE', {
          title: 'Roller Güncellendi!',
          icon: '🛡️',
          color: 0x3498DB, // Mavi
          description,
          isBot,
          thumbnail: newMember.user.displayAvatarURL ? newMember.user.displayAvatarURL() : null,
        });
      }

      // 2. Takma Ad (Nickname) Değişikliği
      if (oldMember.nickname !== newMember.nickname) {
        const oldNick = oldMember.nickname || oldMember.user.username;
        const newNick = newMember.nickname || newMember.user.username;

        const description = `>> **${newMember.user.username}** sunucu takma adını değiştirdi!\n\n**👤 Kullanıcı:** <@${newMember.id}> ( ${newMember.id} )\n**🏷️ Eski Takma Ad:** \`${oldNick}\`\n**🏷️ Yeni Takma Ad:** \`${newNick}\``;

        await sendModLog(client, newMember.guild.id, 'MEMBER_UPDATE', {
          title: 'Takma Ad Değiştirildi!',
          icon: '🏷️',
          color: 0xF39C12, // Amber
          description,
          isBot,
          thumbnail: newMember.user.displayAvatarURL ? newMember.user.displayAvatarURL() : null,
        });
      }

      // 3. Zamanaşımı (Timeout / Mute) Kontrolü
      const oldTimeout = oldMember.communicationDisabledUntilTimestamp || 0;
      const newTimeout = newMember.communicationDisabledUntilTimestamp || 0;
      const now = Date.now();

      if (newTimeout > now && oldTimeout <= now) {
        const untilUnix = Math.floor(newTimeout / 1000);
        const description = `>> **${newMember.user.username}** kullanıcısına zaman aşımı uygulandı!\n\n**👤 Kullanıcı:** <@${newMember.id}> ( ${newMember.id} )\n**⏳ Bitiş:** <t:${untilUnix}:F> (<t:${untilUnix}:R>)`;

        await sendModLog(client, newMember.guild.id, 'MEMBER_UPDATE', {
          title: 'Zamanaşımı Uygulandı!',
          icon: '⏳',
          color: 0xE74C3C, // Kırmızı
          description,
          isBot,
          thumbnail: newMember.user.displayAvatarURL ? newMember.user.displayAvatarURL() : null,
        });
      } else if (oldTimeout > now && newTimeout <= now) {
        const description = `>> **${newMember.user.username}** zaman aşımı cezası kaldırıldı!\n\n**👤 Kullanıcı:** <@${newMember.id}> ( ${newMember.id} )`;

        await sendModLog(client, newMember.guild.id, 'MEMBER_UPDATE', {
          title: 'Zamanaşımı Kaldırıldı!',
          icon: '🔓',
          color: 0x2ECC71, // Yeşil
          description,
          isBot,
          thumbnail: newMember.user.displayAvatarURL ? newMember.user.displayAvatarURL() : null,
        });
      }
    } catch (err) {
      console.error('[guildMemberUpdate Log Hatası]:', err);
    }
  },
};
