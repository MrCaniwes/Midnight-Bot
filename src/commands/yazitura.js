const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
} = require('discord.js');
const { getEconomySettings, getUserEconomy, addWallet, spendWallet } = require('../db');
const {
  getGameConfig,
  validateBet,
  checkGameCooldown,
  markGameCooldown,
} = require('../gamblingHelper');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('yazitura')
    .setDescription('Yazı tura atarak paranızı katlamayı deneyin.')
    .addIntegerOption((opt) =>
      opt
        .setName('bahis')
        .setDescription('Ortaya koymak istediğiniz miktar')
        .setRequired(true)
        .setMinValue(1)
    )
    .addStringOption((opt) =>
      opt
        .setName('secim')
        .setDescription('Tahmininiz: Yazı mı Tura mı?')
        .setRequired(true)
        .addChoices(
          { name: '🪙 Yazı', value: 'yazi' },
          { name: '🦅 Tura', value: 'tura' }
        )
    ),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const bahis = interaction.options.getInteger('bahis');
    const secim = interaction.options.getString('secim');

    const settings = await getEconomySettings(guildId);
    const gameConfig = getGameConfig(settings, 'yazitura');

    const validation = validateBet(settings, gameConfig, bahis);
    if (!validation.ok) {
      return interaction.reply({
        content: validation.error,
        flags: MessageFlags.Ephemeral,
      });
    }

    const eco = await getUserEconomy(guildId, userId);
    if ((eco.wallet || 0) < bahis) {
      return interaction.reply({
        content: `❌ **Yetersiz Bakiye!** Cüzdanınızda sadece **${(eco.wallet || 0).toLocaleString()} ${settings.currencyEmoji}** var.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const cdCheck = checkGameCooldown(
      guildId,
      userId,
      'yazitura',
      gameConfig?.cooldownSeconds
    );
    if (!cdCheck.ok) {
      return interaction.reply({
        content: `⏳ Bu oyunu tekrar oynamak için **${cdCheck.remainingSeconds} saniye** beklemelisiniz.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    markGameCooldown(guildId, userId, 'yazitura');

    const walletAfterBet = await spendWallet(guildId, userId, bahis);
    if (walletAfterBet === null) {
      return interaction.reply({
        content: '❌ Bahis tahsil edilemedi: bakiyeniz yetersiz veya işlem başarısız oldu.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const winChance = Math.min(95, Math.max(1, Number(gameConfig?.winChance) || 50));
    const multiplier = Math.max(1.1, Number(gameConfig?.multiplier) || 2);

    const kazandi = Math.random() * 100 < winChance;
    const sonuc = kazandi ? secim : secim === 'yazi' ? 'tura' : 'yazi';

    const sonucEmoji = sonuc === 'yazi' ? '🪙 Yazı' : '🦅 Tura';
    const secimEmoji = secim === 'yazi' ? '🪙 Yazı' : '🦅 Tura';

    const totalReturn = Math.floor(bahis * multiplier);
    const netProfit = Math.max(1, totalReturn - bahis);
    const netChange = kazandi ? netProfit : -bahis;

    const newWallet = kazandi
      ? await addWallet(guildId, userId, bahis + netProfit)
      : walletAfterBet;

    const container = new ContainerBuilder().setAccentColor(
      kazandi ? 0x2ecc71 : 0xe74c3c
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        kazandi
          ? `### ${gameConfig?.emoji || '🪙'} ${gameConfig?.isim || 'Yazı Tura'}: Tebrikler, Kazandınız! • ${interaction.user.username}`
          : `### 🦅 ${gameConfig?.isim || 'Yazı Tura'}: Maalesef Kaybettiniz... • ${interaction.user.username}`
      )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `Madeni para havaya atıldı ve sonuç: **${sonucEmoji}** geldi!\n` +
          `Sizin Tahmininiz: **${secimEmoji}** • Çarpan: \`×${multiplier}\`\n\n` +
          (kazandi
            ? `🎉 **Tebrikler!** Net kazanç: **+${netProfit.toLocaleString()} ${settings.currencyEmoji}**`
            : `💀 **Kaybettiniz!** Masada kalan: **-${bahis.toLocaleString()} ${settings.currencyEmoji}**`) +
          `\n\n💳 **Yeni Cüzdan Bakiyesi:** \`${newWallet.toLocaleString()} ${settings.currencyEmoji}\``
      )
    );

    return interaction.reply({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || 1 << 15,
    });
  },
};
