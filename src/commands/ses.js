const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { setVolume } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ses')
    .setDescription('Botun ses seviyesini ayarlar (%1 - %100).')
    .addIntegerOption((option) =>
      option
        .setName('seviye')
        .setDescription('Ses düzeyi yüzdesi (1 ile 100 arası)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)
    ),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const volumeLevel = interaction.options.getInteger('seviye', true);
    const result = setVolume(interaction.guildId, volumeLevel);

    const warnEmoji = emojis.warningblurple || '⚠️';
    const userEmoji = emojis.humanblurple || '👤';
    const soundEmoji = emojis.soundblurple || '🔊';

    if (!result.success) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Şu anda çalan veya ses seviyesi ayarlanabilecek bir müzik yok.\``)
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

    const totalBars = 10;
    const filledBars = Math.round((result.volume / 100) * totalBars);
    const emptyBars = totalBars - filledBars;
    const progressBar = '█'.repeat(filledBars) + '░'.repeat(emptyBars);

    const description = [
      `> ${userEmoji} **Ayarlayan:** <@${interaction.user.id}>`,
      `> ${soundEmoji} **Yeni Ses Düzeyi:** \`%${result.volume}\``,
      `> ${soundEmoji} **Seviye Göstergesi:** \`[${progressBar}]\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Ses Seviyesi Güncellendi' })
      .setTitle(`${soundEmoji} Ses Düzeyi: %${result.volume}`)
      .setDescription(description)
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
