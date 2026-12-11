const { Events } = require('discord.js');
const { sendModLog } = require('../modlog');

module.exports = {
  name: Events.GuildRoleUpdate,
  async execute(oldRole, newRole, client) {
    if (!newRole || !newRole.guild) return;

    try {
      const changes = [];
      if (oldRole.name !== newRole.name) {
        changes.push(`**📛 İsim:** \`@${oldRole.name}\` ➔ \`@${newRole.name}\``);
      }
      if (oldRole.hexColor !== newRole.hexColor) {
        changes.push(`**🎨 Renk:** \`${oldRole.hexColor}\` ➔ \`${newRole.hexColor}\``);
      }
      if (oldRole.hoist !== newRole.hoist) {
        changes.push(`**👥 Ayrı Gösterim:** \`${oldRole.hoist ? 'Açık' : 'Kapalı'}\` ➔ \`${newRole.hoist ? 'Açık' : 'Kapalı'}\``);
      }
      if (oldRole.mentionable !== newRole.mentionable) {
        changes.push(`**🔔 Etiketlenebilir:** \`${oldRole.mentionable ? 'Evet' : 'Hayır'}\` ➔ \`${newRole.mentionable ? 'Evet' : 'Hayır'}\``);
      }

      if (changes.length === 0) return;

      const description = `>> **@${newRole.name}** rolü güncellendi!\n\n**🛡️ Rol:** <@&${newRole.id}>\n${changes.join('\n')}`;

      await sendModLog(client, newRole.guild.id, 'ROLE_EVENTS', {
        title: 'Rol Güncellendi!',
        icon: '⚙️',
        color: newRole.color || 0x3498DB,
        description,
      });
    } catch (err) {
      console.error('[roleUpdate Log Hatası]:', err);
    }
  },
};
