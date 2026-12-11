const { Events, AuditLogEvent } = require('discord.js');
const { sendModLog } = require('../modlog');
const { checkStaffRateLimit } = require('../guard');

module.exports = {
  name: Events.GuildBanAdd,
  async execute(ban, client) {
    if (!ban || !ban.guild) return;

    try {
      const user = ban.user;
      const reason = ban.reason || '*Sebep belirtilmedi.*';

      let executor = null;
      try {
        await new Promise((r) => setTimeout(r, 900));
        if (ban.guild.members.me?.permissions.has('ViewAuditLog')) {
          const auditLogs = await ban.guild.fetchAuditLogs({
            type: AuditLogEvent.MemberBanAdd,
            limit: 1,
          }).catch(() => null);

          const log = auditLogs?.entries?.first();
          if (log && log.target?.id === user.id) {
            executor = log.executor;
          }
        }
      } catch (e) {}

      // Staff limit rate check (Mass ban / Nuker guard)
      if (executor) {
        try {
          await checkStaffRateLimit(ban.guild, executor, 'MEMBER_BAN', client);
        } catch (guardErr) {
          console.error('[guildBanAdd Guard Hatası]:', guardErr);
        }
      }

      let description = `>> **${user.username}** sunucudan yasaklandı!\n\n**👤 Kullanıcı:** <@${user.id}>\n**🆔 ID:** ${user.id}`;
      if (executor) {
        description += `\n**🛡️ Yasaklayan Yetkili:** <@${executor.id}> ( ${executor.id} )`;
      }
      description += `\n**📄 Sebep:** ${reason}`;

      await sendModLog(client, ban.guild.id, 'MOD_EVENTS', {
        title: 'Üye Yasaklandı!',
        icon: '🔨',
        color: 0xE74C3C, // Kırmızı
        description,
        thumbnail: user.displayAvatarURL ? user.displayAvatarURL() : null,
      });
    } catch (err) {
      console.error('[guildBanAdd Log Hatası]:', err);
    }
  },
};
