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

const hesaplaMinesCarpan = (secilenMayin, acilanElmasSayisi, houseEdge = 0.95) => {
  if (acilanElmasSayisi === 0) return 1.0;
  let carpanSonuc = 1.0;
  for (let k = 0; k < acilanElmasSayisi; k++) {
    const toplamKalan = 16 - k;
    const guvenliKalan = 16 - secilenMayin - k;
    carpanSonuc *= (toplamKalan / guvenliKalan);
  }
  const edge = Math.min(1.0, Math.max(0.5, Number(houseEdge) || 0.95));
  const nihaiCarpan = carpanSonuc * edge;
  return Math.max(1.02, parseFloat(nihaiCarpan.toFixed(2)));
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mayintarlasi')
    .setDescription('Mayın tarlası (Mines) oynayarak elmasları toplayın ve paranızı katlayın!')
    .addIntegerOption((option) =>
      option
        .setName('bahis')
        .setDescription('Ortaya koymak istediğiniz bahis miktarı')
        .setRequired(true)
        .setMinValue(1)
    )
    .addIntegerOption((option) =>
      option
        .setName('mayin')
        .setDescription('Tarladaki mayın sayısı (1 ile 14 arası)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(14)
    ),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const bahis = interaction.options.getInteger('bahis');
    const mayinSayisi = interaction.options.getInteger('mayin');

    const settings = await getEconomySettings(guildId);
    const gameConfig = getGameConfig(settings, 'mayintarlasi');

    const validation = validateBet(settings, gameConfig, bahis);
    if (!validation.ok) {
      return interaction.reply({
        content: validation.error,
        flags: MessageFlags.Ephemeral,
      });
    }

    const minMines = Math.max(1, Number(gameConfig?.minMines) || 1);
    const maxMines = Math.min(15, Number(gameConfig?.maxMines) || 14);
    if (mayinSayisi < minMines || mayinSayisi > maxMines) {
      return interaction.reply({
        content: `⚠️ Mayın sayısı bu sunucuda **${minMines}** ile **${maxMines}** arasında olmalıdır.`,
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
      'mayintarlasi',
      gameConfig?.cooldownSeconds
    );
    if (!cdCheck.ok) {
      return interaction.reply({
        content: `⏳ Bu oyunu tekrar oynamak için **${cdCheck.remainingSeconds} saniye** beklemelisiniz.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    markGameCooldown(guildId, userId, 'mayintarlasi');
    const houseEdge = Number(gameConfig?.houseEdge) || 0.95;

    // Bahsi cüzdandan düş
    const walletAfterBet = await spendWallet(guildId, userId, bahis);
    if (walletAfterBet === null) {
      return interaction.reply({
        content: '❌ Bahis tahsil edilemedi: bakiyeniz yetersiz veya işlem başarısız oldu.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const gridSize = 16;
    const field = Array(gridSize).fill('safe');

    let placedMines = 0;
    while (placedMines < mayinSayisi) {
      const rnd = Math.floor(Math.random() * gridSize);
      if (field[rnd] !== 'mine') {
        field[rnd] = 'mine';
        placedMines++;
      }
    }

    const clickedTiles = [];
    let gameOver = false;
    let multiplier = 1.0;

    const buildContainer = (status) => {
      const currentWin = Math.floor(bahis * multiplier);

      let accentColor = 0x3498db;
      if (status === 'cashout' || status === 'cleared') accentColor = 0x2ecc71;
      else if (status === 'exploded') accentColor = 0xe74c3c;

      const container = new ContainerBuilder().setAccentColor(accentColor);

      let headerTitle = `### 💣 Mayın Tarlası • ${interaction.user.username}`;
      let statusDesc = '';

      if (status === 'playing') {
        statusDesc = `Tarlada **${mayinSayisi} mayın** ve **${16 - mayinSayisi} elmas** gizli!\nHer elmas çarpanı katlar. İstediğin an **Parayı Çek** butonuna basabilirsin.`;
      } else if (status === 'cashout') {
        statusDesc = `🎉 **Kasayı Kaptın!** **+${currentWin.toLocaleString()} ${settings.currencyEmoji}** cüzdanına aktarıldı!`;
      } else if (status === 'exploded') {
        statusDesc = `💥 **GÜÜÜM! Mayına bastın!** Masadaki **-${bahis.toLocaleString()} ${settings.currencyEmoji}** havaya uçtu!`;
      } else if (status === 'cleared') {
        statusDesc = `👑 **EFSANEVİ TEMİZLİK!** Bütün elmasları buldun! **+${currentWin.toLocaleString()} ${settings.currencyEmoji}** kazandın!`;
      }

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${headerTitle}\n` +
          `🎰 **Bahis:** ${bahis.toLocaleString()} ${settings.currencyEmoji}\n` +
          `${statusDesc}`
        )
      );

      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `💣 **Mayın:** \`${mayinSayisi}\`  •  💎 **Bulunan Elmas:** \`${clickedTiles.length} / ${16 - mayinSayisi}\`\n` +
          `📈 **Mevcut Çarpan:** \`x${multiplier.toFixed(2)}\`\n` +
          `💰 **Biriken Kazanç:** **${currentWin.toLocaleString()} ${settings.currencyEmoji}**`
        )
      );

      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

      // 4x4 Izgara Butonları (Container içine eklenir)
      for (let r = 0; r < 4; r++) {
        const row = new ActionRowBuilder();
        for (let c = 0; c < 4; c++) {
          const index = r * 4 + c;
          const btn = new ButtonBuilder().setCustomId(`mines_${index}_${userId}`);

          if (gameOver) {
            btn.setDisabled(true);
            if (field[index] === 'mine') {
              btn
                .setEmoji('💣')
                .setStyle(clickedTiles.includes(index) ? ButtonStyle.Danger : ButtonStyle.Secondary);
            } else {
              btn
                .setEmoji('💎')
                .setStyle(clickedTiles.includes(index) ? ButtonStyle.Success : ButtonStyle.Secondary);
            }
          } else {
            if (clickedTiles.includes(index)) {
              btn.setEmoji('💎').setStyle(ButtonStyle.Success).setDisabled(true);
            } else {
              btn.setLabel('❓').setStyle(ButtonStyle.Primary);
            }
          }
          row.addComponents(btn);
        }
        container.addActionRowComponents(row);
      }

      // 5. Satır: Para Çek Butonu
      const cashoutRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`mines_cashout_${userId}`)
          .setLabel(`Parayı Çek (${currentWin.toLocaleString()} ${settings.currencyEmoji})`)
          .setStyle(ButtonStyle.Success)
          .setEmoji('💰')
          .setDisabled(gameOver || clickedTiles.length === 0)
      );
      container.addActionRowComponents(cashoutRow);

      return container;
    };

    const response = await interaction.reply({
      components: [buildContainer('playing')],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
      fetchReply: true,
    });

    const collector = response.createMessageComponentCollector({
      filter: (i) => i.user.id === userId && i.customId.startsWith('mines_'),
      time: 120000,
    });

    collector.on('collect', async (i) => {
      if (i.customId.startsWith('mines_cashout_')) {
        gameOver = true;
        collector.stop('cashout');
        const finalWin = Math.floor(bahis * multiplier);
        await addWallet(guildId, userId, finalWin);
        return i.update({
          components: [buildContainer('cashout')],
          flags: MessageFlags?.IsComponentsV2 || (1 << 15),
        });
      }

      if (i.customId.startsWith('mines_')) {
        const parts = i.customId.split('_');
        const index = parseInt(parts[1], 10);

        if (clickedTiles.includes(index)) {
          return i.deferUpdate();
        }

        clickedTiles.push(index);

        if (field[index] === 'mine') {
          gameOver = true;
          collector.stop('exploded');
          return i.update({
            components: [buildContainer('exploded')],
            flags: MessageFlags?.IsComponentsV2 || (1 << 15),
          });
        } else {
          multiplier = hesaplaMinesCarpan(mayinSayisi, clickedTiles.length, houseEdge);

          if (clickedTiles.length === 16 - mayinSayisi) {
            gameOver = true;
            collector.stop('cleared');
            const finalWin = Math.floor(bahis * multiplier);
            await addWallet(guildId, userId, finalWin);
            return i.update({
              components: [buildContainer('cleared')],
              flags: MessageFlags?.IsComponentsV2 || (1 << 15),
            });
          } else {
            return i.update({
              components: [buildContainer('playing')],
              flags: MessageFlags?.IsComponentsV2 || (1 << 15),
            });
          }
        }
      }
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'time' && !gameOver) {
        gameOver = true;
        if (clickedTiles.length > 0) {
          const finalWin = Math.floor(bahis * multiplier);
          await addWallet(guildId, userId, finalWin);
          await interaction
            .editReply({
              components: [buildContainer('cashout')],
              flags: MessageFlags?.IsComponentsV2 || (1 << 15),
            })
            .catch(() => {});
        } else {
          await addWallet(guildId, userId, bahis);
          await interaction
            .editReply({
              content: '⏱️ Süre doldu, bahis iade edildi.',
              components: [],
            })
            .catch(() => {});
        }
      }
    });
  },
};
