const { Events, AuditLogEvent } = require('discord.js');
const { sendModLog } = require('../modlog');

module.exports = {
  name: Events.GuildBanRemove,
  async execute(ban, client) {
    if (!ban || !ban.guild) return;

    try {
      const user = ban.user;

      let executor = null;
      try {
        await new Promise((r) => setTimeout(r, 900));
        if (ban.guild.members.me?.permissions.has('ViewAuditLog')) {
          const auditLogs = await ban.guild.fetchAuditLogs({
            type: AuditLogEvent.MemberBanRemove,
            limit: 1,
          }).catch(() => null);

          const log = auditLogs?.entries?.first();
          if (log && log.target?.id === user.id) {
            executor = log.executor;
          }
        }
      } catch (e) {}

      let description = `>> **${user.username}** yasağı kaldırıldı!\n\n**👤 Kullanıcı:** <@${user.id}>\n**🆔 ID:** ${user.id}`;
      if (executor) {
        description += `\n**🛡️ Yasağı Kaldıran Yetkili:** <@${executor.id}> ( ${executor.id} )`;
      }

      await sendModLog(client, ban.guild.id, 'MOD_EVENTS', {
        title: 'Yasak Kaldırıldı!',
        icon: '🔓',
        color: 0x2ECC71, // Yeşil
        description,
        thumbnail: user.displayAvatarURL ? user.displayAvatarURL() : null,
      });
    } catch (err) {
      console.error('[guildBanRemove Log Hatası]:', err);
    }
  },
};
