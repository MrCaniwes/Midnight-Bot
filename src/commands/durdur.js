const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { destroyQueue } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('durdur')
    .setDescription('Müziği durdurur, sırayı temizler ve ses kanalından çıkar.'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const userEmoji = emojis.humanblurple || '👤';
    const leaveEmoji = emojis.leaveblurple || '🚪';
    const listEmoji = emojis.listblurple || '🎵';
    const warnEmoji = emojis.warningblurple || '⚠️';

    if (!destroyQueue(interaction.guildId)) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Şu anda çalan veya sırada bekleyen bir müzik yok.\``)
        .setFooter({
          text: `İsteyen: ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();

      await interaction.reply({
        embeds: [errEmbed],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const description = [
      `> ${userEmoji} **Durduran:** <@${interaction.user.id}>`,
      `> ${leaveEmoji} **Durum:** \`Ses kanalından ayrılındı\``,
      `> ${listEmoji} **Kuyruk:** \`Tüm şarkı sırası temizlendi\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Müzik Durduruldu' })
      .setTitle(`${leaveEmoji} Müzik Çalma Sonlandırıldı`)
      .setDescription(description)
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    await interaction.reply({
      embeds: [embed],
    });
  },
};
