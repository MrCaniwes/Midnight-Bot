const {
  ActionRowBuilder,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
} = require('discord.js');
const {
  createMusicButtons,
  enqueueTrack,
  searchMultipleTracks,
} = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ara')
    .setDescription('YouTube üzerinde arama yapıp 5 şarkı arasından seçim yapmanızı sağlar.')
    .addStringOption((option) =>
      option
        .setName('kelime')
        .setDescription('Aranacak şarkı adı veya anahtar kelime')
        .setMinLength(1)
        .setMaxLength(200)
        .setRequired(true)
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
    const listEmoji = emojis.listblurple || '📋';
    const playEmoji = emojis.done2blurple || '▶️';
    const searchEmoji = emojis.search || '🔍';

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

    const query = interaction.options.getString('kelime', true).trim();
    const tracks = await searchMultipleTracks(query, 5);

    if (!tracks || tracks.length === 0) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'Sonuç Bulunamadı' })
        .setDescription(`> ${warnEmoji} **Durum:** \`"${query}" araması için herhangi bir sonuç bulunamadı.\``)
        .setFooter({
          text: `İsteyen: ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();

      await interaction.editReply({ embeds: [errEmbed] });
      return;
    }

    const selectOptions = tracks.map((track, index) => ({
      label: `${index + 1}. ${track.title}`.slice(0, 100),
      description: `Kanal: ${track.uploader || 'YouTube'} • Süre: ${track.duration || 'Bilinmiyor'}`.slice(0, 100),
      value: index.toString(),
      emoji: '🎵',
    }));

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId(`search_select_${interaction.id}`)
      .setPlaceholder('▶️ Çalmak istediğiniz şarkıyı seçin...')
      .addOptions(selectOptions);

    const row = new ActionRowBuilder().addComponents(selectMenu);

    const descriptionLines = [
      `> ${searchEmoji} **Aranan Kelime:** \`${query}\``,
      `> 💡 **İpucu:** \`Aşağıdaki menüden çalmak istediğiniz parçayı seçebilirsiniz (60 saniye süreniz var).\``,
      '',
    ];

    tracks.forEach((track, i) => {
      descriptionLines.push(`> **${i + 1}.** [${track.title}](${track.url})`);
      descriptionLines.push(`> ↳ ${ytEmoji} \`${track.uploader || 'YouTube'}\` • ${clockEmoji} \`${track.duration || 'Bilinmiyor'}\``);
    });

    const searchEmbed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'YouTube Şarkı Arama' })
      .setTitle(`${searchEmoji} Arama Sonuçları`)
      .setDescription(descriptionLines.join('\n'))
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    const response = await interaction.editReply({
      embeds: [searchEmbed],
      components: [row],
    });

    try {
      const selectInteraction = await response.awaitMessageComponent({
        filter: (i) => i.user.id === interaction.user.id,
        time: 60_000,
      });

      const selectedIndex = parseInt(selectInteraction.values[0], 10);
      const chosenTrack = tracks[selectedIndex];

      let result;
      try {
        result = await enqueueTrack(voiceChannel, chosenTrack, interaction.user, interaction.channel);
      } catch (err) {
        console.error('/ara şarkı ekleme hatası:', err);
        return selectInteraction.update({
          content: 'Şarkı kuyruğa eklenirken bir hata oluştu.',
          embeds: [],
          components: [],
        });
      }

      const isQueued = result.position > 0;

      const resultDescription = [
        `> ${userEmoji} **İsteyen:** <@${interaction.user.id}>`,
        `> ${clockEmoji} **Süre:** \`${chosenTrack.duration || 'Bilinmiyor'}\``,
        `> ${ytEmoji} **Kanal:** \`${chosenTrack.uploader || 'YouTube'}\``,
        `> ${listEmoji} **Sırada:** \`${result.waiting} şarkı bekliyor\``,
      ].join('\n');

      const chosenEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: isQueued ? 'Sıraya Eklendi' : 'Şimdi Çalıyor' })
        .setTitle(`${playEmoji} ${chosenTrack.title}`)
        .setURL(chosenTrack.url || 'https://www.youtube.com')
        .setDescription(resultDescription)
        .setFooter({
          text: `İsteyen: ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();

      if (chosenTrack.thumbnail) {
        chosenEmbed.setThumbnail(chosenTrack.thumbnail);
      }

      const components = isQueued ? [] : [createMusicButtons()];

      await selectInteraction.update({
        embeds: [chosenEmbed],
        components,
      });
    } catch {
      // 60 saniye içinde seçim yapılmazsa menüyü kaldır
      await interaction.editReply({ components: [] }).catch(() => {});
    }
  },
};
