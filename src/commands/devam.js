const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { resume } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('devam')
    .setDescription('Duraklatılan şarkıyı kaldığı yerden devam ettirir.'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const userEmoji = emojis.humanblurple || '👤';
    const doneEmoji = emojis.done2blurple || '▶️';
    const warnEmoji = emojis.warningblurple || '⚠️';

    if (!resume(interaction.guildId)) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Şu anda duraklatılmış bir şarkı bulunmuyor.\``)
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
      `> ${userEmoji} **Devam Ettiren:** <@${interaction.user.id}>`,
      `> ${doneEmoji} **Durum:** \`Şarkı kaldığı yerden çalmaya devam ediyor.\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Müzik Devam Ediyor' })
      .setTitle(`${doneEmoji} Şarkı Devam Ettiriliyor`)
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
