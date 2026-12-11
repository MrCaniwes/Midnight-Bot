const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');
const {
  getUserWarnings,
  deleteUserWarning,
  clearUserWarnings,
} = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sicil')
    .setDescription('Üye uyarı sicilini görüntüleyin veya yönetin.')
    .addSubcommand((sub) =>
      sub
        .setName('bak')
        .setDescription('Bir üyenin aktif uyarılarını listeler.')
        .addUserOption((opt) =>
          opt.setName('kullanici').setDescription('Sicili görüntülenecek üye').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('sil')
        .setDescription('Belirtilen uyarı kaydını siler (Yetkili).')
        .addStringOption((opt) =>
          opt.setName('id').setDescription('Silinecek uyarı ID (örn: warn_...)').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('temizle')
        .setDescription('Bir üyenin tüm uyarılarını sıfırlar (Yetkili).')
        .addUserOption((opt) =>
          opt.setName('kullanici').setDescription('Sicili temizlenecek üye').setRequired(true)
        )
    ),

  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({ content: 'Bu komut yalnızca sunucularda kullanılabilir.', flags: MessageFlags.Ephemeral });
    }

    const sub = interaction.options.getSubcommand();
    const isMod = interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers);

    if (sub === 'bak') {
      const target = interaction.options.getUser('kullanici') || interaction.user;
      if (target.id !== interaction.user.id && !isMod) {
        return interaction.reply({
          content: '❌ Başka üyelerin sicilini görmek için **Üyeleri Denetle** yetkisi gerekir.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const list = await getUserWarnings(interaction.guild.id, target.id);
      if (!list || list.length === 0) {
        return interaction.reply({
          content: `✅ **${target.username}** kullanıcısının aktif bir uyarısı bulunmuyor.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const lines = list.slice(0, 10).map((w, idx) => {
        const ts = w.createdAt ? `<t:${Math.floor(new Date(w.createdAt).getTime() / 1000)}:R>` : '';
        return `**#${idx + 1}** \`${w.id}\` ${ts}\n└ **Sebep:** ${w.reason} • *Yetkili: <@${w.moderatorId}>*`;
      });

      const embed = new EmbedBuilder()
        .setColor('#F59E0B')
        .setAuthor({ name: `${target.username} — Uyarı Sicili`, iconURL: target.displayAvatarURL() })
        .setDescription(lines.join('\n\n'))
        .setFooter({ text: `Toplam ${list.length} aktif uyarı` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed], flags: isMod ? undefined : MessageFlags.Ephemeral });
    }

    if (!isMod) {
      return interaction.reply({
        content: '❌ Bu işlem için **Üyeleri Denetle** yetkisine sahip olmalısınız.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'sil') {
      const id = interaction.options.getString('id').trim();
      const deleted = await deleteUserWarning(interaction.guild.id, id);
      return interaction.reply({
        content: deleted
          ? `🗑️ \`${id}\` numaralı uyarı kaydı silindi.`
          : `❌ \`${id}\` numaralı uyarı bulunamadı.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'temizle') {
      const target = interaction.options.getUser('kullanici');
      const count = await clearUserWarnings(interaction.guild.id, target.id);
      return interaction.reply({
        content: `🧹 <@${target.id}> kullanıcısının sicili temizlendi (${count} uyarı silindi).`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
