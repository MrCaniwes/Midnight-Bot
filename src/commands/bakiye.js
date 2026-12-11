const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
} = require('discord.js');
const { getEconomySettings, getUserEconomy } = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bakiye')
    .setDescription('Cüzdan, banka ve varlık bilgilerinizi görüntüler.')
    .addUserOption((option) =>
      option
        .setName('kullanici')
        .setDescription('Bakiyesini görüntülemek istediğiniz kullanıcı (İsteğe bağlı)')
        .setRequired(false)
    ),

  async execute(interaction) {
    const targetUser = interaction.options.getUser('kullanici') || interaction.user;
    const guildId = interaction.guild.id;

    const settings = await getEconomySettings(guildId);
    if (!settings.enabled) {
      return interaction.reply({
        content: '🔒 Bu sunucuda ekonomi sistemi şu anda devre dışı.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const eco = await getUserEconomy(guildId, targetUser.id);
    const job = settings.jobs?.find((j) => j.id === eco.jobId) || { isim: 'İşsiz', emoji: '💤', bonusYuzdesi: 0 };
    const ring = settings.rings?.find((r) => r.id === eco.ringId);

    const total = (eco.wallet || 0) + (eco.bank || 0);

    let marriageInfo = '*Bekar*';
    if (eco.marriedTo) {
      const ringEmoji = ring ? ring.emoji : '💍';
      const ringName = ring ? ring.isim : 'Evlilik Yüzüğü';
      marriageInfo = `<@${eco.marriedTo}> ile evli (${ringEmoji} ${ringName} • +%${ring?.bonusYuzdesi || 0} Bonus)`;
    }

    const container = new ContainerBuilder().setAccentColor(0xf1c40f);

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### 💳 Varlık Raporu: ${targetUser.username}\n` +
        `**Nakit Cüzdan:** ${(eco.wallet || 0).toLocaleString()} ${settings.currencyEmoji}\n` +
        `**Banka Hesabı:** ${(eco.bank || 0).toLocaleString()} ${settings.currencyEmoji}\n` +
        `**💎 Toplam Net Varlık:** **${total.toLocaleString()} ${settings.currencyEmoji}**`
      )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    const details = [
      `### 💼 Kariyer ve İlişki Durumu`,
      `> 💼 **Meslek:** ${job.emoji || '💼'} **${job.isim}** (+%${job.bonusYuzdesi} Maaş Bonusu)`,
      `> 💍 **Evlilik:** ${marriageInfo}`,
      `> 🎒 **Envanter:** ${eco.inventory?.length || 0} adet mülk / tılsım / eşya`,
    ].join('\n');

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(details));
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `*Para kazanmak için \`/calis\` ve \`/topla\`, harcamak için \`/magaza\` komutunu kullanabilirsiniz.*`
      )
    );

    return interaction.reply({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  },
};
