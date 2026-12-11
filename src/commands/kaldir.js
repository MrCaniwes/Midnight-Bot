const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { removeTrack } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kaldır')
    .setDescription('Kuyruktaki belirli bir şarkıyı sırasından kaldırır.')
    .addIntegerOption(option =>
      option
        .setName('sıra')
        .setDescription('Kaldırılacak şarkının kuyruktaki sıra numarası (Örn: 1)')
        .setRequired(true)
        .setMinValue(1)
    ),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const index = interaction.options.getInteger('sıra', true);
    const result = removeTrack(interaction.guildId, index);

    const warnEmoji = emojis.warningblurple || '⚠️';
    const doneEmoji = emojis.done2blurple || '🗑️';
    const userEmoji = emojis.humanblurple || '👤';
    const listEmoji = emojis.listblurple || '📋';

    if (!result.success) {
      let errorMsg = `> ${warnEmoji} **Durum:** \`Kuyrukta bekleyen şarkı bulunmuyor.\``;
      if (result.reason === 'EMPTY_QUEUE') {
        errorMsg = `> ${warnEmoji} **Durum:** \`Kuyrukta bekleyen şarkı yok. (Çalanı geçmek için /skip kullanabilirsiniz)\``;
      } else if (result.reason === 'INVALID_INDEX') {
        errorMsg = `> ${warnEmoji} **Durum:** \`Geçersiz sıra numarası! Lütfen 1 ile ${result.count} arasında bir sayı girin.\``;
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

    const removed = result.track;
    const description = [
      `> ${userEmoji} **Kaldıran:** <@${interaction.user.id}>`,
      `> ${doneEmoji} **Kaldırılan Şarkı:** [${removed.title}](${removed.url || 'https://www.youtube.com'})`,
      `> ${listEmoji} **Kuyruk Sırası:** \`#${index}\``,
      `> ${listEmoji} **Kalan Şarkı:** \`${result.remaining} şarkı sırada bekliyor\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Şarkı Kaldırıldı' })
      .setTitle(`${doneEmoji} Şarkı Kuyruktan Çıkarıldı`)
      .setDescription(description)
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
