const Discord = require('discord.js');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  ChannelType,
  PermissionFlagsBits,
  AttachmentBuilder,
} = Discord;
const {
  getTicketSettings,
  saveTicketSettings,
  createTicketCase,
  getTicketCase,
  getTicketCaseByChannel,
  getOpenTicketsByUser,
  closeTicketCase,
} = require('./db');

function parseColorHex(hex) {
  if (!hex) return 0x5865F2;
  const clean = hex.replace('#', '').trim();
  const parsed = parseInt(clean, 16);
  return isNaN(parsed) ? 0x5865F2 : parsed;
}

/**
 * Destek paneli mesaj payload'ını (Container veya Embed + Select Menu) oluşturur.
 * @param {object} settings 
 * @returns {{ embeds?: any[], components?: any[], flags?: number }}
 */
function buildTicketPanelPayload(settings) {
  const isContainer = settings.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined';
  const colorInt = parseColorHex(settings.panelColor || '#5865F2');

  const categories = Array.isArray(settings.categories) && settings.categories.length > 0
    ? settings.categories
    : [
        {
          id: 'genel',
          label: 'Genel Destek',
          description: 'Sunucu ve genel sorularınız için destek alın.',
          emoji: '💬',
        },
      ];

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('ticket_select_category')
    .setPlaceholder(settings.menuPlaceholder || '📂 Bir destek kategorisi seçin...');

  for (let i = 0; i < categories.length; i++) {
    const cat = categories[i];
    const option = new StringSelectMenuOptionBuilder()
      .setLabel((cat.label || `Kategori ${i + 1}`).slice(0, 100))
      .setValue(cat.id || `cat_${i}`)
      .setDescription((cat.description || 'Destek talebi oluşturun.').slice(0, 100));

    if (cat.emoji) {
      try {
        option.setEmoji(cat.emoji.trim());
      } catch {}
    }
    selectMenu.addOptions(option);
  }

  const actionRow = new ActionRowBuilder().addComponents(selectMenu);

  if (isContainer) {
    try {
      const container = new ContainerBuilder().setAccentColor(colorInt);
      const textContent = `### ${settings.panelTitle || '🎫 Destek & Talep Sistemi'}\n\n${
        settings.panelDescription ||
        'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.\nYetkili ekibimiz en kısa sürede size yardımcı olacaktır.'
      }`;

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(textContent)
      );
      container.addActionRowComponents(actionRow);

      return {
        components: [container],
        flags: MessageFlags?.IsComponentsV2 ?? 32768,
      };
    } catch (e) {
      console.warn('⚠️ [Ticket] ContainerBuilder hatası, fallback Embed:', e.message);
    }
  }

  const embed = new EmbedBuilder()
    .setColor(colorInt)
    .setTitle(settings.panelTitle || '🎫 Destek & Talep Sistemi')
    .setDescription(
      settings.panelDescription ||
      'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.\nYetkili ekibimiz en kısa sürede size yardımcı olacaktır.'
    )
    .setTimestamp();

  return {
    embeds: [embed],
    components: [actionRow],
  };
}

/**
 * Belirtilen kanala Ticket panelini gönderir veya mevcut olanı günceller.
 */
async function sendOrUpdateTicketPanel(client, guildId, channelId) {
  if (!client || !guildId || !channelId) {
    return { success: false, error: 'Eksik parametreler.' };
  }

  const settings = await getTicketSettings(guildId);
  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

  const channel = guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null));
  if (!channel || !channel.isTextBased()) {
    return { success: false, error: 'Geçerli bir metin kanalı bulunamadı.' };
  }

  const payload = buildTicketPanelPayload(settings);

  // Mevcut mesajı düzenleme denemesi
  if (settings.panelMessageId && settings.panelChannelId === channelId) {
    try {
      const existing = await channel.messages.fetch(settings.panelMessageId).catch(() => null);
      if (existing && existing.author.id === client.user.id) {
        await existing.edit(payload);
        return { success: true, messageId: existing.id, channelId };
      }
    } catch (err) {}
  }

  // Yeni mesaj gönder
  try {
    const newMsg = await channel.send(payload);
    await saveTicketSettings(guildId, {
      ...settings,
      panelChannelId: channelId,
      panelMessageId: newMsg.id,
    });
    return { success: true, messageId: newMsg.id, channelId };
  } catch (err) {
    return { success: false, error: err.message || 'Mesaj gönderilemedi.' };
  }
}

