const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { pause } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('duraklat')
    .setDescription('Çalan şarkıyı duraklatır (bot ses kanalından çıkmaz).'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const userEmoji = emojis.humanblurple || '👤';
    const warnEmoji = emojis.warningblurple || '⚠️';
    const doneEmoji = emojis.done2blurple || '✅';

    if (!pause(interaction.guildId)) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Şu anda çalan veya duraklatılabilecek bir şarkı yok.\``)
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
      `> ${userEmoji} **Duraklatan:** <@${interaction.user.id}>`,
      `> ${warnEmoji} **Durum:** \`Müzik geçici olarak duraklatıldı (Bot seste bekliyor)\``,
      `> ${doneEmoji} **İpucu:** \`Kaldığı yerden devam ettirmek için /devam yazabilirsiniz.\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Müzik Duraklatıldı' })
      .setTitle(`${doneEmoji} Şarkı Duraklatıldı`)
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
