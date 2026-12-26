const Discord = require('discord.js');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  EmbedBuilder,
  MessageFlags,
} = Discord;
const {
  getEconomySettings,
  getUserEconomy,
  updateUserEconomy,
  addWallet,
  spendWallet,
} = require('./db');

// Aynı rolün çift tıklamayla iki kez satın alınmasını engeller
const rolePurchasesInFlight = new Set();

const MAX_ITEMS_PER_PAGE = 5;

const KATEGORI_META = {
  meslekler: { key: 'jobs', baslik: 'Meslek Rolleri', emoji: '💼', renk: 0x3498db },
  yatirimlar: { key: 'investments', baslik: 'Yatırımlar', emoji: '📈', renk: 0xe67e22 },
  tilsimlar: { key: 'charms', baslik: 'Büyülü Tılsımlar', emoji: '🧿', renk: 0x1abc9c },
  roller: { key: 'roles', baslik: 'Sunucu Rolleri', emoji: '🎭', renk: 0x9b59b6 },
  yuzukler: { key: 'rings', baslik: 'Evlilik Yüzükleri', emoji: '💍', renk: 0xff6b81 },
};

function buildShopContainer(settings, userEco, activeCategory = 'meslekler', page = 0, targetUserId = null) {
  let catKey = activeCategory;
  if (!KATEGORI_META[catKey]) {
    for (const [k, v] of Object.entries(KATEGORI_META)) {
      if (v.key === activeCategory) {
        catKey = k;
        break;
      }
    }
  }
  if (!KATEGORI_META[catKey]) catKey = 'meslekler';

  const meta = KATEGORI_META[catKey];
  const rawList = settings[meta.key] || [];
  const totalPages = Math.max(1, Math.ceil(rawList.length / MAX_ITEMS_PER_PAGE));
  const currentPage = Math.min(Math.max(0, page), totalPages - 1);
  const itemsOnPage = rawList.slice(currentPage * MAX_ITEMS_PER_PAGE, (currentPage + 1) * MAX_ITEMS_PER_PAGE);

  const ContainerBuilder = Discord.ContainerBuilder;
  const SectionBuilder = Discord.SectionBuilder;
  const TextDisplayBuilder = Discord.TextDisplayBuilder;
  const SeparatorBuilder = Discord.SeparatorBuilder;

  // 1. DISCORD COMPONENTS V2 CONTAINER YAPISI
  if (typeof ContainerBuilder !== 'undefined' && typeof SectionBuilder !== 'undefined') {
    const container = new ContainerBuilder().setAccentColor(meta.renk);

    const sayfaYazisi = totalPages > 1 ? ` (Sayfa ${currentPage + 1}/${totalPages})` : '';
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### ${meta.emoji} Mağaza: ${meta.baslik}${sayfaYazisi}\n` +
        `Cüzdanınız: **\`${(userEco?.wallet || 0).toLocaleString()} ${settings.currencyEmoji || '🪙'}\`**`
      )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    if (itemsOnPage.length === 0) {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('*Bu kategoride şu an ürün bulunmuyor.*')
      );
    } else {
      for (const urun of itemsOnPage) {
        const satinAlButonu = new ButtonBuilder()
          .setCustomId(`buy#${urun.id}#${catKey}`)
          .setLabel(`${(urun.fiyat || 0).toLocaleString()} ${settings.currencyEmoji || '🪙'}`)
          .setStyle(ButtonStyle.Success);

        let detay = urun.aciklama || '';
        if (meta.key === 'jobs') {
          const isCurrent = userEco?.jobId === urun.id;
          detay += `\n*(Maaş Bonusu: +%${urun.bonusYuzdesi || 0}${isCurrent ? ' • Şu Anki Mesleğiniz' : ''})*`;
        } else if (meta.key === 'investments') {
          detay += `\n*(Pasif Gelir: ${(urun.saatlikGelir || 0).toLocaleString()} ${settings.currencyEmoji || '🪙'}/saat • Risk: %${urun.riskYuzdesi || 0})*`;
        } else if (meta.key === 'rings') {
          detay += `\n*(Ortak Eş Bonusu: +%${urun.bonusYuzdesi || 0})*`;
        } else if (meta.key === 'roles') {
          detay += `\n*(Rol: <@&${urun.rolId}>)*`;
        } else if (meta.key === 'charms') {
          detay += `\n*(Süre: ${urun.sureSaat || 24} Saat • Etki: ${urun.etkiTuru || 'Özel'})*`;
        }

        const section = new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`**${urun.emoji || meta.emoji} ${urun.isim}**`),
            new TextDisplayBuilder().setContent(detay || 'Özellik belirtilmemiş.')
          )
          .setButtonAccessory(satinAlButonu);

        container.addSectionComponents(section);
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
      }
    }

    // 1. Action Row: Sayfa Değiştirme Butonları
    const navRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`shop_page_prev#${catKey}#${currentPage}`)
        .setLabel('◀ Önceki')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(currentPage === 0),
      new ButtonBuilder()
        .setCustomId('shop_page_info')
        .setLabel(`Sayfa: ${currentPage + 1} / ${totalPages}`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true),
      new ButtonBuilder()
        .setCustomId(`shop_page_next#${catKey}#${currentPage}`)
        .setLabel('Sonraki ▶')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(currentPage >= totalPages - 1)
    );

    // 2. Action Row: Kategori Seçim Menüsü
    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('kategori_secim')
      .setPlaceholder('Farklı bir kategori seçin...');

    for (const [k, v] of Object.entries(KATEGORI_META)) {
      selectMenu.addOptions(
        new StringSelectMenuOptionBuilder()
          .setLabel(v.baslik)
          .setValue(k)
          .setEmoji(v.emoji)
          .setDefault(k === catKey)
      );
    }

    const menuRow = new ActionRowBuilder().addComponents(selectMenu);

    container.addActionRowComponents(navRow);
    container.addActionRowComponents(menuRow);

    return {
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    };
  }

  // 2. FALLBACK EMBED YAPISI (Components V2 desteklenmeyen eski ortamlarda)
  const embed = new EmbedBuilder()
    .setColor(meta.renk)
    .setAuthor({
      name: `Midnight Mağaza • ${meta.emoji} ${meta.baslik}`,
    })
    .setDescription(
      `Cüzdanınız: **\`${(userEco?.wallet || 0).toLocaleString()} ${settings.currencyEmoji}\`**\n` +
      `*Sayfa ${currentPage + 1} / ${totalPages}*`
    );

  itemsOnPage.forEach((item) => {
    embed.addFields({
      name: `${item.emoji || meta.emoji} ${item.isim} — ${(item.fiyat || 0).toLocaleString()} ${settings.currencyEmoji}`,
      value: item.aciklama || 'Açıklama belirtilmemiş.',
      inline: false,
    });
  });

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('kategori_secim')
    .setPlaceholder('Farklı bir kategori seçin...');

  for (const [k, v] of Object.entries(KATEGORI_META)) {
    selectMenu.addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel(v.baslik)
        .setValue(k)
        .setEmoji(v.emoji)
        .setDefault(k === catKey)
    );
  }

  return {
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(selectMenu)],
  };
}

