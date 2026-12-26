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
  getEffectiveMaxBet,
  getEffectiveMinBet,
  validateBet,
  checkGameCooldown,
  markGameCooldown,
  formatCustomMessage,
} = require('../gamblingHelper');

const GAME_TYPE_LABELS = {
  CHANCE: 'Şans Oyunu',
  SLOT: 'Özel Slot',
  CHOICE: 'Seçimli Tahmin',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bahis')
    .setDescription('Sunucudaki özel bahis oyunlarını listeleyin veya oynayın.')
    .addSubcommand((sub) =>
      sub
        .setName('liste')
        .setDescription('Sunucuda aktif olan tüm yerleşik ve özel bahis oyunlarını gösterir.')
    )
    .addSubcommand((sub) =>
      sub
        .setName('oyna')
        .setDescription('Yönetici tarafından eklenmiş özel bahis oyunlarından birini oynayın.')
        .addStringOption((opt) =>
          opt
            .setName('oyun')
            .setDescription('Oynamak istediğiniz özel oyun')
            .setRequired(true)
            .setAutocomplete(true)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('miktar')
            .setDescription('Ortaya koymak istediğiniz bahis miktarı')
            .setRequired(true)
            .setMinValue(1)
        )
    ),

  async autocomplete(interaction) {
    const guildId = interaction.guildId;
    if (!guildId) return interaction.respond([]);

    const focused = (interaction.options.getFocused() || '').toLowerCase();
    const settings = await getEconomySettings(guildId);
    const customGames = (settings?.games || []).filter(
      (g) => g && g.builtIn === false && g.enabled !== false
    );

    const matches = customGames
      .filter(
        (g) =>
          !focused ||
          (g.isim || '').toLowerCase().includes(focused) ||
          (g.id || '').toLowerCase().includes(focused)
      )
      .slice(0, 25)
      .map((g) => {
        const typeLabel = GAME_TYPE_LABELS[g.gameType] || 'Özel Oyun';
        const rawName = `${g.emoji || '🎲'} ${g.isim} (${typeLabel})`;
        return {
          name: rawName.slice(0, 100),
          value: String(g.id),
        };
      });

    return interaction.respond(matches);
  },

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const sub = interaction.options.getSubcommand();
    const settings = await getEconomySettings(guildId);

    if (!settings?.enabled) {
      return interaction.reply({
        content: '🔒 Bu sunucuda ekonomi sistemi şu anda devre dışı.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const currency = settings.currencyEmoji || '🪙';
    const games = Array.isArray(settings.games) ? settings.games : [];

    // 1. /bahis liste
    if (sub === 'liste') {
      const builtInGames = games.filter((g) => g && g.builtIn !== false && g.enabled !== false);
      const customGames = games.filter((g) => g && g.builtIn === false && g.enabled !== false);

      const container = new ContainerBuilder().setAccentColor(0x5865f2);
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### 🎲 Sunucu Bahis & Kumarhane Oyunları\n` +
            `Genel Maksimum Bahis Limiti: **${(settings.maxGambleBet || 100000).toLocaleString()} ${currency}**`
        )
      );

      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

      if (builtInGames.length > 0) {
        const builtInLines = builtInGames.map((g) => {
          const minB = getEffectiveMinBet(g);
          const maxB = getEffectiveMaxBet(settings, g);
          let extra = '';
          if (g.gameType === 'BUILTIN_COINFLIP') {
            extra = `Şans: %${g.winChance || 50} • Çarpan: ×${g.multiplier || 2}`;
          } else if (g.gameType === 'BUILTIN_BLACKJACK') {
            extra = `Galibiyet: ×${g.multiplier || 2} • BJ: ×${g.blackjackMultiplier || 2.5}`;
          } else if (g.gameType === 'BUILTIN_MINES') {
            extra = `Kasa Katsayısı: ${g.houseEdge || 0.95} • Mayın: ${g.minMines || 1}-${g.maxMines || 14}`;
          }
          return `• **${g.emoji || '🎮'} ${g.isim}** (\`${g.command || '/' + g.id}\`) — Limit: \`${minB.toLocaleString()}-${maxB.toLocaleString()} ${currency}\`\n  *${extra}*`;
        });
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `**Yerleşik Oyunlar**\n${builtInLines.join('\n')}`
          )
        );
      }

      if (customGames.length > 0) {
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
        const customLines = customGames.map((g) => {
          const minB = getEffectiveMinBet(g);
          const maxB = getEffectiveMaxBet(settings, g);
          const typeLabel = GAME_TYPE_LABELS[g.gameType] || 'Özel';
          let extra = `Çarpan: ×${g.multiplier || 2}`;
          if (g.gameType === 'CHANCE') {
            extra = `Şans: %${g.winChance || 50} • Çarpan: ×${g.multiplier || 2}`;
          } else if (g.gameType === 'SLOT') {
            extra = `2'li: ×${g.multiplier || 1.5} • Jackpot: ×${g.jackpotMultiplier || 5}`;
          } else if (g.gameType === 'CHOICE') {
            const cCount = Array.isArray(g.choices) ? g.choices.length : 0;
            extra = `${cCount} Seçenek • Çarpan: ×${g.multiplier || 2}`;
          }
          return `• **${g.emoji || '🎲'} ${g.isim}** [${typeLabel}] — Limit: \`${minB.toLocaleString()}-${maxB.toLocaleString()} ${currency}\`\n  *${extra}* — \`/bahis oyna oyun:${g.isim}\``;
        });
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `**Özel Bahis Oyunları**\n${customLines.join('\n')}`
          )
        );
      } else {
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `**Özel Bahis Oyunları**\n*Henüz özel bahis oyunu eklenmemiş. Web yönetim panelinden ekleyebilirsiniz.*`
          )
        );
      }

      return interaction.reply({
        components: [container],
        flags: MessageFlags?.IsComponentsV2 || 1 << 15,
      });
    }

    // 2. /bahis oyna
    const gameInput = (interaction.options.getString('oyun') || '').trim();
    const miktar = interaction.options.getInteger('miktar');

    const game = games.find(
      (g) =>
        g &&
        g.builtIn === false &&
        (g.id === gameInput ||
          (g.isim || '').toLowerCase() === gameInput.toLowerCase())
    );

    if (!game) {
      return interaction.reply({
        content:
          '❌ Seçilen özel bahis oyunu bulunamadı. Aktif oyunları görmek için `/bahis liste` kullanabilirsiniz.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const validation = validateBet(settings, game, miktar);
    if (!validation.ok) {
      return interaction.reply({
        content: validation.error,
        flags: MessageFlags.Ephemeral,
      });
    }

    const eco = await getUserEconomy(guildId, userId);
    if ((eco.wallet || 0) < miktar) {
      return interaction.reply({
        content: `❌ **Yetersiz Bakiye!** Cüzdanınızda yalnızca **${(eco.wallet || 0).toLocaleString()} ${currency}** var.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const cdCheck = checkGameCooldown(
      guildId,
      userId,
      game.id,
      game.cooldownSeconds
    );
    if (!cdCheck.ok) {
      return interaction.reply({
        content: `⏳ **${game.isim}** oyununu tekrar oynamak için **${cdCheck.remainingSeconds} saniye** beklemelisiniz.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    markGameCooldown(guildId, userId, game.id);

    // Bahsi baştan düş (çifte harcama engeli)
    const walletAfterBet = await spendWallet(guildId, userId, miktar);
    if (walletAfterBet === null) {
      return interaction.reply({
        content: '❌ Bahis tahsil edilemedi: bakiyeniz yetersiz veya işlem başarısız oldu.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const titlePrefix = `${game.emoji || '🎲'} ${game.isim}`;

    // ENGINE A: CHANCE
    if (game.gameType === 'CHANCE') {
      const winChance = Math.min(95, Math.max(1, Number(game.winChance) || 50));
      const multiplier = Math.max(1.1, Number(game.multiplier) || 2);
      const won = Math.random() * 100 < winChance;

      const totalReturn = Math.floor(miktar * multiplier);
      const netProfit = totalReturn - miktar;

      const newWallet = won ? await addWallet(guildId, userId, totalReturn) : walletAfterBet;

      const customText = formatCustomMessage(
        won ? game.winMessage : game.loseMessage,
        {
          player: `<@${userId}>`,
          winText: won
            ? `+${netProfit.toLocaleString()} ${currency}`
            : `-${miktar.toLocaleString()} ${currency}`,
          betText: `${miktar.toLocaleString()} ${currency}`,
          multiplierText: `×${multiplier}`,
          currencyEmoji: currency,
        }
      );

      const defaultText = won
        ? `🎉 **Tebrikler!** Şans senden yanaydı ve **+${netProfit.toLocaleString()} ${currency}** net kazanç elde ettin!`
        : `💀 **Maalesef Kaybettin!** Bahsin olan **-${miktar.toLocaleString()} ${currency}** kasaya gitti.`;

      const container = new ContainerBuilder().setAccentColor(
        won ? 0x2ecc71 : 0xe74c3c
      );

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### ${titlePrefix} • ${interaction.user.username}\n` +
            `🎰 **Bahis:** ${miktar.toLocaleString()} ${currency}  •  📈 **Çarpan:** \`×${multiplier}\`  •  🍀 **Şans:** \`%${winChance}\``
        )
      );
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${customText || defaultText}\n\n💳 **Yeni Cüzdan Bakiyesi:** \`${newWallet.toLocaleString()} ${currency}\``
        )
      );

      return interaction.reply({
        components: [container],
        flags: MessageFlags?.IsComponentsV2 || 1 << 15,
      });
    }

    // ENGINE B: SLOT
    if (game.gameType === 'SLOT') {
      const symbols =
        Array.isArray(game.symbols) && game.symbols.length >= 3
          ? game.symbols
          : ['🍒', '🍋', '🍇', '💎', '7️⃣'];

      const twoMatchMult = Math.max(1.0, Number(game.multiplier) || 1.5);
      const jackpotMult = Math.max(
        twoMatchMult,
        Number(game.jackpotMultiplier) || 5
      );

      const pick = () => symbols[Math.floor(Math.random() * symbols.length)];
      const reels = [pick(), pick(), pick()];

      let status = 'lose';
      let appliedMult = 0;

      if (reels[0] === reels[1] && reels[1] === reels[2]) {
        status = 'jackpot';
        appliedMult = jackpotMult;
      } else if (
        reels[0] === reels[1] ||
        reels[1] === reels[2] ||
        reels[0] === reels[2]
      ) {
        status = 'win';
        appliedMult = twoMatchMult;
      }

      const totalReturn =
        status === 'lose' ? 0 : Math.floor(miktar * appliedMult);
      const netChange = status === 'lose' ? -miktar : totalReturn - miktar;

      const newWallet =
        totalReturn > 0 ? await addWallet(guildId, userId, totalReturn) : walletAfterBet;

      const accent =
        status === 'jackpot'
          ? 0xf1c40f
          : status === 'win'
          ? 0x2ecc71
          : 0xe74c3c;

      let resultLine = `💀 **Eşleşme Yok!** Masadaki **-${miktar.toLocaleString()} ${currency}** kaybedildi.`;
      if (status === 'jackpot') {
        resultLine = `👑 **JACKPOT (×${jackpotMult})!** Üçlü eşleşme! Net kazanç: **+${netChange.toLocaleString()} ${currency}**`;
      } else if (status === 'win') {
        resultLine = `🎉 **İkili Eşleşme (×${twoMatchMult})!** Kazanç: **${netChange >= 0 ? '+' : ''}${netChange.toLocaleString()} ${currency}**`;
      }

      const container = new ContainerBuilder().setAccentColor(accent);
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### ${titlePrefix} • ${interaction.user.username}\n` +
            `🎰 **Bahis:** ${miktar.toLocaleString()} ${currency}  •  2'li: \`×${twoMatchMult}\`  •  3'lü Jackpot: \`×${jackpotMult}\``
        )
      );
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `\`\`\`\n[  ${reels.join('  |  ')}  ]\n\`\`\`\n` +
            `${resultLine}\n\n💳 **Yeni Cüzdan Bakiyesi:** \`${newWallet.toLocaleString()} ${currency}\``
        )
      );

      return interaction.reply({
        components: [container],
        flags: MessageFlags?.IsComponentsV2 || 1 << 15,
      });
    }

    // ENGINE C: CHOICE (Interactive Buttons)
    const rawChoices =
      Array.isArray(game.choices) && game.choices.length >= 2
        ? game.choices.slice(0, 5)
        : ['🔴 Kırmızı', '⚫ Siyah', '🟢 Yeşil'];
    const choiceMultiplier = Math.max(1.1, Number(game.multiplier) || 2);

    let finished = false;
    let chosenIdx = null;
    let winningIdx = null;

    const buildChoiceContainer = (statusText) => {
      let accent = 0x5865f2;
      if (finished && chosenIdx !== null) {
        accent = chosenIdx === winningIdx ? 0x2ecc71 : 0xe74c3c;
      }

      const container = new ContainerBuilder().setAccentColor(accent);
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### ${titlePrefix} • ${interaction.user.username}\n` +
            `🎰 **Bahis:** ${miktar.toLocaleString()} ${currency}  •  📈 **Kazanç Çarpanı:** \`×${choiceMultiplier}\``
        )
      );
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(statusText));

      const row = new ActionRowBuilder();
      rawChoices.forEach((label, idx) => {
        let style = ButtonStyle.Primary;
        if (finished) {
          if (idx === winningIdx) style = ButtonStyle.Success;
          else if (idx === chosenIdx) style = ButtonStyle.Danger;
          else style = ButtonStyle.Secondary;
        }
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`bahis_choice#${idx}#${userId}`)
            .setLabel(String(label).slice(0, 80))
            .setStyle(style)
            .setDisabled(finished)
        );
      });
      container.addActionRowComponents(row);
      return container;
    };

    const promptDesc =
      (game.aciklama ? `*${game.aciklama}*\n\n` : '') +
      `Aşağıdaki seçeneklerden birini seçin (**45 saniye** içinde yanıtlayın).`;

    const response = await interaction.reply({
      components: [buildChoiceContainer(promptDesc)],
      flags: MessageFlags?.IsComponentsV2 || 1 << 15,
      fetchReply: true,
    });

    const collector = response.createMessageComponentCollector({
      filter: (i) =>
        i.user.id === userId && i.customId.startsWith('bahis_choice#'),
      time: 45000,
    });

    collector.on('collect', async (i) => {
      if (finished) return i.deferUpdate();
      finished = true;
      collector.stop('played');

      const parts = i.customId.split('#');
      chosenIdx = parseInt(parts[1], 10);
      winningIdx = Math.floor(Math.random() * rawChoices.length);

      const won = chosenIdx === winningIdx;
      const totalReturn = won ? Math.floor(miktar * choiceMultiplier) : 0;
      if (won && totalReturn > 0) {
        await addWallet(guildId, userId, totalReturn);
      }

      const updatedEco = await getUserEconomy(guildId, userId);
      const netDelta = won ? totalReturn - miktar : -miktar;

      const outcomeText =
        `🎯 **Senin Seçimin:** ${rawChoices[chosenIdx]}\n` +
        `🏆 **Kazanan Seçenek:** ${rawChoices[winningIdx]}\n\n` +
        (won
          ? `🎉 **DOĞRU TAHMİN!** **+${totalReturn.toLocaleString()} ${currency}** kazandın (Net: **+${netDelta.toLocaleString()} ${currency}**)!`
          : `💀 **Yanlış Tahmin!** Bahsin olan **-${miktar.toLocaleString()} ${currency}** kaybedildi.`) +
        `\n\n💳 **Yeni Cüzdan Bakiyesi:** \`${(updatedEco.wallet || 0).toLocaleString()} ${currency}\``;

      return i.update({
        components: [buildChoiceContainer(outcomeText)],
        flags: MessageFlags?.IsComponentsV2 || 1 << 15,
      });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'time' && !finished) {
        finished = true;
        await addWallet(guildId, userId, miktar);
        const timeoutText = `⏰ **Süre Doldu!** Seçim yapmadığınız için **${miktar.toLocaleString()} ${currency}** bahsiniz iade edildi.`;
        await interaction
          .editReply({
            components: [buildChoiceContainer(timeoutText)],
            flags: MessageFlags?.IsComponentsV2 || 1 << 15,
          })
          .catch(() => {});
      }
    });
  },
};
