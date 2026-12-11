const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
} = require('discord.js');
const { getEconomySettings, getUserEconomy, transferMoney } = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('transfer')
    .setDescription('Cüzdanınızdan başka bir kullanıcıya para transferi yaparsınız.')
    .addUserOption((opt) =>
      opt
        .setName('kullanici')
        .setDescription('Para göndermek istediğiniz kişi')
        .setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt
        .setName('miktar')
        .setDescription('Transfer edilecek miktar')
        .setRequired(true)
        .setMinValue(1)
    ),

  async execute(interaction) {
    const targetUser = interaction.options.getUser('kullanici');
    const amount = interaction.options.getInteger('miktar');
    const guildId = interaction.guild.id;
    const senderId = interaction.user.id;

    if (targetUser.id === senderId) {
      return interaction.reply({
        content: '❌ Kendinize para transfer edemezsiniz.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (targetUser.bot) {
      return interaction.reply({
        content: '❌ Botlara para gönderemezsiniz.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const settings = await getEconomySettings(guildId);
    if (!settings.enabled) {
      return interaction.reply({
        content: '🔒 Bu sunucuda ekonomi sistemi şu anda devre dışı.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const senderEco = await getUserEconomy(guildId, senderId);
    if ((senderEco.wallet || 0) < amount) {
      return interaction.reply({
        content: `❌ **Yetersiz Bakiye!** Cüzdanınızda yalnızca **${(senderEco.wallet || 0).toLocaleString()} ${settings.currencyEmoji}** var.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const result = await transferMoney(guildId, senderId, targetUser.id, amount);
    if (!result.success) {
      return interaction.reply({
        content: `❌ Transfer başarısız: ${result.error}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const container = new ContainerBuilder().setAccentColor(0x2ecc71);

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`### 💸 Havale / EFT Gerçekleşti!`)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `<@${senderId}> kullanıcısı <@${targetUser.id}> kullanıcısına başarıyla **${amount.toLocaleString()} ${settings.currencyEmoji}** gönderdi!\n\n` +
        `💳 **Gönderen Kalan Cüzdan:** \`${result.senderWallet.toLocaleString()} ${settings.currencyEmoji}\`\n` +
        `💳 **Alıcı Yeni Cüzdan:** \`${result.receiverWallet.toLocaleString()} ${settings.currencyEmoji}\``
      )
    );

    return interaction.reply({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  },
};