async function handleShopInteraction(interaction) {
  const guildId = interaction.guild?.id;
  const userId = interaction.user.id;
  if (!guildId) return;

  const settings = await getEconomySettings(guildId);
  if (!settings.enabled) {
    return interaction.reply({
      content: '🔒 Bu sunucuda ekonomi sistemi şu anda devre dışı.',
      ephemeral: true,
    });
  }

  // Kategori Seçim Menüsü
  if (interaction.isStringSelectMenu() && (interaction.customId === 'kategori_secim' || interaction.customId.startsWith('shop_cat_'))) {
    const chosenCat = interaction.values[0];
    const eco = await getUserEconomy(guildId, userId);
    const payload = buildShopContainer(settings, eco, chosenCat, 0, userId);
    return interaction.update(payload);
  }

  // Sayfa Değiştirme Butonları
  if (interaction.isButton() && (interaction.customId.startsWith('shop_page_prev#') || interaction.customId.startsWith('shop_page_next#'))) {
    const [action, catKey, pageStr] = interaction.customId.split('#');
    let page = parseInt(pageStr, 10) || 0;
    if (action === 'shop_page_prev') page--;
    else if (action === 'shop_page_next') page++;

    const eco = await getUserEconomy(guildId, userId);
    const payload = buildShopContainer(settings, eco, catKey, page, userId);
    return interaction.update(payload);
  }

  // Satın Alma Butonu (buy#itemId#catKey)
  if (interaction.isButton() && interaction.customId.startsWith('buy#')) {
    const [, itemId, catKey] = interaction.customId.split('#');
    const meta = KATEGORI_META[catKey] || KATEGORI_META.meslekler;
    const itemsList = settings[meta.key] || [];
    const item = itemsList.find((i) => i.id === itemId);

    if (!item) {
      return interaction.reply({
        content: '❌ Bu ürün artık mağazada mevcut değil.',
        ephemeral: true,
      });
    }

    const eco = await getUserEconomy(guildId, userId);
    const wallet = eco.wallet || 0;

    if (wallet < item.fiyat) {
      return interaction.reply({
        content: `❌ **Yetersiz Bakiye!** Bu ürünü almak için **${(item.fiyat || 0).toLocaleString()} ${settings.currencyEmoji}** bakiyeniz olmalı. Cüzdanınızda **${wallet.toLocaleString()} ${settings.currencyEmoji}** var.`,
        ephemeral: true,
      });
    }

    // Meslek Terfisi
    if (meta.key === 'jobs') {
      if (eco.jobId === item.id) {
        return interaction.reply({
          content: `💼 Zaten **${item.isim}** mesleğindesiniz!`,
          ephemeral: true,
        });
      }

      const paid = await spendWallet(guildId, userId, item.fiyat, { jobId: item.id });
      if (paid === null) {
        return interaction.reply({
          content: '❌ Satın alma tamamlanamadı: bakiyeniz yetersiz veya işlem zaten yapıldı.',
          ephemeral: true,
        });
      }

      return interaction.reply({
        content: `🎉 **Tebrikler!** **${item.emoji || '💼'} ${item.isim}** mesleğine geçiş yaptınız! Artık her çalışmanızda ekstra **+%${item.bonusYuzdesi}** bonus maaş kazanacaksınız.`,
        ephemeral: true,
      });
    }

    // Rol Satın Alma
    if (meta.key === 'roles') {
      const purchaseKey = `${guildId}:${userId}:${item.rolId}`;
      if (rolePurchasesInFlight.has(purchaseKey)) {
        return interaction.reply({ content: '⏳ Bu satın alma zaten işleniyor.', ephemeral: true });
      }
      rolePurchasesInFlight.add(purchaseKey);

      try {
        const member = await interaction.guild.members.fetch(userId).catch(() => null);
        if (!member) {
          return interaction.reply({ content: '❌ Sunucu üye bilgisi alınamadı.', ephemeral: true });
        }

        if (member.roles.cache.has(item.rolId)) {
          return interaction.reply({ content: `👑 Zaten <@&${item.rolId}> rolüne sahipsiniz!`, ephemeral: true });
        }

        const paid = await spendWallet(guildId, userId, item.fiyat);
        if (paid === null) {
          return interaction.reply({
            content: '❌ Satın alma tamamlanamadı: bakiyeniz yetersiz veya işlem zaten yapıldı.',
            ephemeral: true,
          });
        }

        try {
          await member.roles.add(item.rolId);
        } catch (err) {
          await addWallet(guildId, userId, Math.floor(Number(item.fiyat) || 0));
          return interaction.reply({
            content: `⚠️ Rol verilemedi: Botun rol sırası bu rolü vermek için yeterli yetkiye sahip olmayabilir.`,
            ephemeral: true,
          });
        }

        return interaction.reply({
          content: `👑 **Tebrikler!** **${(item.fiyat || 0).toLocaleString()} ${settings.currencyEmoji}** karşılığında <@&${item.rolId}> rolünü satın aldınız!`,
          ephemeral: true,
        });
      } finally {
        rolePurchasesInFlight.delete(purchaseKey);
      }
    }

    // Diğer Eşyalar (Yüzük, Yatırım, Tılsım) -> Envantere Ekle
    let itemType = 'item';
    if (meta.key === 'rings') itemType = 'ring';
    if (meta.key === 'investments') itemType = 'investment';
    if (meta.key === 'charms') itemType = 'charm';

    const newItem = {
      id: item.id,
      isim: item.isim,
      emoji: item.emoji,
      type: itemType,
      boughtAt: new Date().toISOString(),
    };

    if (meta.key === 'charms') {
      newItem.charmType = item.etkiTuru || 'gelir';
      newItem.expiresAt = Date.now() + (item.sureSaat || 24) * 60 * 60 * 1000;
    }

    // Ücret ve envanter aynı sorguda işlenir
    const paid = await spendWallet(guildId, userId, item.fiyat, { appendItem: newItem });
    if (paid === null) {
      return interaction.reply({
        content: '❌ Satın alma tamamlanamadı: bakiyeniz yetersiz veya işlem zaten yapıldı.',
        ephemeral: true,
      });
    }

    let successMsg = `🛒 **Satın Alma Başarılı!** **${item.emoji || '📦'} ${item.isim}** satın alındı. (-${(item.fiyat || 0).toLocaleString()} ${settings.currencyEmoji})`;
    if (meta.key === 'rings') {
      successMsg += `\n💍 Başka birine evlenme teklif etmek için \`/evlen @kullanıcı\` komutunu kullanabilirsiniz!`;
    } else if (meta.key === 'investments') {
      successMsg += `\n📈 Mülkünüz her saat başı pasif nakit üretecektir. \`/topla\` ile hasılatı toplayabilirsiniz.`;
    } else if (meta.key === 'charms') {
      successMsg += `\n✨ Tılsımınız aktifleşti! Süresi: ${item.sureSaat || 24} Saat.`;
    }

    return interaction.reply({
      content: successMsg,
      ephemeral: true,
    });
  }
}

