const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
} = require('discord.js');
const { getEconomySettings, getUserEconomy, claimEconomyReward } = require('../db');

const WORK_PHRASES = {
  issiz: [
    'sokakta gitar çalarak',
    'komşunun bahçesindeki yaprakları temizleyerek',
    'anket doldurarak',
    'broşür dağıtarak',
  ],
  default: [
    'mesaisini başarıyla tamamlayarak',
    'günün görevlerini eksiksiz teslim ederek',
    'müşteri taleplerini karşılayarak',
    'projesini zamanında bitirerek',
  ],
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('calis')
    .setDescription('Mesleğinizi icra ederek cüzdanınıza para kazanırsınız.'),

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

    // Cooldown Kontrolü
    const cooldownMs = (settings.workCooldownMinutes || 10) * 60 * 1000;
    const lastWorkTime = eco.lastWork ? new Date(eco.lastWork).getTime() : 0;
    const now = Date.now();

    if (now - lastWorkTime < cooldownMs) {
      const remainingSeconds = Math.floor((lastWorkTime + cooldownMs) / 1000);
      return interaction.reply({
        content: `⏳ **Çok Yorgunsun!** Mesaini yeni bitirdin. **<t:${remainingSeconds}:R>** tekrar çalışabilirsin.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    // Temel Maaş
    const minM = settings.workMin || 250;
    const maxM = settings.workMax || 750;
    const baseSalary = Math.floor(Math.random() * (maxM - minM + 1)) + minM;

    // Meslek Bonusu
    const job = settings.jobs?.find((j) => j.id === eco.jobId);
    const jobBonusPercent = job?.bonusYuzdesi || 0;
    const jobBonusAmount = Math.floor(baseSalary * (jobBonusPercent / 100));

    // Evlilik Yüzüğü Bonusu
    const ring = settings.rings?.find((r) => r.id === eco.ringId);
    const ringBonusPercent = eco.marriedTo && ring ? (ring.bonusYuzdesi || 0) : 0;
    const ringBonusAmount = Math.floor(baseSalary * (ringBonusPercent / 100));

    // Tılsım Bonusu (Varsa)
    let charmBonusAmount = 0;
    const activeCharms = (eco.inventory || []).filter(
      (item) => item.type === 'charm' && item.charmType === 'gelir' && item.expiresAt > now
    );
    if (activeCharms.length > 0) {
      charmBonusAmount = Math.floor(baseSalary * 0.25);
    }

    const totalEarned = baseSalary + jobBonusAmount + ringBonusAmount + charmBonusAmount;

    // Bakiyeyi güncelle ve lastWork kaydet
    const newWallet = await claimEconomyReward(guildId, userId, 'lastWork', eco.lastWork, totalEarned);
    if (newWallet === null) {
      return interaction.reply({
        content: '⏳ Mesai şu anda işlenemedi veya az önce tamamlandı. Lütfen tekrar deneyin.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const phrases = eco.jobId === 'issiz' ? WORK_PHRASES.issiz : WORK_PHRASES.default;
    const randomPhrase = phrases[Math.floor(Math.random() * phrases.length)];

    const container = new ContainerBuilder().setAccentColor(0x2ecc71);

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### 🔨 Mesai Tamamlandı!\n` +
        `<@${userId}> **${randomPhrase}** cüzdanına **+${totalEarned.toLocaleString()} ${settings.currencyEmoji}** kazandı!`
      )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    let breakdown = `💵 **Temel Maaş:** \`+${baseSalary.toLocaleString()} ${settings.currencyEmoji}\``;
    if (jobBonusAmount > 0) {
      breakdown += `\n💼 **${job?.emoji || ''} ${job?.isim} Bonusu (+%${jobBonusPercent}):** \`+${jobBonusAmount.toLocaleString()} ${settings.currencyEmoji}\``;
    }
    if (ringBonusAmount > 0) {
      breakdown += `\n💍 **${ring?.emoji || ''} Evlilik Bonusu (+%${ringBonusPercent}):** \`+${ringBonusAmount.toLocaleString()} ${settings.currencyEmoji}\``;
    }
    if (charmBonusAmount > 0) {
      breakdown += `\n✨ **Bereket Tılsımı (+%25):** \`+${charmBonusAmount.toLocaleString()} ${settings.currencyEmoji}\``;
    }

    breakdown += `\n\n💰 **Güncel Cüzdan:** **${newWallet.toLocaleString()} ${settings.currencyEmoji}**`;

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(breakdown));
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`*Bir sonraki çalışma: ${settings.workCooldownMinutes || 10} dakika sonra*`)
    );

    return interaction.reply({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  },
};
