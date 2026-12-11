const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  ChannelType,
} = require('discord.js');
const { getTicketSettings } = require('../db');
const { sendOrUpdateTicketPanel, handleTicketClose } = require('../tickets');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Destek (Ticket) sistemini yönetin.')
    .addSubcommand((sub) =>
      sub
        .setName('panel-gonder')
        .setDescription('Kategorili destek panelini belirlediğiniz kanala gönderir.')
        .addChannelOption((opt) =>
          opt
            .setName('kanal')
            .setDescription('Panelin gönderileceği metin kanalı')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('kapat').setDescription('Bulunulan destek talebini kapatır ve transkript kaydeder.')
    ),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      return interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guildId;

    if (sub === 'panel-gonder') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageChannels)) {
        return interaction.reply({
          content: '❌ Bu komutu kullanmak için `Kanalları Yönet` yetkisine sahip olmalısınız.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const channel = interaction.options.getChannel('kanal');
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const result = await sendOrUpdateTicketPanel(
        interaction.client,
        guildId,
        channel.id
      );

      if (!result.success) {
        return interaction.editReply({
          content: `❌ Mesaj gönderilemedi: ${result.error}`,
        });
      }

      return interaction.editReply({
        content: `✅ Destek paneli başarıyla <#${channel.id}> kanalına gönderildi! (Mesaj ID: \`${result.messageId}\`)`,
      });
    }

    if (sub === 'kapat') {
      return handleTicketClose(interaction, interaction.client, null);
    }
  },
};
