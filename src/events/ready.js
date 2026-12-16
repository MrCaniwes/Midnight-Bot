const { Events, ActivityType } = require('discord.js');
const logger = require('../logger');
const { initInviteTracker } = require('../invites');
const { syncGuildCustomCommands } = require('../customCommands');

module.exports = {
  name: Events.ClientReady,
  once: true,

  async execute(client) {
    // 1. Sunuculardaki özel slash komutlarını senkronize et (yoksa eskileri temizle)
    let syncedGuildCount = 0;
    let totalCustomCommands = 0;
    for (const [guildId, guild] of client.guilds.cache) {
      try {
        const res = await syncGuildCustomCommands(client, guildId, { silent: true });
        syncedGuildCount += 1;
        totalCustomCommands += res?.synced || 0;
      } catch (err) {
        logger.warn('SLASH', `${guild.name} özel komutları senkronize edilemedi: ${err.message}`);
      }
    }
    logger.info('CUSTOM_CMD', `${syncedGuildCount} sunucuda toplam ${totalCustomCommands} özel slash komutu senkronize edildi.`);

    // 2. Sadece src/commands klasöründeki güncel komutları global kaydet
    const commands = client.commands.map((command) => command.data.toJSON());
    await client.application.commands.set(commands);

    // 3. Davet takip sistemini başlat ve önbelleğe al
    await initInviteTracker(client);

    // 4. Discord Durum (Presence) Rotasyonu
    const appHost = (() => {
      try {
        return new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://midnight.mrcaniwes.store').host;
      } catch {
        return 'midnight.mrcaniwes.store';
      }
    })();

    const updatePresence = () => {
      if (!client.user) return;
      const guildCount = client.guilds.cache.size;
      const memberCount = client.guilds.cache.reduce((acc, g) => acc + (g.memberCount || 0), 0);
      const statuses = [
        { name: `${appHost} • Web Paneli`, type: ActivityType.Watching },
        { name: `${guildCount} sunucu • ${memberCount.toLocaleString('tr-TR')} üye`, type: ActivityType.Watching },
        { name: 'AI Sunucu Mimarı & Marketplace', type: ActivityType.Playing },
        { name: 'Özel Slash Komutlar & BDFD Script', type: ActivityType.Playing },
        { name: '/oynat • Canlı Web Player', type: ActivityType.Listening },
      ];
      const pick = statuses[Math.floor(Date.now() / 30000) % statuses.length];
      try {
        client.user.setPresence({
          status: 'online',
          activities: [{ name: pick.name, type: pick.type }],
        });
      } catch {}
    };

    updatePresence();
    const presenceTimer = setInterval(updatePresence, 30000);
    if (typeof presenceTimer.unref === 'function') presenceTimer.unref();

    const apiPort = process.env.PORT || 4000;

    // 5. Üst Düzey Sistem Rapor Kartı
    logger.readyCard(client, commands.length, apiPort);
  },
};
