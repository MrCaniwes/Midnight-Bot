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
const { getEconomySettings, getUserEconomy, addWallet, spendWallet } = require('../db');
const {
  getGameConfig,
  validateBet,
  checkGameCooldown,
  markGameCooldown,
} = require('../gamblingHelper');

const desteyiOlustur = () => {
  const suits = ['♠', '♥', '♦', '♣'];
  const values = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const deck = [];
  for (const s of suits) {
    for (const v of values) {
      let puan = parseInt(v, 10);
      if (['J', 'Q', 'K'].includes(v)) puan = 10;
      if (v === 'A') puan = 11;
      deck.push({ isim: `${v}${s}`, puan, isAce: v === 'A' });
    }
  }
  return deck.sort(() => Math.random() - 0.5);
};

const puanHesapla = (kartlar) => {
  let toplam = 0;
  let asSayisi = 0;
  for (const k of kartlar) {
    toplam += k.puan;
    if (k.isAce) asSayisi++;
  }
  while (toplam > 21 && asSayisi > 0) {
    toplam -= 10;
    asSayisi--;
  }
  return toplam;
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('blackjack')
    .setDescription('Krupiyere karşı 21 (Blackjack) oynayarak paranızı katlayın!')
    .addIntegerOption((opt) =>
      opt
        .setName('bahis')
        .setDescription('Ortaya koymak istediğiniz bahis miktarı')
        .setRequired(true)
        .setMinValue(1)
    ),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const bahis = interaction.options.getInteger('bahis');

    const settings = await getEconomySettings(guildId);
    const gameConfig = getGameConfig(settings, 'blackjack');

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
        content: `❌ **Yetersiz Bakiye!** Cüzdanınızda yalnızca **${(eco.wallet || 0).toLocaleString()} ${settings.currencyEmoji}** var.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const cdCheck = checkGameCooldown(
      guildId,
      userId,
      'blackjack',
      gameConfig?.cooldownSeconds
    );
    if (!cdCheck.ok) {
      return interaction.reply({
        content: `⏳ Bu oyunu tekrar oynamak için **${cdCheck.remainingSeconds} saniye** beklemelisiniz.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    markGameCooldown(guildId, userId, 'blackjack');
    const winMultiplier = Math.max(1.1, Number(gameConfig?.multiplier) || 2);
    const bjMultiplier = Math.max(
      winMultiplier,
      Number(gameConfig?.blackjackMultiplier) || 2.5
    );

    const walletAfterBet = await spendWallet(guildId, userId, bahis);
    if (walletAfterBet === null) {
      return interaction.reply({
        content: '❌ Bahis tahsil edilemedi: bakiyeniz yetersiz veya işlem başarısız oldu.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const deck = desteyiOlustur();
    const playerHand = [deck.pop(), deck.pop()];
    const dealerHand = [deck.pop(), deck.pop()];

    let state = 'playing';
    let outcomeText = '';

    const pScore = puanHesapla(playerHand);
    const dScore = puanHesapla(dealerHand);

    if (pScore === 21) {
      state = 'blackjack';
      const bjWin = Math.floor(bahis * bjMultiplier);
      await addWallet(guildId, userId, bjWin);
      outcomeText = `🎉 **DOĞAL BLACKJACK (×${bjMultiplier})!** (${playerHand.map((k) => `[${k.isim}]`).join(' ')})\nKrupiyeyi ezdin geçtin! **+${bjWin.toLocaleString()} ${settings.currencyEmoji}** kazandın!`;
    } else if (dScore === 21) {
      state = 'lose';
      outcomeText = `💀 **Krupiyer Doğal Blackjack Yaptı!** (${dealerHand.map((k) => `[${k.isim}]`).join(' ')})\nMasada **-${bahis.toLocaleString()} ${settings.currencyEmoji}** kaybettin.`;
    }

    const buildContainer = (ended = false) => {
      const pTotal = puanHesapla(playerHand);
      const dTotal = puanHesapla(dealerHand);

      let accent = 0x9b59b6;
      if (state === 'win' || state === 'blackjack') accent = 0x2ecc71;
      else if (state === 'lose') accent = 0xe74c3c;
      else if (state === 'tie') accent = 0xf1c40f;

      const container = new ContainerBuilder().setAccentColor(accent);

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### 🃏 Blackjack (21) • ${interaction.user.username}\n` +
          `🎰 **Bahis:** ${bahis.toLocaleString()} ${settings.currencyEmoji}`
        )
      );

      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

      const dealerCardsStr = ended
        ? dealerHand.map((c) => `[${c.isim}]`).join(' ') + ` (${dTotal})`
        : `[${dealerHand[0].isim}] [ ❓ ]`;

      const deskDetails = [
        `🤖 **Krupiyerin Eli:**\n\`\`\`fix\n${dealerCardsStr}\n\`\`\``,
        `👤 **Senin Elin (${pTotal}):**\n\`\`\`diff\n+ ${playerHand.map((c) => `[${c.isim}]`).join(' ')}\n\`\`\``,
      ].join('\n');

      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(deskDetails));

      if (outcomeText) {
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(outcomeText));
      }

      if (state === 'playing') {
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`bj_hit_${userId}`)
            .setLabel('Kart Çek (Hit)')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('🃏'),
          new ButtonBuilder()
            .setCustomId(`bj_stand_${userId}`)
            .setLabel('Dur (Stand)')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('🛑')
        );
        container.addActionRowComponents(row);
      }

      return container;
    };

    if (state !== 'playing') {
      return interaction.reply({
        components: [buildContainer(true)],
        flags: MessageFlags?.IsComponentsV2 || (1 << 15),
      });
    }

    const response = await interaction.reply({
      components: [buildContainer(false)],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
      fetchReply: true,
    });

    const collector = response.createMessageComponentCollector({
      filter: (i) => i.user.id === userId && i.customId.startsWith('bj_'),
      time: 60000,
    });

    collector.on('collect', async (i) => {
      if (i.customId.startsWith('bj_hit')) {
        playerHand.push(deck.pop());
        const pScoreNow = puanHesapla(playerHand);

        if (pScoreNow > 21) {
          state = 'lose';
          outcomeText = `💥 **21'i Aştın (Bust)!** Toplam puanın ${pScoreNow}.\nMasada **-${bahis.toLocaleString()} ${settings.currencyEmoji}** kaybettin.`;
          collector.stop('bust');
          return i.update({
            components: [buildContainer(true)],
            flags: MessageFlags?.IsComponentsV2 || (1 << 15),
          });
        } else if (pScoreNow === 21) {
          collector.stop('stood_21');
          await runDealerTurn(i);
        } else {
          return i.update({
            components: [buildContainer(false)],
            flags: MessageFlags?.IsComponentsV2 || (1 << 15),
          });
        }
      } else if (i.customId.startsWith('bj_stand')) {
        collector.stop('stand');
        await runDealerTurn(i);
      }
    });

    async function runDealerTurn(btnInteraction) {
      while (puanHesapla(dealerHand) < 17) {
        dealerHand.push(deck.pop());
      }

      const pFinal = puanHesapla(playerHand);
      const dFinal = puanHesapla(dealerHand);

      if (dFinal > 21) {
        state = 'win';
        const winAmount = Math.floor(bahis * winMultiplier);
        await addWallet(guildId, userId, winAmount);
        outcomeText = `🎉 **Krupiyer 21'i Aştı (${dFinal})!**\n**+${winAmount.toLocaleString()} ${settings.currencyEmoji}** kazandın!`;
      } else if (pFinal > dFinal) {
        state = 'win';
        const winAmount = Math.floor(bahis * winMultiplier);
        await addWallet(guildId, userId, winAmount);
        outcomeText = `🎉 **Sen Kazandın!** (${pFinal} vs ${dFinal})\n**+${winAmount.toLocaleString()} ${settings.currencyEmoji}** kazandın!`;
      } else if (pFinal < dFinal) {
        state = 'lose';
        outcomeText = `💀 **Krupiyer Kazandı!** (${dFinal} vs ${pFinal})\nMasada **-${bahis.toLocaleString()} ${settings.currencyEmoji}** kaybettin.`;
      } else {
        state = 'tie';
        await addWallet(guildId, userId, bahis);
        outcomeText = `🤝 **Berabere (Push)!** Puanlar eşit (${pFinal}).\nBahsin olan **${bahis.toLocaleString()} ${settings.currencyEmoji}** iade edildi.`;
      }

      const finalPayload = {
        components: [buildContainer(true)],
        flags: MessageFlags?.IsComponentsV2 || (1 << 15),
      };

      if (btnInteraction.deferred || btnInteraction.replied) {
        return btnInteraction.editReply(finalPayload);
      } else {
        return btnInteraction.update(finalPayload);
      }
    }

    collector.on('end', async (_, reason) => {
      if (reason === 'time' && state === 'playing') {
        state = 'lose';
        outcomeText = '⏰ **Süre doldu!** Hamle yapmadığın için bahis yandı.';
        await interaction
          .editReply({
            components: [buildContainer(true)],
            flags: MessageFlags?.IsComponentsV2 || (1 << 15),
          })
          .catch(() => {});
      }
    });
  },
};
