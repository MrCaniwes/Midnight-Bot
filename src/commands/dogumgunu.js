const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const {
  setUserBirthday,
  getUserBirthday,
  deleteUserBirthday,
  listGuildBirthdays,
} = require('../db');
const { isValidCalendarDate, daysUntilBirthday } = require('../birthdays');

const MONTH_NAMES = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('dogumgunu')
    .setDescription('Doğum günü takvimini yönetin ve yaklaşan kutlamaları görün.')
    .addSubcommand((sub) =>
      sub
        .setName('ayarla')
        .setDescription('Doğum gününüzü takvime kaydedin.')
        .addIntegerOption((opt) =>
          opt.setName('gun').setDescription('Doğum günü günü (1-31)').setRequired(true).setMinValue(1).setMaxValue(31)
        )
        .addIntegerOption((opt) =>
          opt.setName('ay').setDescription('Doğum günü ayı (1-12)').setRequired(true).setMinValue(1).setMaxValue(12)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('yil')
            .setDescription('Doğum yılı (opsiyonel, örn: 2002)')
            .setRequired(false)
            .setMinValue(1920)
            .setMaxValue(new Date().getFullYear())
        )
    )
    .addSubcommand((sub) =>
      sub.setName('sil').setDescription('Kayıtlı doğum günü bilginizi silin.')
    )
    .addSubcommand((sub) =>
      sub.setName('yaklasan').setDescription('Sunucudaki en yakın doğum günlerini listeler.')
    )
    .addSubcommand((sub) =>
      sub
        .setName('bak')
        .setDescription('Kendi veya bir üyenin kayıtlı doğum gününü görüntüler.')
        .addUserOption((opt) =>
          opt.setName('kullanici').setDescription('Bakılacak üye').setRequired(false)
        )
    ),

  async execute(interaction) {
    const guildId = interaction.guild?.id;
    if (!guildId) {
      return interaction.reply({ content: 'Bu komut yalnızca sunucularda kullanılabilir.', flags: MessageFlags.Ephemeral });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === 'ayarla') {
      const day = interaction.options.getInteger('gun');
      const month = interaction.options.getInteger('ay');
      const year = interaction.options.getInteger('yil');

      if (!isValidCalendarDate(day, month, year)) {
        return interaction.reply({
          content: '❌ Geçersiz bir takvim tarihi girdiniz. Lütfen gün, ay ve yılı kontrol edin.',
          flags: MessageFlags.Ephemeral,
        });
      }

      await setUserBirthday(guildId, interaction.user.id, {
        username: interaction.user.username,
        day,
        month,
        year: year || null,
      });

      const left = daysUntilBirthday(day, month);
      const dateStr = `${day} ${MONTH_NAMES[month - 1]}${year ? ` ${year}` : ''}`;

      const embed = new EmbedBuilder()
        .setColor('#EC4899')
        .setTitle('🎂 Doğum Günün Kaydedildi!')
        .setDescription(
          `Doğum tarihin **${dateStr}** olarak takvime eklendi.\n` +
          (left === 0
            ? '🎉 **Bugün senin doğum günün! İyi ki doğdun!**'
            : `⏳ Kutlamaya **${left} gün** kaldı.`)
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'sil') {
      const removed = await deleteUserBirthday(guildId, interaction.user.id);
      return interaction.reply({
        content: removed
          ? '🗑️ Doğum günü kaydınız başarıyla silindi.'
          : 'ℹ️ Zaten kayıtlı bir doğum günü bilginiz bulunmuyor.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'bak') {
      const target = interaction.options.getUser('kullanici') || interaction.user;
      const entry = await getUserBirthday(guildId, target.id);
      if (!entry) {
        return interaction.reply({
          content: `📅 **${target.username}** henüz doğum gününü kaydetmemiş.`,
          flags: MessageFlags.Ephemeral,
        });
      }
      const left = daysUntilBirthday(entry.day, entry.month);
      const dateStr = `${entry.day} ${MONTH_NAMES[entry.month - 1]}${entry.year ? ` ${entry.year}` : ''}`;

      const embed = new EmbedBuilder()
        .setColor('#EC4899')
        .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
        .setDescription(
          `🎂 **Doğum Tarihi:** ${dateStr}\n` +
          (left === 0 ? '🎉 **Bugün doğum günü!**' : `⏳ **Kalan Süre:** ${left} gün`)
        );

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'yaklasan') {
      const all = await listGuildBirthdays(guildId);
      if (!all || all.length === 0) {
        return interaction.reply({
          content: '📅 Bu sunucuda henüz kimse doğum gününü kaydetmemiş. `/dogumgunu ayarla` ile ilk sen ol!',
          flags: MessageFlags.Ephemeral,
        });
      }

      const sorted = all
        .map((item) => ({
          ...item,
          daysLeft: daysUntilBirthday(item.day, item.month),
        }))
        .sort((a, b) => a.daysLeft - b.daysLeft)
        .slice(0, 10);

      const lines = sorted.map((it, idx) => {
        const label = it.daysLeft === 0 ? '**BUGÜN!** 🎉' : `${it.daysLeft} gün sonra`;
        return `\`#${idx + 1}\` <@${it.userId}> — **${it.day} ${MONTH_NAMES[it.month - 1]}** (${label})`;
      });

      const embed = new EmbedBuilder()
        .setColor('#EC4899')
        .setTitle(`🎂 ${interaction.guild.name} — Yaklaşan Doğum Günleri`)
        .setDescription(lines.join('\n'))
        .setFooter({ text: `Toplam ${all.length} kayıtlı üye` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }
  },
};
