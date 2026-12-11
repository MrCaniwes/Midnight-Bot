const { Events } = require('discord.js');
const { checkClanTag } = require('../clantag');

module.exports = {
  name: Events.UserUpdate,
  async execute(oldUser, newUser, client) {
    if (!newUser || newUser.bot) return;

    try {
      // Botun ortak bulunduğu tüm sunucularda kullanıcının üyeliğini bulup klan tagını kontrol et
      for (const guild of client.guilds.cache.values()) {
        const member =
          guild.members.cache.get(newUser.id) ||
          (await guild.members.fetch(newUser.id).catch(() => null));

        if (member) {
          await checkClanTag(member, client, newUser).catch(() => null);
        }
      }
    } catch (err) {
      console.warn('[userUpdate Tag Hatası]:', err.message);
    }
  },
};
