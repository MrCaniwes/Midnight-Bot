const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
} = require('discord.js');
const { getEconomySettings, getUserEconomy, updateUserEconomy } = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bosan')
    .setDescription('Mevcut eşinizden boşanmanızı sağlar.'),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    const settings = await getEconomySettings(guildId);
    if (!settings.enabled) {
      return interaction.reply({
        content: '🔒 Bu sunucuda ekonomi sistemi şu anda devre dışı.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const eco = await getUserEconomy(guildId, userId);
    if (!eco.marriedTo) {
      return interaction.reply({
        content: '❌ Zaten evli değilsiniz!',
        flags: MessageFlags.Ephemeral,
      });
    }

    const exSpouseId = eco.marriedTo;

    await updateUserEconomy(guildId, userId, {
      marriedTo: null,
      ringId: null,
      marriageDate: null,
    });

    await updateUserEconomy(guildId, exSpouseId, {
      marriedTo: null,
      ringId: null,
      marriageDate: null,
    });

    const container = new ContainerBuilder().setAccentColor(0x7f8c8d);

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`### 💔 Boşanma Gerçekleşti`)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `<@${userId}> ve <@${exSpouseId}> yollarını ayırdı.\nYüzük bonusları ve ortaklık sıfırlandı.`
      )
    );

    return interaction.reply({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  },
};
