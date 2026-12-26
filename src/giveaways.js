const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');
const {
  getGiveawayById,
  getExpiredActiveGiveaways,
  saveGiveaway,
  addGiveawayEntry,
  getEconomySettings,
  getUserEconomy,
  addWallet,
  spendWallet,
  getUserLevel,
} = require('./db');
const logger = require('./logger');

let giveawayTicker = null;
const endingInFlight = new Set();

function parseDurationMs(input) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    const ms = Math.round(input * 60 * 1000);
    return Math.min(30 * 86400000, Math.max(60000, ms));
  }

  const raw = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  if (!raw) return null;

  const match = raw.match(
    /^(\d+(?:[.,]\d+)?)(m|dk|dakika|h|s|sa|saat|d|g|gun|gün)?$/
  );
  if (!match) return null;

  const value = parseFloat(match[1].replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;

  const unit = match[2] || 'm';
  let mult = 60 * 1000;
  if (['h', 's', 'sa', 'saat'].includes(unit)) mult = 60 * 60 * 1000;
  else if (['d', 'g', 'gun', 'gün'].includes(unit)) mult = 24 * 60 * 60 * 1000;

  const totalMs = Math.round(value * mult);
  const minMs = 60 * 1000; // 1 dakika
  const maxMs = 30 * 24 * 60 * 60 * 1000; // 30 gün
  return Math.min(maxMs, Math.max(minMs, totalMs));
}

function pickUniqueRandomWinners(entries, count, excludeIds = []) {
  const list = Array.isArray(entries) ? [...new Set(entries)] : [];
  if (list.length === 0) return [];

  const filtered = list.filter((id) => !excludeIds.includes(id));
  const pool = filtered.length > 0 ? [...filtered] : [...list];
  const targetCount = Math.min(Math.max(1, Number(count) || 1), pool.length);

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, targetCount);
}

function buildGiveawayPayload(giveaway, currencyEmoji = '🪙') {
  const entries = Array.isArray(giveaway.entries) ? giveaway.entries : [];
  const winners = Array.isArray(giveaway.winners) ? giveaway.winners : [];
  const isEnded = giveaway.status !== 'ACTIVE';
  const endUnix = Math.floor(new Date(giveaway.endAt).getTime() / 1000);

  const container = new ContainerBuilder().setAccentColor(
    isEnded ? 0x2ecc71 : 0x5865f2
  );

  const header = isEnded
    ? `### 🏆 ÇEKİLİŞ SONUÇLANDI: ${giveaway.prize}`
    : `### 🎉 ${giveaway.prize}`;

  const descBlock = giveaway.description?.trim()
    ? `${header}\n${giveaway.description.trim()}`
    : header;

  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(descBlock));
  container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

  const infoLines = [
    `${isEnded ? '⏱️ **Bitti:**' : '⏳ **Bitiş:**'} <t:${endUnix}:R> (<t:${endUnix}:f>)`,
    `👑 **Kazanan Sayısı:** \`${giveaway.winnerCount || 1}\`  •  👥 **Katılım:** \`${entries.length}\``,
  ];
  if (giveaway.hostUserId) {
    infoLines.push(`🎁 **Başlatan:** <@${giveaway.hostUserId}>`);
  }

  const reqs = [];
  if (giveaway.requiredRoleId) reqs.push(`Gerekli Rol: <@&${giveaway.requiredRoleId}>`);
  if (Number(giveaway.minLevel) > 0) reqs.push(`Minimum Seviye: **Seviye ${giveaway.minLevel}**`);
  if (Number(giveaway.entryCost) > 0) {
    reqs.push(
      `Katılım Ücreti: **${Number(giveaway.entryCost).toLocaleString()} ${currencyEmoji}**`
    );
  }
  if (reqs.length > 0) {
    infoLines.push(`📋 **Şartlar:** ${reqs.join(' • ')}`);
  }

  if (isEnded) {
    const winnersText =
      winners.length > 0
        ? winners.map((id) => `<@${id}>`).join(', ')
        : '*Yeterli katılım olmadığı için kazanan belirlenemedi.*';
    infoLines.push(`\n🥳 **Kazananlar:** ${winnersText}`);
  }

  infoLines.push(`\n*Çekiliş ID: \`${giveaway.id}\`*`);

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(infoLines.join('\n'))
  );

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`gw_join#${giveaway.id}`)
      .setLabel(
        isEnded
          ? `Çekiliş Sona Erdi (${entries.length} Katılım)`
          : `Katıl (${entries.length})`
      )
      .setEmoji(isEnded ? '🔒' : '🎉')
      .setStyle(isEnded ? ButtonStyle.Secondary : ButtonStyle.Success)
      .setDisabled(isEnded)
  );

  container.addActionRowComponents(row);

  return {
    components: [container],
    flags: MessageFlags?.IsComponentsV2 || 1 << 15,
  };
}

