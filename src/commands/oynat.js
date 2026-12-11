const {
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require('discord.js');
const { enqueue, createMusicButtons } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('oynat')
    .setDescription('Bir YouTube şarkısını çalar veya sıraya ekler.')
    .addStringOption((option) =>
      option
        .setName('url')
        .setDescription('Şarkı adı veya YouTube video bağlantısı')
        .setMinLength(1)
        .setMaxLength(200)
        .setRequired(true),
    ),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const warnEmoji = emojis.warningblurple || '⚠️';
    const userEmoji = emojis.humanblurple || '👤';
    const clockEmoji = emojis.clockblurple || '🕒';
    const ytEmoji = emojis.youtubeblurple || '▶️';
    const listEmoji = emojis.listblurple || '🎵';
    const playEmoji = emojis.done2blurple || '▶️';

    const voiceChannel = interaction.member.voice.channel;

    if (!voiceChannel) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Önce bir ses kanalına katılmalısın.\``)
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

    const botMember = interaction.guild.members.me;
    const permissions = voiceChannel.permissionsFor(botMember);

    if (
      !permissions?.has(PermissionFlagsBits.Connect) ||
      !permissions.has(PermissionFlagsBits.Speak)
    ) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'Yetki Yetersiz' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Bu ses kanalına bağlanma ve konuşma iznim yok.\``)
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

    await interaction.deferReply();

    const query = interaction.options.getString('url', true).trim();

    let result;

    try {
      result = await enqueue(voiceChannel, query, interaction.user, interaction.channel);
    } catch (error) {
      console.error('/oynat komut hatası:', error);

      const message =
        error?.code === 'HPE_HEADER_OVERFLOW'
          ? 'YouTube sunucusundan geçersiz büyüklükte bir HTTP başlığı alındı. Lütfen biraz sonra tekrar dene veya doğrudan YouTube video bağlantısı kullan.'
          : 'Şarkı açılırken beklenmeyen bir hata oluştu. Lütfen tekrar dene.';

      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'Hata Oluştu' })
        .setDescription(`> ${warnEmoji} **Durum:** \`${message}\``)
        .setFooter({
          text: `İsteyen: ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();

      await interaction.editReply({ embeds: [errEmbed] });
      return;
    }

    if (!result) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'Şarkı Bulunamadı' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Belirtilen şarkı veya bağlantı bulunamadı.\``)
        .setFooter({
          text: `İsteyen: ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();

      await interaction.editReply({ embeds: [errEmbed] });
      return;
    }

    const { track, position, waiting } = result;
    const isQueued = position > 0;

    const description = [
      `> ${userEmoji} **İsteyen:** <@${interaction.user.id}>`,
      `> ${clockEmoji} **Süre:** \`${track.duration || 'Bilinmiyor'}\``,
      `> ${ytEmoji} **Kanal:** \`${track.uploader || 'YouTube'}\``,
      `> ${listEmoji} **Sırada:** \`${waiting} şarkı bekliyor\``,
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: isQueued ? 'Sıraya Eklendi' : 'Şimdi Çalıyor' })
      .setTitle(`${playEmoji} ${track.title}`)
      .setURL(track.url || 'https://www.youtube.com')
      .setDescription(description)
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    if (track.thumbnail) {
      embed.setThumbnail(track.thumbnail);
    }

    const components = isQueued ? [] : [createMusicButtons()];

    await interaction.editReply({
      embeds: [embed],
      components,
    });
  },
};
