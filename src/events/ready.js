const { Events } = require('discord.js');
const logger = require('../logger');
const { initInviteTracker } = require('../invites');

module.exports = {
  name: Events.ClientReady,
  once: true,

  async execute(client) {
    // 1. Sunuculardaki eski/kullanılmayan guild slash komutlarını temizle
    for (const [guildId, guild] of client.guilds.cache) {
      try {
        const guildCmds = await guild.commands.fetch();
        if (guildCmds.size > 0) {
          await guild.commands.set([]);
          logger.info('SLASH', `${guild.name} sunucusundaki ${guildCmds.size} adet eski yerel komut temizlendi.`);
        }
      } catch (err) {
        logger.warn('SLASH', `${guild.name} yerel komutları temizlenemedi: ${err.message}`);
      }
    }

    // 2. Sadece src/commands klasöründeki güncel komutları global kaydet
    const commands = client.commands.map((command) => command.data.toJSON());
    await client.application.commands.set(commands);

    // 3. Davet takip sistemini başlat ve önbelleğe al
    await initInviteTracker(client);

    const apiPort = process.env.PORT || 4000;

    // 4. Üst Düzey Sistem Rapor Kartı
    logger.readyCard(client, commands.length, apiPort);
  },
};
