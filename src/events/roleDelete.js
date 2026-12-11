const { Events, AuditLogEvent } = require('discord.js');
const { sendModLog } = require('../modlog');
const { checkStaffRateLimit } = require('../guard');

module.exports = {
  name: Events.GuildRoleDelete,
  async execute(role, client) {
    if (!role || !role.guild) return;

    try {
      let executor = null;
      try {
        await new Promise((r) => setTimeout(r, 900));
        if (role.guild.members.me?.permissions.has('ViewAuditLog')) {
          const auditLogs = await role.guild.fetchAuditLogs({
            type: AuditLogEvent.RoleDelete,
            limit: 1,
          }).catch(() => null);

          const log = auditLogs?.entries?.first();
          if (log && log.target?.id === role.id) {
            executor = log.executor;
          }
        }
      } catch (e) {}

      // Staff limit rate check (Raid/Nuker guard)
      if (executor) {
        try {
          await checkStaffRateLimit(role.guild, executor, 'ROLE_DELETE', client);
        } catch (guardErr) {
          console.error('[roleDelete Guard Hatası]:', guardErr);
        }
      }

      let description = `>> **@${role.name}** rolü silindi!\n\n**🛡️ Rol Adı:** \`@${role.name}\`\n**🆔 ID:** ${role.id}`;
      if (executor) {
        description += `\n**🛡️ Silen Yetkili:** <@${executor.id}> (\`${executor.tag || executor.id}\`)`;
      }

      await sendModLog(client, role.guild.id, 'ROLE_EVENTS', {
        title: 'Rol Silindi!',
        icon: '🗑️',
        color: 0xE74C3C, // Kırmızı
        description,
      });
    } catch (err) {
      console.error('[roleDelete Log Hatası]:', err);
    }
  },
};