/**
 * Kullanıcı menüden kategori seçtiğinde yeni talep kanalı açar.
 */
async function handleTicketCreate(interaction, client) {
  const guildId = interaction.guildId;
  const settings = await getTicketSettings(guildId);

  if (!settings.enabled) {
    return interaction.reply({
      content: '❌ Destek talebi sistemi şu anda devre dışıdır.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const selectedCategoryId = interaction.values?.[0];
  const category = (settings.categories || []).find((c) => c.id === selectedCategoryId) || {
    id: 'genel',
    label: 'Genel Destek',
    emoji: '💬',
    welcomeMessage: 'Merhaba <kullanıcı>! Yetkili ekibimiz birazdan burada olacak.',
  };

  // Açık talep limiti kontrolü
  const openTickets = await getOpenTicketsByUser(guildId, interaction.user.id);
  const maxOpen = settings.maxOpenTickets || 1;
  if (openTickets.length >= maxOpen) {
    return interaction.reply({
      content: `❌ Zaten açık bir destek talebiniz bulunuyor: <#${openTickets[0].channelId}> (En fazla ${maxOpen} açık talep açabilirsiniz).`,
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  // Sıradaki talep numarası
  const nextNum = (Number(settings.ticketCounter) || 0) + 1;
  await saveTicketSettings(guildId, { ticketCounter: nextNum });
  const padNum = String(nextNum).padStart(4, '0');

  // Yetkili rolü ve Kategori
  const staffRoleId = category.staffRoleId || settings.defaultStaffRoleId || null;
  const parentCategoryId = category.categoryId || settings.defaultCategoryId || null;

  // İzinler
  const permissionOverwrites = [
    {
      id: interaction.guild.id, // @everyone
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: interaction.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    },
    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.AttachFiles,
      ],
    },
  ];

  if (staffRoleId && interaction.guild.roles.cache.has(staffRoleId)) {
    permissionOverwrites.push({
      id: staffRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.ManageMessages,
      ],
    });
  }

  try {
    const channelName = `talep-${padNum}`;
    const ticketChannel = await interaction.guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: parentCategoryId && interaction.guild.channels.cache.has(parentCategoryId) ? parentCategoryId : null,
      permissionOverwrites,
      topic: `Destek Talebi #${padNum} | Açan: ${interaction.user.tag} (${interaction.user.id}) | Kategori: ${category.label}`,
    });

    // Kayıt oluştur
    const caseRecord = await createTicketCase({
      guildId,
      channelId: ticketChannel.id,
      userId: interaction.user.id,
      categoryId: category.id,
      categoryName: category.label,
      ticketNumber: nextNum,
    });

    // Karşılama Mesajı & Butonlar
    const welcomeText = (category.welcomeMessage || 'Merhaba <kullanıcı>! Yetkili ekibimiz birazdan burada olacak.')
      .replace(/<kullanıcı>/gi, `<@${interaction.user.id}>`)
      .replace(/{kullanıcı}/gi, `<@${interaction.user.id}>`)
      .replace(/{kullanıcıadı}/gi, interaction.user.username)
      .replace(/{sunucuadı}/gi, interaction.guild.name);

    const actionRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket_close_${caseRecord.id}`)
        .setLabel('Talebi Kapat')
        .setEmoji('🔒')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`ticket_transcript_${caseRecord.id}`)
        .setLabel('Transkript')
        .setEmoji('📋')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`ticket_alert_${caseRecord.id}`)
        .setLabel('Yetkili Çağır')
        .setEmoji('🔔')
        .setStyle(ButtonStyle.Primary)
    );

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({
        name: `${category.emoji || '🎫'} ${category.label} - Talep #${padNum}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setDescription(
        `${welcomeText}\n\n• **Talebi Açan:** <@${interaction.user.id}>\n• **Kategori:** \`${category.label}\`\n• **Oluşturulma:** <t:${Math.floor(Date.now() / 1000)}:R>`
      )
      .setFooter({ text: 'Talebinizle işiniz bittiğinde aşağıdaki butondan kapatabilirsiniz.' })
      .setTimestamp();

    const staffPing = staffRoleId ? `<@&${staffRoleId}>` : '';
    await ticketChannel.send({
      content: `${interaction.user} ${staffPing}`,
      embeds: [embed],
      components: [actionRow],
    });

    // Log kanalına bildirim
    if (settings.logChannelId) {
      const logChannel = interaction.guild.channels.cache.get(settings.logChannelId);
      if (logChannel && logChannel.isTextBased()) {
        const logEmbed = new EmbedBuilder()
          .setColor(0x2ECC71)
          .setTitle('🎫 Yeni Destek Talebi Açıldı')
          .setDescription(
            `• **Talep:** <#${ticketChannel.id}> (\`#${padNum}\`)\n• **Açan:** <@${interaction.user.id}> (\`${interaction.user.id}\`)\n• **Kategori:** \`${category.label}\``
          )
          .setTimestamp();
        await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
      }
    }

    return interaction.editReply({
      content: `✅ Destek talebiniz başarıyla oluşturuldu: <#${ticketChannel.id}>`,
    });
  } catch (err) {
    console.error('Destek kanalı oluşturma hatası:', err);
    return interaction.editReply({
      content: `❌ Destek kanalı oluşturulamadı: ${err.message}. Botun \`Kanalları Yönet\` yetkisi olduğundan emin olun.`,
    });
  }
}

