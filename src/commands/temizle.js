const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { clearQueue } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('temizle')
    .setDescription('Çalan şarkı hariç sıradaki tüm bekleyen şarkıları temizler.'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const result = clearQueue(interaction.guildId);

    const warnEmoji = emojis.warningblurple || '⚠️';
    const userEmoji = emojis.humanblurple || '👤';
    const listEmoji = emojis.listblurple || '📋';
    const doneEmoji = emojis.done2blurple || '✅';

    if (!result.success) {
      let errorMsg = `> ${warnEmoji} **Durum:** \`Şu anda çalan veya sırada bekleyen bir şarkı yok.\``;
      if (result.reason === 'EMPTY_QUEUE') {
        errorMsg = `> ${warnEmoji} **Durum:** \`Kuyrukta temizlenebilecek bekleyen şarkı yok.\``;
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
      `> ${userEmoji} **Temizleyen:** <@${interaction.user.id}>`,
      `> ${listEmoji} **Silinen Şarkı:** \`${result.count} parça\``,
      `> ${doneEmoji} **Durum:** \`Kuyruk temizlendi, o anki şarkı çalmaya devam ediyor.\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Kuyruk Temizlendi' })
      .setTitle(`${doneEmoji} Şarkı Kuyruğu Temizlendi`)
      .setDescription(description)
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
