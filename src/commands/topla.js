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
    .setName('topla')
    .setDescription('Sahip olduğunuz işletme ve yatırımlardan biriken saatlik pasif hasılatı toplar.'),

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
    const userInvestments = (eco.inventory || []).filter((item) => item.type === 'investment');

    if (userInvestments.length === 0) {
      const container = new ContainerBuilder().setAccentColor(0xe67e22);
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### 🏢 Yatırımınız Bulunmuyor!\n` +
          `Şu an size pasif gelir getirecek hiçbir iş yeriniz veya mülkünüz yok.\n\n` +
          `*Pasif nakit kazanmak için \`/magaza\` menüsünden bir işletme satın alabilirsiniz!*`
        )
      );
      return interaction.reply({
        components: [container],
        flags: MessageFlags?.IsComponentsV2 || (1 << 15),
        ephemeral: true,
      });
    }

    const now = Date.now();

    let startTime = eco.lastPassiveCollect ? new Date(eco.lastPassiveCollect).getTime() : 0;
    if (!startTime) {
      const oldestInvestment = userInvestments
        .map((i) => (i.boughtAt ? new Date(i.boughtAt).getTime() : 0))
        .filter((t) => t > 0)
        .sort((a, b) => a - b)[0];
      startTime = oldestInvestment || (now - 60000);
    }

    let elapsedMs = Math.max(0, now - startTime);
    const MAX_VAULT_MS = 24 * 60 * 60 * 1000;
    let isVaultFull = false;

    if (elapsedMs >= MAX_VAULT_MS) {
      elapsedMs = MAX_VAULT_MS;
      isVaultFull = true;
    }

    const hoursElapsed = elapsedMs / (1000 * 60 * 60);

    let passiveIncome = 0;
    const businessLogs = [];
    const incidentLogs = [];

    for (const inv of userInvestments) {
      const invDef = (settings.investments || []).find((i) => i.id === inv.id);
      if (!invDef || !invDef.saatlikGelir) continue;

      const hourlyBase = invDef.saatlikGelir;
      const potentialRevenue = hourlyBase * hoursElapsed;

      const riskRate = (invDef.riskYuzdesi || 0) / 100;
      if (riskRate > 0 && Math.random() < riskRate) {
        incidentLogs.push(
          `⚠️ **${invDef.emoji || '📈'} ${invDef.isim}:** ${invDef.riskMesaji || 'Beklenmedik masraf nedeniyle bu seferlik hasılat toplanamadı.'}`
        );
      } else {
        passiveIncome += potentialRevenue;
        businessLogs.push(`${invDef.emoji || '📈'} **${invDef.isim}** (+${hourlyBase.toLocaleString()} /saat)`);
      }
    }

    let charmBonus = false;
    const activeCharms = (eco.inventory || []).filter(
      (item) => item.type === 'charm' && item.charmType === 'gelir' && item.expiresAt > now
    );
    if (activeCharms.length > 0 && passiveIncome > 0) {
      passiveIncome = Math.floor(passiveIncome * 1.25);
      charmBonus = true;
    } else {
      passiveIncome = Math.floor(passiveIncome);
    }

    if (passiveIncome < 1 && incidentLogs.length === 0) {
      return interaction.reply({
        content: `⏳ **Kasa Henüz Boş!** İşletmeleriniz çalışıyor ancak henüz toplanacak miktarda hasılat (en az 1 ${settings.currencyEmoji}) birikmedi.\nSon toplama: <t:${Math.floor(startTime / 1000)}:R>, lütfen biraz daha bekleyin!`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const newWallet = await claimEconomyReward(
      guildId,
      userId,
      'lastPassiveCollect',
      eco.lastPassiveCollect,
      passiveIncome
    );
    if (newWallet === null) {
      return interaction.reply({
        content: '⏳ Hasılat şu anda toplanamadı veya az önce toplandı. Lütfen tekrar deneyin.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const container = new ContainerBuilder().setAccentColor(passiveIncome > 0 ? 0x2ecc71 : 0xe74c3c);

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### 🏢 İşletme Hasılatı Toplandı! • ${interaction.user.username}\n` +
        `Mülklerinizi gezdiniz ve kasalardaki nakdi topladınız!\n\n` +
        `⏱️ **Geçen Süre:** \`${hoursElapsed.toFixed(1)} Saat\`\n` +
        `💰 **Toplanan Pasif Kazanç:** **+${passiveIncome.toLocaleString()} ${settings.currencyEmoji}**` +
        (charmBonus ? ` *(✨ Bereket Tılsımı +%25 Dahil)*` : '')
      )
    );

    if (businessLogs.length > 0) {
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**💼 Gelir Getiren İşletmeleriniz:**\n` +
          businessLogs.slice(0, 6).join('\n') +
          (businessLogs.length > 6 ? `\n*...ve ${businessLogs.length - 6} işletme daha*` : '')
        )
      );
    }

    if (incidentLogs.length > 0) {
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`**🚨 Masraf & Arıza Raporu:**\n` + incidentLogs.join('\n'))
      );
    }

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `💳 **Güncel Cüzdan Bakiyesi:** **${newWallet.toLocaleString()} ${settings.currencyEmoji}**\n` +
        (isVaultFull ? `\n⚠️ *Kasalar 24 saatlik maksimum kapasiteye ulaşmıştı.*` : `\n*İşletmeleriniz siz çevrimdışıyken de her saat nakit üretmeye devam eder.*`)
      )
    );

    return interaction.reply({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  },
};
