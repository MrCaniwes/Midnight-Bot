const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { shuffleQueue } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('karistir')
    .setDescription('Sıradaki bekleyen şarkıları rastgele karıştırır.'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const result = shuffleQueue(interaction.guildId);

    const warnEmoji = emojis.warningblurple || '⚠️';
    const userEmoji = emojis.humanblurple || '👤';
    const listEmoji = emojis.listblurple || '📋';
    const doneEmoji = emojis.done2blurple || '✅';

    if (!result.success) {
      let errorMsg = `> ${warnEmoji} **Durum:** \`Şu anda çalan veya sırada bekleyen bir şarkı yok.\``;
      if (result.reason === 'NOT_ENOUGH_TRACKS') {
        errorMsg = `> ${warnEmoji} **Durum:** \`Karıştırmak için sırada en az 2 şarkı bulunmalıdır.\` (\`${result.count}\` şarkı var)`;
      }

      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(errorMsg)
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
      `> ${userEmoji} **Karıştıran:** <@${interaction.user.id}>`,
      `> ${listEmoji} **Karıştırılan Şarkı:** \`${result.count} parça\``,
      `> ${doneEmoji} **Durum:** \`Şarkı sırası rastgele yeniden dizildi.\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Kuyruk Karıştırıldı' })
      .setTitle(`${doneEmoji} Şarkı Sırası Karıştırıldı`)
      .setDescription(description)
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
