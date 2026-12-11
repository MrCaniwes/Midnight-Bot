const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { skip } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Çalan şarkıyı atlayıp sıradaki şarkıya geçer.'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const userEmoji = emojis.humanblurple || '👤';
    const nextEmoji = emojis.done2blurple || '⏭️';
    const warnEmoji = emojis.warningblurple || '⚠️';

    if (!skip(interaction.guildId)) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Atlanabilecek sırada bir şarkı yok.\``)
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
      `> ${userEmoji} **Atlayan:** <@${interaction.user.id}>`,
      `> ${nextEmoji} **Durum:** \`Şarkı atlandı, sıradaki parçaya geçiliyor...\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Şarkı Atlandı' })
      .setTitle(`${nextEmoji} Sıradaki Şarkıya Geçildi`)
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
