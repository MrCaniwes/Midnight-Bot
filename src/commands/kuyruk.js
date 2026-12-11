const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { getQueue } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kuyruk')
    .setDescription('Şu anda çalan ve sırada bekleyen şarkıların listesini gösterir.'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const queueData = getQueue(interaction.guildId);

    const warnEmoji = emojis.warningblurple || '⚠️';
    const listEmoji = emojis.listblurple || '📋';
    const playEmoji = emojis.done2blurple || '▶️';
    const userEmoji = emojis.humanblurple || '👤';
    const clockEmoji = emojis.clockblurple || '🕒';

    if (!queueData || !queueData.current) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'Kuyruk Boş' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Şu anda çalan veya sırada bekleyen bir şarkı bulunmuyor.\``)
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

    const { current, tracks } = queueData;
    const currentRequester = current.requestedBy || interaction.user;

    const lines = [
      `### ${playEmoji} Şimdi Çalıyor`,
      `> [**${current.title}**](${current.url || 'https://www.youtube.com'})`,
      `> ${userEmoji} **İsteyen:** <@${currentRequester.id}> • ${clockEmoji} **Süre:** \`${current.duration || 'Bilinmiyor'}\``,
      '',
      `### ${listEmoji} Sıradaki Şarkılar (\`${tracks.length}\`)`,
    ];

    if (tracks.length === 0) {
      lines.push('> `Sırada bekleyen başka şarkı yok.`');
    } else {
      const maxDisplay = 10;
      const displayTracks = tracks.slice(0, maxDisplay);

      displayTracks.forEach((t, i) => {
        const reqUser = t.requestedBy;
        const userMention = reqUser ? `<@${reqUser.id}>` : '`Bilinmiyor`';
        lines.push(`> **${i + 1}.** [${t.title}](${t.url || 'https://www.youtube.com'})`);
        lines.push(`> ↳ ${userEmoji} **İsteyen:** ${userMention} • ${clockEmoji} **Süre:** \`${t.duration || 'Bilinmiyor'}\``);
      });

      if (tracks.length > maxDisplay) {
        lines.push(`> \`... ve ${tracks.length - maxDisplay} şarkı daha var.\``);
      }
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Müzik Kuyruğu' })
      .setTitle(`${listEmoji} Mevcut Şarkı Listesi`)
      .setDescription(lines.join('\n'))
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
