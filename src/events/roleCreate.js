const { Events } = require('discord.js');
const { sendModLog } = require('../modlog');

module.exports = {
  name: Events.GuildRoleCreate,
  async execute(role, client) {
    if (!role || !role.guild) return;

    try {
      const description = `>> **@${role.name}** rolü oluşturuldu!\n\n**🛡️ Rol:** <@&${role.id}>\n**🎨 Renk:** \`${role.hexColor}\`\n**🆔 ID:** ${role.id}`;

      await sendModLog(client, role.guild.id, 'ROLE_EVENTS', {
        title: 'Rol Oluşturuldu!',
        icon: '🛡️',
        color: role.color || 0x2ECC71, // Yeşil veya rol rengi
        description,
      });
    } catch (err) {
      console.error('[roleCreate Log Hatası]:', err);
    }
  },
};
