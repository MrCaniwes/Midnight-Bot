const { SlashCommandBuilder } = require('discord.js');
const { getEconomySettings, getUserEconomy } = require('../db');
const { buildShopContainer } = require('../economy');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('magaza')
    .setDescription('Mağazayı görüntüler ve doğrudan ürün satın almanızı sağlar.'),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    const settings = await getEconomySettings(guildId);
    if (!settings.enabled) {
      return interaction.reply({
        content: '🔒 Bu sunucuda ekonomi sistemi şu anda devre dışı.',
        ephemeral: true,
      });
    }

    const eco = await getUserEconomy(guildId, userId);
    const shopPayload = buildShopContainer(settings, eco, 'meslekler', 0, userId);

    return interaction.reply({
      ...shopPayload,
    });
  },
};