/**
 * Destek talebini kapatır, transkript oluşturur ve kanalı siler.
 */
async function handleTicketClose(interaction, client, caseId) {
  const caseRecord = await getTicketCase(caseId) || (await getTicketCaseByChannel(interaction.channelId));
  if (!caseRecord) {
    return interaction.reply({
      content: '❌ Bu kanala ait talep kaydı bulunamadı.',
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.reply({
    content: '🔒 Destek talebi kapatılıyor ve transkript hazırlanıyor, kanal 5 saniye içinde silinecektir...',
  });

  const guild = interaction.guild;
  const channel = interaction.channel;
  const settings = await getTicketSettings(guild.id);

  // Transkript metnini hazırla
  let transcriptText = `MIDNIGHT BOT - DESTEK TALEBİ TRANSKRİPTİ\n`;
  transcriptText += `===============================================\n`;
  transcriptText += `Talep No: #${String(caseRecord.ticketNumber).padStart(4, '0')}\n`;
  transcriptText += `Kategori: ${caseRecord.categoryName}\n`;
  transcriptText += `Açan Kullanıcı: ${caseRecord.userId}\n`;
  transcriptText += `Kapatan: ${interaction.user.tag} (${interaction.user.id})\n`;
  transcriptText += `Tarih: ${new Date().toLocaleString('tr-TR')}\n`;
  transcriptText += `===============================================\n\n`;

  try {
    const messages = await channel.messages.fetch({ limit: 100 });
    const sorted = Array.from(messages.values()).reverse();

    for (const msg of sorted) {
      const time = msg.createdAt.toLocaleString('tr-TR');
      const author = msg.author.tag;
      const content = msg.cleanContent || (msg.attachments.size > 0 ? '[Dosya/Medya]' : '[Boş İçerik]');
      transcriptText += `[${time}] ${author}: ${content}\n`;
    }
  } catch (e) {
    transcriptText += `[Hata: Mesajlar çekilemedi]\n`;
  }

  const transcriptBuffer = Buffer.from(transcriptText, 'utf-8');
  const attachment = new AttachmentBuilder(transcriptBuffer, {
    name: `transkript-talep-${caseRecord.ticketNumber}.txt`,
  });

  // Log kanalına gönder
  if (settings.logChannelId) {
    const logChannel = guild.channels.cache.get(settings.logChannelId);
    if (logChannel && logChannel.isTextBased()) {
      const logEmbed = new EmbedBuilder()
        .setColor(0xE74C3C)
        .setTitle('🔒 Destek Talebi Kapatıldı')
        .setDescription(
          `• **Talep No:** \`#${String(caseRecord.ticketNumber).padStart(4, '0')}\`\n• **Açan:** <@${caseRecord.userId}> (\`${caseRecord.userId}\`)\n• **Kapatan:** <@${interaction.user.id}>\n• **Kategori:** \`${caseRecord.categoryName}\``
        )
        .setTimestamp();

      await logChannel.send({ embeds: [logEmbed], files: [attachment] }).catch(() => {});
    }
  }

  // Talebi açan kullanıcıya DM'den transkript iletmeyi dene
  try {
    const user = await client.users.fetch(caseRecord.userId).catch(() => null);
    if (user) {
      const dmEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`🔒 Destek Talebiniz Kapatıldı (${guild.name})`)
        .setDescription(
          `**${caseRecord.categoryName}** konulu destek talebiniz <@${interaction.user.id}> tarafından kapatıldı. Konuşma transkriptiniz ektedir.`
        )
        .setTimestamp();
      await user.send({ embeds: [dmEmbed], files: [attachment] }).catch(() => {});
    }
  } catch (e) {}

  await closeTicketCase(caseRecord.id, interaction.user.id);

  setTimeout(async () => {
    await channel.delete().catch(() => {});
  }, 4500);
}

/**
 * Anlık transkript dosyasını kullanıcıya iletir.
 */
async function handleTicketTranscript(interaction, client, caseId) {
  const channel = interaction.channel;
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  let transcriptText = `MIDNIGHT BOT - ANLIK TRANSKRİPT\nKanal: #${channel.name}\nTarih: ${new Date().toLocaleString('tr-TR')}\n\n`;

  try {
    const messages = await channel.messages.fetch({ limit: 100 });
    const sorted = Array.from(messages.values()).reverse();
    for (const msg of sorted) {
      const time = msg.createdAt.toLocaleString('tr-TR');
      const author = msg.author.tag;
      const content = msg.cleanContent || (msg.attachments.size > 0 ? '[Dosya/Medya]' : '[Boş]');
      transcriptText += `[${time}] ${author}: ${content}\n`;
    }
  } catch (e) {
    transcriptText += `[Mesajlar alınamadı]\n`;
  }

  const attachment = new AttachmentBuilder(Buffer.from(transcriptText, 'utf-8'), {
    name: `transkript-${channel.name}.txt`,
  });

  return interaction.editReply({
    content: '📄 Destek talebinin anlık transkripti aşağıdadır:',
    files: [attachment],
  });
}

/**
 * Yetkili çağırma butonu
 */
const alertCooldowns = new Map();
async function handleTicketAlert(interaction, client, caseId) {
  const lastAlert = alertCooldowns.get(interaction.channelId);
  if (lastAlert && Date.now() - lastAlert < 60000) {
    const remaining = Math.ceil((60000 - (Date.now() - lastAlert)) / 1000);
    return interaction.reply({
      content: `⏳ Lütfen tekrar yetkili çağırmadan önce **${remaining} saniye** bekleyin.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  alertCooldowns.set(interaction.channelId, Date.now());

  const settings = await getTicketSettings(interaction.guildId);
  const caseRecord = await getTicketCase(caseId) || (await getTicketCaseByChannel(interaction.channelId));
  const category = (settings.categories || []).find((c) => c.id === caseRecord?.categoryId);
  const staffRoleId = category?.staffRoleId || settings.defaultStaffRoleId;

  const pingText = staffRoleId ? `<@&${staffRoleId}>` : 'Yetkili Ekibi';

  await interaction.channel.send({
    content: `🔔 ${pingText}, <@${interaction.user.id}> destek talebinde yetkili çağırıyor!`,
  });

  return interaction.reply({
    content: '✅ Yetkili ekibine bildirim gönderildi!',
    flags: MessageFlags.Ephemeral,
  });
}

module.exports = {
  buildTicketPanelPayload,
  sendOrUpdateTicketPanel,
  handleTicketCreate,
  handleTicketClose,
  handleTicketTranscript,
  handleTicketAlert,
  parseColorHex,
};
