const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const { getEconomySettings, getUserEconomy } = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('evlen')
    .setDescription('Envanterinizdeki bir yüzük ile başka bir kullanıcıya evlilik teklif edersiniz.')
    .addUserOption((option) =>
      option
        .setName('kullanici')
        .setDescription('Evlilik teklif etmek istediğiniz kişi')
        .setRequired(true)
    ),

  async execute(interaction) {
    const targetUser = interaction.options.getUser('kullanici');
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    if (targetUser.id === userId) {
      return interaction.reply({
        content: '❌ Kendinizle evlenemezsiniz.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (targetUser.bot) {
      return interaction.reply({
        content: '❌ Botlarla evlenemezsiniz.',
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

    const senderEco = await getUserEconomy(guildId, userId);
    if (senderEco.marriedTo) {
      return interaction.reply({
        content: `❌ Zaten <@${senderEco.marriedTo}> ile evlisiniz! Başkasıyla evlenmek için önce \`/bosan\` kullanmalısınız.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetEco = await getUserEconomy(guildId, targetUser.id);
    if (targetEco.marriedTo) {
      return interaction.reply({
        content: `❌ <@${targetUser.id}> zaten başka birisiyle evli!`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const ownedRings = (senderEco.inventory || []).filter((item) => item.type === 'ring');
    if (ownedRings.length === 0) {
      return interaction.reply({
        content: `💍 Evlilik teklifi yapabilmek için envanterinizde bir **Evlilik Yüzüğü** bulunmalıdır! \`/magaza\` komutundan satın alabilirsiniz.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const chosenRingItem = ownedRings[0];
    const ringDef = (settings.rings || []).find((r) => r.id === chosenRingItem.id) || {
      isim: 'Altın Yüzük',
      emoji: '💍',
      bonusYuzdesi: 10,
    };

    const container = new ContainerBuilder().setAccentColor(0xe91e63);

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`### 💍 Romantik Bir Evlilik Teklifi!`)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `<@${targetUser.id}>, <@${userId}> sana **${ringDef.emoji} ${ringDef.isim}** ile evlilik teklif ediyor!\n\n` +
        `✨ **Evlilik Avantajı:** Evlendiğinizde her ikiniz de çalışma maaşlarınızda **+%${ringDef.bonusYuzdesi}** eş bonusu kazanırsınız!\n\n` +
        `Cevabını vermek için aşağıdaki butonları kullanabilirsin:`
      )
    );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`marry_accept_${userId}_${targetUser.id}_${chosenRingItem.id}`)
        .setLabel('Evet, Kabul Ediyorum! ❤️')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`marry_reject_${userId}_${targetUser.id}`)
        .setLabel('Hayır, Reddediyorum 💔')
        .setStyle(ButtonStyle.Danger)
    );

    container.addActionRowComponents(row);

    return interaction.reply({
      content: `<@${targetUser.id}>`,
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  },
};
