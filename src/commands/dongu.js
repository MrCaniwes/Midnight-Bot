const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { setLoop } = require('../music');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('döngü')
    .setDescription('Müzik döngü modunu (Tek Şarkı / Tüm Kuyruk / Kapalı) ayarlar.')
    .addStringOption(option =>
      option
        .setName('mod')
        .setDescription('Uygulanacak döngü modu')
        .setRequired(true)
        .addChoices(
          { name: '🔂 Tek Şarkı (Mevcut şarkıyı tekrarla)', value: 'track' },
          { name: '🔁 Tüm Kuyruk (Tüm kuyruğu tekrarla)', value: 'queue' },
          { name: '⏹️ Kapalı (Döngüyü kapat)', value: 'off' },
        )
    ),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const mode = interaction.options.getString('mod', true);
    const result = setLoop(interaction.guildId, mode);

    const warnEmoji = emojis.warningblurple || '⚠️';
    const userEmoji = emojis.humanblurple || '👤';
    const doneEmoji = emojis.done2blurple || '✅';
    const listEmoji = emojis.listblurple || '📋';

    if (!result.success) {
      const errEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: 'İşlem Başarısız' })
        .setDescription(`> ${warnEmoji} **Durum:** \`Şu anda çalan veya döngüye alınabilecek bir şarkı yok.\``)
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

    let title = '';
    let descriptionLines = [
      `> ${userEmoji} **Ayarlayan:** <@${interaction.user.id}>`,
    ];

    if (mode === 'track') {
      title = `${doneEmoji} Tek Şarkı Döngüsü Aktif`;
      descriptionLines.push(
        `> ${doneEmoji} **Mod:** \`Tek Şarkı Tekrarı\``,
        `> ${listEmoji} **Şarkı:** [${result.track.title}](${result.track.url || 'https://www.youtube.com'})`,
        `> ${doneEmoji} **Durum:** \`Bu parça bittiğinde tekrar baştan çalacaktır.\``,
      );
    } else if (mode === 'queue') {
      title = `${doneEmoji} Tüm Kuyruk Döngüsü Aktif`;
      descriptionLines.push(
        `> ${doneEmoji} **Mod:** \`Tüm Kuyruk Tekrarı\``,
        `> ${listEmoji} **Kuyruk Boyutu:** \`${result.queueCount} parça\``,
        `> ${doneEmoji} **Durum:** \`Her şarkı bittiğinde sıranın en arkasına eklenecektir.\``,
      );
    } else {
      title = `${doneEmoji} Döngü Modu Kapatıldı`;
      descriptionLines.push(
        `> ${doneEmoji} **Mod:** \`Kapalı\``,
        `> ${doneEmoji} **Durum:** \`Kuyruk bittiğinde müzik duracaktır.\``,
      );
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Döngü Modu Güncellendi' })
      .setTitle(title)
      .setDescription(descriptionLines.join('\n'))
      .setFooter({
        text: `İsteyen: ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
