const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { getNowPlaying, createMusicButtons } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

function formatTime(ms) {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function parseDurationMs(durationStr) {
  if (!durationStr || durationStr === 'Bilinmiyor') return 0;
  const parts = durationStr.split(':').map(Number);
  if (parts.length === 2) {
    return (parts[0] * 60 + parts[1]) * 1000;
  } else if (parts.length === 3) {
    return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  }
  return 0;
}

function createProgressBar(currentMs, totalMs, length = 14) {
  if (!totalMs || totalMs <= 0) {
    return `\`00:00\` 🔘${'▬'.repeat(length)} \`00:00\``;
  }
  const currentStr = formatTime(currentMs);
  const totalStr = formatTime(totalMs);
  
  const progress = Math.min(Math.max(currentMs / totalMs, 0), 1);
  const index = Math.round(progress * length);
  
  const bar = '▬'.repeat(index) + '🔘' + '▬'.repeat(length - index);
  return `\`${currentStr}\` ${bar} \`${totalStr}\``;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('now-playing')
    .setDescription('Şu anda çalan şarkının detaylarını ve ilerleme çubuğunu gösterir.'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const nowPlaying = getNowPlaying(interaction.guildId);

    if (!nowPlaying) {
      const warnEmoji = emojis.warningblurple || '⚠️';
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Şu anda çalan bir şarkı bulunmuyor.\``)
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

    const { track, channelId } = nowPlaying;

    const playEmoji = emojis.done2blurple || '▶️';
    const userEmoji = emojis.humanblurple || '👤';
    const clockEmoji = emojis.clockblurple || '🕒';
    const ytEmoji = emojis.youtubeblurple || '▶️';

    const requesterUser = track.requestedBy || interaction.user;

    const currentMs = nowPlaying.playbackDuration || 0;
    const totalMs = parseDurationMs(track.duration);
    const progressBar = createProgressBar(currentMs, totalMs, 14);

    const description = [
      `> ${userEmoji} **İsteyen:** <@${requesterUser.id}>`,
      `> ${clockEmoji} **Süre:** \`${track.duration || 'Bilinmiyor'}\``,
      `> ${ytEmoji} **Kanal:** \`${track.uploader || 'YouTube'}\``,
      `> ${progressBar}`,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Şimdi Çalıyor' })
      .setTitle(`${playEmoji} ${track.title}`)
      .setURL(track.url || 'https://www.youtube.com')
      .setDescription(description)
      .setFooter({
        text: `İsteyen: ${requesterUser.username}`,
        iconURL: requesterUser.displayAvatarURL(),
      })
      .setTimestamp();

    if (track.thumbnail) {
      embed.setThumbnail(track.thumbnail);
    }

    await interaction.reply({
      embeds: [embed],
      components: [createMusicButtons()],
    });
  },
};