async function handleMarriageInteraction(interaction) {
  const guildId = interaction.guild?.id;
  if (!guildId) return;

  const customId = interaction.customId;

  if (customId.startsWith('marry_accept_')) {
    const [, , senderId, targetId, ringId] = customId.split('_');

    if (interaction.user.id !== targetId) {
      return interaction.reply({
        content: '❌ Bu evlilik teklifi sana yapılmadı!',
        ephemeral: true,
      });
    }

    const settings = await getEconomySettings(guildId);
    const ringDef = (settings.rings || []).find((r) => r.id === ringId) || {
      isim: 'Altın Yüzük',
      emoji: '💍',
      bonusYuzdesi: 10,
    };

    const senderEco = await getUserEconomy(guildId, senderId);
    const newInventory = (senderEco.inventory || []).filter(
      (item, idx) => !(item.type === 'ring' && item.id === ringId && idx === (senderEco.inventory || []).findIndex(i => i.id === ringId))
    );

    const now = new Date();
    await updateUserEconomy(guildId, senderId, {
      marriedTo: targetId,
      ringId: ringId,
      marriageDate: now,
      inventory: newInventory,
    });

    await updateUserEconomy(guildId, targetId, {
      marriedTo: senderId,
      ringId: ringId,
      marriageDate: now,
    });

    const container = new Discord.ContainerBuilder().setAccentColor(0xe91e63);
    container.addTextDisplayComponents(
      new Discord.TextDisplayBuilder().setContent(
        `### 🎉 EVLENDİLER! BİR ÖMÜR BOYU MUTLULUKLAR!\n` +
        `💖 <@${targetId}> evlilik teklifini kabul etti!\n\n` +
        `👰🤵 <@${senderId}> ve <@${targetId}> artık resmen evli çift!\n` +
        `💍 **Yüzük:** ${ringDef.emoji} **${ringDef.isim}**\n` +
        `✨ **Kazanılan Aile Bonusu:** Her iki taraf da çalışma maaşlarında **+%${ringDef.bonusYuzdesi}** ekstra eş bonusu alacak.`
      )
    );

    return interaction.update({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  }

  if (customId.startsWith('marry_reject_')) {
    const [, , senderId, targetId] = customId.split('_');

    if (interaction.user.id !== targetId) {
      return interaction.reply({
        content: '❌ Bu evlilik teklifi sana yapılmadı!',
        ephemeral: true,
      });
    }

    const container = new Discord.ContainerBuilder().setAccentColor(0x7f8c8d);
    container.addTextDisplayComponents(
      new Discord.TextDisplayBuilder().setContent(
        `### 💔 Teklif Reddedildi...\n` +
        `<@${targetId}>, <@${senderId}> tarafından yapılan evlilik teklifini nazikçe geri çevirdi.`
      )
    );

    return interaction.update({
      components: [container],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
    });
  }
}

module.exports = {
  buildShopContainer,
  handleShopInteraction,
  handleMarriageInteraction,
};
