const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');
const { getWarningSettings } = require('../db');
const { issueWarning } = require('../warnings');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('uyar')
    .setDescription('Bir üyeye uyarı verir ve siciline işler.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('kullanici').setDescription('Uyarılacak üye').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('sebep').setDescription('Uyarı sebebi').setRequired(true).setMaxLength(400)
    ),

  async execute(interaction, client) {
    if (!interaction.guild) {
      return interaction.reply({ content: 'Bu komut yalnızca sunucularda kullanılabilir.', flags: MessageFlags.Ephemeral });
    }
    if (!interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: '❌ Bu komutu kullanmak için **Üyeleri Denetle** yetkisine sahip olmalısınız.', flags: MessageFlags.Ephemeral });
    }

    const settings = await getWarningSettings(interaction.guild.id);
    if (!settings.enabled) {
      return interaction.reply({ content: '🔒 Uyarı sistemi bu sunucuda devre dışı bırakılmış.', flags: MessageFlags.Ephemeral });
    }

    const targetUser = interaction.options.getUser('kullanici');
    const reason = interaction.options.getString('sebep');

    if (targetUser.id === interaction.user.id) {
      return interaction.reply({ content: '❌ Kendinizi uyaramazsınız.', flags: MessageFlags.Ephemeral });
    }
    if (targetUser.bot) {
      return interaction.reply({ content: '❌ Botları uyaramazsınız.', flags: MessageFlags.Ephemeral });
    }

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({ content: '❌ Belirtilen kullanıcı sunucuda bulunamadı.', flags: MessageFlags.Ephemeral });
    }

    if (targetMember.id === interaction.guild.ownerId) {
      return interaction.reply({ content: '❌ Sunucu sahibini uyaramazsınız.', flags: MessageFlags.Ephemeral });
    }

    if (
      interaction.user.id !== interaction.guild.ownerId &&
      targetMember.roles.highest.position >= interaction.member.roles.highest.position
    ) {
      return interaction.reply({
        content: '❌ Sizinle aynı veya sizden daha yüksek role sahip bir üyeyi uyaramazsınız.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply();

    const result = await issueWarning({
      client,
      guild: interaction.guild,
      targetMember,
      moderatorUser: interaction.user,
      reason,
    });

    const embed = new EmbedBuilder()
      .setColor(result.appliedAction ? '#EF4444' : '#F59E0B')
      .setTitle('⚠️ Üye Uyarıldı')
      .addFields(
        { name: 'Kullanıcı', value: `<@${targetUser.id}>`, inline: true },
        { name: 'Yetkili', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Toplam Uyarı', value: `${result.activeCount}`, inline: true },
        { name: 'Sebep', value: reason }
      )
      .setFooter({ text: `Kayıt ID: ${result.warning.id}${result.dmSent ? ' • DM ile bildirildi' : ''}` })
      .setTimestamp();

    if (result.appliedAction) {
      embed.addFields({
        name: '⚖️ Otomatik Yaptırım Tetiklendi',
        value: result.appliedAction,
      });
    }

    return interaction.editReply({ embeds: [embed] });
  },
};
