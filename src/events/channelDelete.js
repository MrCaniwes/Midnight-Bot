const { Events, AuditLogEvent } = require('discord.js');
const { sendModLog } = require('../modlog');
const { checkStaffRateLimit } = require('../guard');

module.exports = {
  name: Events.ChannelDelete,
  async execute(channel, client) {
    if (!channel || !channel.guild) return;

    try {
      let executor = null;
      try {
        await new Promise((r) => setTimeout(r, 900));
        if (channel.guild.members.me?.permissions.has('ViewAuditLog')) {
          const auditLogs = await channel.guild.fetchAuditLogs({
            type: AuditLogEvent.ChannelDelete,
            limit: 1,
          }).catch(() => null);

          const log = auditLogs?.entries?.first();
          if (log && log.target?.id === channel.id) {
            executor = log.executor;
          }
        }
      } catch (e) {}

      // Staff limit rate check (Raid/Nuker guard)
      if (executor) {
        try {
          await checkStaffRateLimit(channel.guild, executor, 'CHANNEL_DELETE', client);
        } catch (guardErr) {
          console.error('[channelDelete Guard Hatası]:', guardErr);
        }
      }

      let description = `>> **#${channel.name}** kanalı silindi!\n\n**📍 Kanal Adı:** \`#${channel.name}\`\n**🆔 ID:** ${channel.id}`;
      if (executor) {
        description += `\n**🛡️ Silen Yetkili:** <@${executor.id}> (\`${executor.tag || executor.id}\`)`;
      }

      await sendModLog(client, channel.guild.id, 'CHANNEL_EVENTS', {
        title: 'Kanal Silindi!',
        icon: '🗑️',
        color: 0xE74C3C, // Kırmızı
        description,
      });
    } catch (err) {
      console.error('[channelDelete Log Hatası]:', err);
    }
  },
};