async function createAndPostGiveaway(client, payload) {
  const {
    guildId,
    channelId,
    prize,
    description = '',
    winnerCount = 1,
    durationMs,
    endAt: rawEndAt,
    hostUserId = null,
    requiredRoleId = null,
    minLevel = 0,
    entryCost = 0,
  } = payload;

  if (!guildId || !channelId || !prize) {
    throw new Error('guildId, channelId ve ödül (prize) zorunludur.');
  }

  const guild =
    client.guilds.cache.get(guildId) ||
    (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) throw new Error('Sunucu bulunamadı.');

  const channel =
    guild.channels.cache.get(channelId) ||
    (await guild.channels.fetch(channelId).catch(() => null));
  if (!channel || !channel.isTextBased()) {
    throw new Error('Geçerli bir metin kanalı bulunamadı.');
  }

  const botMember =
    guild.members.me ||
    (await guild.members.fetch(client.user.id).catch(() => null));
  if (
    botMember &&
    !channel.permissionsFor(botMember)?.has(PermissionFlagsBits.SendMessages)
  ) {
    throw new Error(`Botun #${channel.name} kanalına mesaj gönderme yetkisi yok.`);
  }

  const endAt = rawEndAt
    ? new Date(rawEndAt)
    : new Date(Date.now() + (durationMs || 3600000));

  const id = `gw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ecoSettings = await getEconomySettings(guildId).catch(() => null);
  const currencyEmoji = ecoSettings?.currencyEmoji || '🪙';

  const draft = {
    id,
    guildId,
    channelId,
    messageId: null,
    prize: String(prize).trim(),
    description: String(description || '').trim(),
    winnerCount: Math.max(1, Number(winnerCount) || 1),
    endAt,
    status: 'ACTIVE',
    hostUserId,
    requiredRoleId: requiredRoleId || null,
    minLevel: Math.max(0, Number(minLevel) || 0),
    entryCost: Math.max(0, Number(entryCost) || 0),
    entries: [],
    winners: [],
  };

  const sentMsg = await channel.send(buildGiveawayPayload(draft, currencyEmoji));
  draft.messageId = sentMsg.id;

  const saved = await saveGiveaway(draft);
  return saved;
}

async function handleGiveawayJoin(interaction) {
  const parts = interaction.customId.split('#');
  const giveawayId = parts[1];
  const guildId = interaction.guildId;
  const userId = interaction.user.id;

  const giveaway = await getGiveawayById(giveawayId);
  if (!giveaway || giveaway.guildId !== guildId) {
    return interaction.reply({
      content: '❌ Bu çekiliş kaydı bulunamadı veya silinmiş.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (giveaway.status !== 'ACTIVE' || new Date(giveaway.endAt) <= new Date()) {
    return interaction.reply({
      content: '🔒 Bu çekiliş sona ermiş durumda.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (giveaway.entries.includes(userId)) {
    return interaction.reply({
      content: '✅ Bu çekilişe zaten katıldınız! Bol şanslar 🎉',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (giveaway.requiredRoleId) {
    const member =
      interaction.member ||
      (await interaction.guild.members.fetch(userId).catch(() => null));
    if (!member?.roles?.cache?.has(giveaway.requiredRoleId)) {
      return interaction.reply({
        content: `❌ Bu çekilişe katılmak için <@&${giveaway.requiredRoleId}> rolüne sahip olmalısınız.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  if (Number(giveaway.minLevel) > 0) {
    const lvlData = await getUserLevel(guildId, userId).catch(() => null);
    const currentLevel = lvlData?.level || 0;
    if (currentLevel < Number(giveaway.minLevel)) {
      return interaction.reply({
        content: `❌ Bu çekilişe katılmak için en az **Seviye ${giveaway.minLevel}** olmalısınız. (Mevcut: **Seviye ${currentLevel}**)`,
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  const ecoSettings = await getEconomySettings(guildId).catch(() => null);
  const currencyEmoji = ecoSettings?.currencyEmoji || '🪙';

  const entryCost = Math.floor(Number(giveaway.entryCost) || 0);
  if (entryCost > 0) {
    if (!ecoSettings?.enabled) {
      return interaction.reply({
        content: '🔒 Ücretli çekiliş için ekonomi sistemi aktif olmalıdır.',
        flags: MessageFlags.Ephemeral,
      });
    }
    const eco = await getUserEconomy(guildId, userId);
    if ((eco?.wallet || 0) < Number(giveaway.entryCost)) {
      return interaction.reply({
        content: `❌ Katılım ücreti **${Number(giveaway.entryCost).toLocaleString()} ${currencyEmoji}**. Cüzdanınızda sadece **${(eco?.wallet || 0).toLocaleString()} ${currencyEmoji}** var.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    if ((await spendWallet(guildId, userId, entryCost)) === null) {
      return interaction.reply({
        content: '❌ Katılım ücreti tahsil edilemedi. Lütfen bakiyenizi kontrol edip tekrar deneyin.',
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  const updated = await addGiveawayEntry(giveawayId, userId);
  if (!updated) {
    if (entryCost > 0) await addWallet(guildId, userId, entryCost);
    return interaction.reply({
      content: '❌ Katılım kaydedilemedi: zaten katılmış olabilirsiniz veya çekiliş sona erdi. Ücret alındıysa iade edildi.',
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    await interaction.message.edit(buildGiveawayPayload(updated, currencyEmoji));
  } catch (e) {}

  return interaction.reply({
    content: `🎉 **${giveaway.prize}** çekilişine başarıyla katıldınız! (Toplam Katılımcı: **${updated.entries.length}**)`,
    flags: MessageFlags.Ephemeral,
  });
}

async function endGiveaway(client, giveawayId) {
  if (!giveawayId || endingInFlight.has(giveawayId)) {
    return { success: false, error: 'Çekiliş şu anda işleniyor.' };
  }
  endingInFlight.add(giveawayId);

  try {
    const giveaway = await getGiveawayById(giveawayId);
    if (!giveaway) return { success: false, error: 'Çekiliş bulunamadı.' };
    if (giveaway.status !== 'ACTIVE') {
      return { success: false, error: 'Bu çekiliş zaten sonuçlandırılmış.' };
    }

    const entries = Array.isArray(giveaway.entries) ? giveaway.entries : [];
    const winners = pickUniqueRandomWinners(entries, giveaway.winnerCount);

    const updated = await saveGiveaway({
      ...giveaway,
      status: 'ENDED',
      endAt: new Date(),
      winners,
    });

    const ecoSettings = await getEconomySettings(giveaway.guildId).catch(() => null);
    const currencyEmoji = ecoSettings?.currencyEmoji || '🪙';

    const guild =
      client.guilds.cache.get(giveaway.guildId) ||
      (await client.guilds.fetch(giveaway.guildId).catch(() => null));
    const channel = guild
      ? guild.channels.cache.get(giveaway.channelId) ||
        (await guild.channels.fetch(giveaway.channelId).catch(() => null))
      : null;

    if (channel && channel.isTextBased()) {
      if (giveaway.messageId) {
        const msg = await channel.messages
          .fetch(giveaway.messageId)
          .catch(() => null);
        if (msg) {
          await msg
            .edit(buildGiveawayPayload(updated, currencyEmoji))
            .catch(() => {});
        }
      }

      const announceText =
        winners.length > 0
          ? `🎉 Tebrikler ${winners.map((id) => `<@${id}>`).join(', ')}! **${giveaway.prize}** çekilişini kazandınız!`
          : `😔 **${giveaway.prize}** çekilişi yeterli katılım olmadığı için kazanan seçilmeden sona erdi.`;

      await channel.send({ content: announceText }).catch(() => {});
    }

    return { success: true, giveaway: updated, winners };
  } finally {
    endingInFlight.delete(giveawayId);
  }
}

async function rerollGiveaway(client, giveawayId) {
  const giveaway = await getGiveawayById(giveawayId);
  if (!giveaway) return { success: false, error: 'Çekiliş bulunamadı.' };
  if (giveaway.status === 'ACTIVE') {
    return { success: false, error: 'Aktif bir çekilişi önce bitirmelisiniz.' };
  }

  const entries = Array.isArray(giveaway.entries) ? giveaway.entries : [];
  if (entries.length === 0) {
    return { success: false, error: 'Çekilişte hiç katılımcı bulunmuyor.' };
  }

  const prevWinners = Array.isArray(giveaway.winners) ? giveaway.winners : [];
  const winners = pickUniqueRandomWinners(
    entries,
    giveaway.winnerCount || 1,
    prevWinners
  );

  const updated = await saveGiveaway({
    ...giveaway,
    winners,
  });

  const ecoSettings = await getEconomySettings(giveaway.guildId).catch(() => null);
  const currencyEmoji = ecoSettings?.currencyEmoji || '🪙';

  const guild =
    client.guilds.cache.get(giveaway.guildId) ||
    (await client.guilds.fetch(giveaway.guildId).catch(() => null));
  const channel = guild
    ? guild.channels.cache.get(giveaway.channelId) ||
      (await guild.channels.fetch(giveaway.channelId).catch(() => null))
    : null;

  if (channel && channel.isTextBased()) {
    if (giveaway.messageId) {
      const msg = await channel.messages
        .fetch(giveaway.messageId)
        .catch(() => null);
      if (msg) {
        await msg
          .edit(buildGiveawayPayload(updated, currencyEmoji))
          .catch(() => {});
      }
    }

    await channel
      .send({
        content: `🔁 **Reroll Yapıldı!** **${giveaway.prize}** çekilişinin yeni kazananları: ${winners.map((id) => `<@${id}>`).join(', ')} 🎉`,
      })
      .catch(() => {});
  }

  return { success: true, giveaway: updated, winners };
}

function startGiveawayTicker(client) {
  if (giveawayTicker) clearInterval(giveawayTicker);

  const tick = async () => {
    try {
      const expired = await getExpiredActiveGiveaways();
      for (const gw of expired) {
        await endGiveaway(client, gw.id).catch((err) =>
          logger.warn('GIVEAWAY', `Çekiliş bitirilemedi (${gw.id}): ${err.message}`)
        );
      }
    } catch (err) {
      logger.warn('GIVEAWAY', `Ticker hatası: ${err.message}`);
    }
  };

  giveawayTicker = setInterval(tick, 15000);
  logger.success('GIVEAWAY', 'Çekiliş (Giveaway) zamanlayıcısı başlatıldı (15sn döngü).');
}

module.exports = {
  parseDurationMs,
  buildGiveawayPayload,
  createAndPostGiveaway,
  handleGiveawayJoin,
  endGiveaway,
  rerollGiveaway,
  startGiveawayTicker,
};
