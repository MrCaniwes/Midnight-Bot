const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
} = require('discord.js');
const { getEconomySettings, getUserEconomy, claimEconomyReward } = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('gunluk')
    .setDescription('24 saatte bir sunucu günlük giriş maaşınızı / ödülünüzü alırsınız.'),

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
    const now = Date.now();

    const cooldownHours = settings.dailyCooldownHours || 24;
    const cooldownMs = cooldownHours * 60 * 60 * 1000;
    const lastDailyTime = eco.lastDaily ? new Date(eco.lastDaily).getTime() : 0;

    if (now - lastDailyTime < cooldownMs) {
      const remainingSec = Math.floor((lastDailyTime + cooldownMs) / 1000);
      return interaction.reply({
        content: `⏳ **Bugünkü Günlük Ödülünüzü Zaten Aldınız!**\nBir sonraki ödül: **<t:${remainingSec}:R>** (<t:${remainingSec}:t>) hazır olacak.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const reward = settings.dailySalary || settings.dailyAmount || 1000;

    const newWallet = await claimEconomyReward(guildId, userId, 'lastDaily', eco.lastDaily, reward);
    if (newWallet === null) {
      return interaction.reply({
        content: '⏳ Günlük ödül şu anda verilemedi veya az önce alındı. Lütfen tekrar deneyin.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const container = new ContainerBuilder().setAccentColor(0xf1c40f);

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### 🎁 Günlük Giriş Maaşı • ${interaction.user.username}\n` +
        `Sunucuya sadakatiniz için cüzdanınıza **+${reward.toLocaleString()} ${settings.currencyEmoji}** eklendi!`
      )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `💳 **Güncel Cüzdan Bakiyesi:** **${newWallet.toLocaleString()} ${settings.currencyEmoji}**\n\n` +
        `*Bir sonraki günlük ödülünüz ${cooldownHours} saat sonra aktif olacaktır.*`
      )
    );

    return interaction.reply({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  },
};
