const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  EmbedBuilder,
  ChannelType,
} = require('discord.js');
const { getButtonRolePanels } = require('../db');
const { sendOrUpdateButtonRoleMessage } = require('../buttonroles');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('butonrol')
    .setDescription('Buton rol panellerini yönetin ve kanala gönderin.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((sub) =>
      sub
        .setName('gonder')
        .setDescription('Kayıtlı bir buton rol panelini kanala gönderir.')
        .addChannelOption((opt) =>
          opt
            .setName('kanal')
            .setDescription('Mesajın gönderileceği metin kanalı')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('panel_id')
            .setDescription('Gönderilecek panelin ID veya Başlığı (Boş bırakılırsa ilk panel gönderilir)')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('liste').setDescription('Sunucuda kayıtlı tüm buton rol panellerini listeler.')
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
    const panels = await getButtonRolePanels(guildId);

    if (sub === 'liste') {
      if (!panels || panels.length === 0) {
        return interaction.reply({
          content: 'ℹ️ Sunucuda henüz kayıtlı bir buton rol paneli bulunmuyor. Yönetim panelinden oluşturabilirsiniz.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('🔘 Sunucudaki Buton Rol Panelleri')
        .setDescription(
          panels
            .map(
              (p, i) =>
                `**${i + 1}. ${p.name || p.title}**\n• Mod: \`${p.mode === 'MODAL' ? 'Modallı Özel Rol' : 'Normal Toggle Rol'}\`\n• Panel ID: \`${p.id}\`\n• Kanal: ${p.channelId ? `<#${p.channelId}>` : '`Seçilmedi`'}`
            )
            .join('\n\n')
        )
        .setFooter({ text: 'Midnight Bot • Buton Rol Sistemi' })
        .setTimestamp();

      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'gonder') {
      if (!panels || panels.length === 0) {
        return interaction.reply({
          content: '❌ Sunucuda henüz kayıtlı bir buton rol paneli bulunmuyor. Lütfen önce Web Dashboard üzerinden bir panel oluşturun.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const channel = interaction.options.getChannel('kanal');
      const panelSearch = interaction.options.getString('panel_id');

      let targetPanel = panels[0];
      if (panelSearch) {
        targetPanel =
          panels.find(
            (p) =>
              p.id === panelSearch.trim() ||
              (p.name && p.name.toLowerCase().includes(panelSearch.toLowerCase())) ||
              (p.title && p.title.toLowerCase().includes(panelSearch.toLowerCase()))
          ) || panels[0];
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const result = await sendOrUpdateButtonRoleMessage(
        interaction.client,
        guildId,
        targetPanel,
        channel.id
      );

      if (!result.success) {
        return interaction.editReply({
          content: `❌ Mesaj gönderilemedi: ${result.error}`,
        });
      }

      return interaction.editReply({
        content: `✅ **${targetPanel.name || targetPanel.title}** paneli başarıyla <#${channel.id}> kanalına gönderildi! (Mesaj ID: \`${result.messageId}\`)`,
      });
    }
  },
};
