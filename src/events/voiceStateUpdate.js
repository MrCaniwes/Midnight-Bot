const { Events } = require('discord.js');
const { handleVoiceState } = require('../music');
const { sendModLog } = require('../modlog');
const { handleTempVoiceUpdate } = require('../tempvoice');

module.exports = {
  name: Events.VoiceStateUpdate,

  async execute(oldState, newState, client) {
    // 1. Geçici Ses Odası (Temp Voice / JTC) Kontrolü
    try {
      await handleTempVoiceUpdate(oldState, newState, client);
    } catch (tvErr) {
      console.error('[TempVoice] Güncelleme hatası:', tvErr);
    }

    // 2. Müzik Botu Ses Takibi
    try {
      handleVoiceState(oldState, newState);
    } catch (err) {
      console.error('voiceStateUpdate olay hatası:', err);
    }

    try {
      const member = newState.member || oldState.member;
      if (!member) return;
      const guild = newState.guild || oldState.guild;
      if (!guild) return;
      const isBot = Boolean(member.user?.bot);

      // 1. Sese Katılma
      if (!oldState.channelId && newState.channelId) {
        const description = `>> **${member.user.username}** ses kanalına katıldı!\n\n**👤 Kullanıcı:** <@${member.id}>\n**🔊 Kanal:** <#${newState.channelId}>`;
        await sendModLog(client, guild.id, 'VOICE_EVENTS', {
          title: 'Sese Katıldı!',
          icon: '🔊',
          color: 0x2ECC71, // Yeşil
          description,
          isBot,
          thumbnail: member.user.displayAvatarURL ? member.user.displayAvatarURL() : null,
        });
      }

      // 2. Sesten Ayrılma
      else if (oldState.channelId && !newState.channelId) {
        const description = `>> **${member.user.username}** ses kanalından ayrıldı!\n\n**👤 Kullanıcı:** <@${member.id}>\n**🔇 Kanal:** <#${oldState.channelId}>`;
        await sendModLog(client, guild.id, 'VOICE_EVENTS', {
          title: 'Sesten Ayrıldı!',
          icon: '🔇',
          color: 0xE74C3C, // Kırmızı
          description,
          isBot,
          thumbnail: member.user.displayAvatarURL ? member.user.displayAvatarURL() : null,
        });
      }

      // 3. Kanal Değiştirme
      else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
        const description = `>> **${member.user.username}** ses kanalını değiştirdi!\n\n**👤 Kullanıcı:** <@${member.id}>\n**⬅️ Ayrıldığı Kanal:** <#${oldState.channelId}>\n**➡️ Geçtiği Kanal:** <#${newState.channelId}>`;
        await sendModLog(client, guild.id, 'VOICE_EVENTS', {
          title: 'Ses Kanalı Değiştirildi!',
          icon: '🔀',
          color: 0x3498DB, // Mavi
          description,
          isBot,
          thumbnail: member.user.displayAvatarURL ? member.user.displayAvatarURL() : null,
        });
      }
    } catch (err) {
      console.error('[voiceStateUpdate Log Hatası]:', err);
    }
  },
};
