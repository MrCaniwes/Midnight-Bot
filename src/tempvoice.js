const {
  ChannelType,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
  EmbedBuilder,
} = require('discord.js');
const logger = require('./logger');
const {
  getTempVoiceSettings,
  getActiveTempChannel,
  saveActiveTempChannel,
  deleteActiveTempChannel,
  updateTempChannelOwner,
} = require('./db');

/**
 * Geçici ses odası için şık kontrol panelini oluşturur.
 */
function buildTempVoicePanel(channel, owner) {
  const embed = new EmbedBuilder()
    .setColor(0x6366f1)
    .setTitle('🎙️ Özel Ses Odası Kontrol Paneli')
    .setDescription(
      `Hoş geldin <@${owner.id}>! Bu ses odası sana özel olarak oluşturuldu.\nAşağıdaki butonları kullanarak odanı dilediğin gibi yönetebilirsin:`
    )
    .addFields(
      {
        name: '🔒 Güvenlik & Gizlilik',
        value: '• **Kilitle:** Odaya yabancıların girmesini engeller.\n• **Kilidi Aç:** Odayı tekrar herkese açar.\n• **Gizle / Göster:** Odayı kanal listesinde gizler.',
        inline: true,
      },
      {
        name: '⚙️ Oda Ayarları',
        value: '• **Limit:** Maksimum kişi sayısı belirler.\n• **İsim:** Odanın adını değiştirir.\n• **At (Kick):** İstemediğin birini odadan atar.',
        inline: true,
      }
    )
    .setFooter({ text: 'Odadaki herkes çıktığında kanal otomatik olarak silinecektir.' })
    .setTimestamp();

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('tv_lock').setLabel('Kilitle').setEmoji('🔒').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('tv_unlock').setLabel('Kilidi Aç').setEmoji('🔓').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('tv_hide').setLabel('Gizle').setEmoji('👁️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('tv_unhide').setLabel('Göster').setEmoji('🌟').setStyle(ButtonStyle.Secondary)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('tv_limit').setLabel('Kişi Limiti').setEmoji('👥').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('tv_rename').setLabel('İsim Değiştir').setEmoji('✏️').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('tv_kick').setLabel('Odadan At').setEmoji('👢').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('tv_transfer').setLabel('Odayı Devret').setEmoji('👑').setStyle(ButtonStyle.Success)
  );

  return { embeds: [embed], components: [row1, row2] };
}

/**
 * Ses durum güncellemelerini yakalar (Odaya girme / çıkma).
 */
async function handleTempVoiceUpdate(oldState, newState, client) {
  const guild = newState.guild || oldState.guild;
  if (!guild) return;

  const member = newState.member || oldState.member;
  if (!member || member.user?.bot) return;

  const settings = await getTempVoiceSettings(guild.id);
  if (!settings || !settings.enabled || !settings.creatorChannelId) return;

  // ==========================================
  // 1. KULLANICI OLUŞTURUCU KANALA GİRDİ
  // ==========================================
  if (newState.channelId === settings.creatorChannelId) {
    try {
      const creatorChannel = guild.channels.cache.get(settings.creatorChannelId);
      const parentId = settings.categoryId || creatorChannel?.parentId || null;

      // İsim şablonu
      const rawName = settings.defaultName || '{user} Odası';
      const cleanName = rawName.replace('{user}', member.displayName || member.user.username);

      // Yeni geçici ses kanalını oluştur
      const newChannel = await guild.channels.create({
        name: `🔊・${cleanName}`,
        type: ChannelType.GuildVoice,
        parent: parentId,
        userLimit: Number(settings.defaultUserLimit) || 0,
        permissionOverwrites: [
          {
            id: guild.roles.everyone.id,
            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.Speak],
          },
          {
            id: member.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.Connect,
              PermissionsBitField.Flags.Speak,
              PermissionsBitField.Flags.MoveMembers,
              PermissionsBitField.Flags.MuteMembers,
              PermissionsBitField.Flags.DeafenMembers,
            ],
          },
        ],
        reason: `Geçici Ses Odası: ${member.user.tag} için oluşturuldu`,
      });

      // Kullanıcıyı yeni odaya taşı
      await member.voice.setChannel(newChannel);

      // Veritabanına kaydet
      await saveActiveTempChannel(newChannel.id, guild.id, member.id);

      // Kontrol panelini gönder (Eğer panel açıksa)
      if (settings.panelEnabled !== false) {
        try {
          const panelPayload = buildTempVoicePanel(newChannel, member);
          await newChannel.send(panelPayload);
        } catch (panelErr) {
          logger.warn('TEMP_VOICE', `Kontrol paneli gönderilemedi: ${panelErr.message}`);
        }
      }

      logger.info('TEMP_VOICE', `Yeni geçici ses kanalı açıldı: "${newChannel.name}" (Sahip: @${member.user.tag})`);
    } catch (err) {
      logger.error('TEMP_VOICE', `Geçici kanal oluşturulurken hata: ${err.message}`);
    }
  }

  // ==========================================
  // 2. KULLANICI BİR ODADAN AYRILDI VEYA DEĞİŞTİRDİ
  // ==========================================
  if (oldState.channelId && oldState.channelId !== newState.channelId) {
    const active = await getActiveTempChannel(oldState.channelId);
    if (active) {
      const channel = oldState.channel;
      if (channel) {
        // Kanal tamamen boşaldı mı?
        if (channel.members.size === 0) {
          try {
            await channel.delete('Geçici ses odasında kimse kalmadığı için silindi');
            await deleteActiveTempChannel(channel.id);
            logger.info('TEMP_VOICE', `Geçici ses kanalı silindi: "${channel.name}" (${channel.id})`);
          } catch (delErr) {
            logger.warn('TEMP_VOICE', `Kanal silinirken hata: ${delErr.message}`);
          }
        }
        // Kanalda birileri var ama oda sahibi çıktı mı? (Sahipliği devret)
        else if (active.ownerId === member.id) {
          const remainingMembers = channel.members.filter((m) => !m.user.bot);
          const newOwner = remainingMembers.first();
          if (newOwner) {
            await updateTempChannelOwner(channel.id, newOwner.id);
            try {
              await channel.send({
                content: `👑 <@${member.id}> odadan ayrıldığı için oda sahipliği <@${newOwner.id}> kullanıcısına devredildi!`,
              });
            } catch {}
          }
        }
      }
    }
  }
}

/**
 * Buton ve Modal etkileşimlerini yönetir.
 */
async function handleTempVoiceInteraction(interaction, client) {
  const customId = interaction.customId;
  if (!customId.startsWith('tv_')) return false;

  const member = interaction.member;
  const channel = interaction.channel;
  if (!channel || channel.type !== ChannelType.GuildVoice) {
    return interaction.reply({ content: 'Bu komut yalnızca geçici ses kanalı içinde kullanılabilir.', ephemeral: true });
  }

  const active = await getActiveTempChannel(channel.id);
  if (!active) {
    return interaction.reply({ content: 'Bu kanal kayıtlı bir geçici ses odası değil.', ephemeral: true });
  }

  const isOwner = active.ownerId === member.id;
  const isAdmin = member.permissions.has(PermissionsBitField.Flags.Administrator);

  if (!isOwner && !isAdmin) {
    return interaction.reply({
      content: '⛔ **Yetkiniz Yok:** Bu odayı yalnızca oda sahibi (<@' + active.ownerId + '>) veya sunucu yöneticileri yönetebilir.',
      ephemeral: true,
    });
  }

  // ==========================================
  // 1. KİLİTLE (Lock)
  // ==========================================
  if (customId === 'tv_lock') {
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      Connect: false,
    });
    return interaction.reply({
      content: '🔒 **Oda Kilitlendi!** Artık dışarıdan kimse bu odaya katılamaz.',
      ephemeral: true,
    });
  }

  // ==========================================
  // 2. KİLİDİ AÇ (Unlock)
  // ==========================================
  if (customId === 'tv_unlock') {
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      Connect: true,
    });
    return interaction.reply({
      content: '🔓 **Oda Kilidi Açıldı!** Artık herkes bu odaya katılabilir.',
      ephemeral: true,
    });
  }

  // ==========================================
  // 3. GİZLE (Hide)
  // ==========================================
  if (customId === 'tv_hide') {
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      ViewChannel: false,
    });
    // İçeridekilerin görmesini sağla
    channel.members.forEach(async (m) => {
      await channel.permissionOverwrites.edit(m.id, { ViewChannel: true }).catch(() => {});
    });
    return interaction.reply({
      content: '👁️ **Oda Gizlendi!** Artık sunucudaki diğer üyeler bu kanalı göremez.',
      ephemeral: true,
    });
  }

  // ==========================================
  // 4. GÖSTER (Unhide)
  // ==========================================
  if (customId === 'tv_unhide') {
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      ViewChannel: true,
    });
    return interaction.reply({
      content: '🌟 **Oda Görünür Yapıldı!** Artık herkes kanalı kanal listesinde görebilir.',
      ephemeral: true,
    });
  }

  // ==========================================
  // 5. KİŞİ LİMİTİ MODALI
  // ==========================================
  if (customId === 'tv_limit') {
    const modal = new ModalBuilder()
      .setCustomId('tv_modal_limit')
      .setTitle('👥 Kişi Limiti Ayarla');

    const limitInput = new TextInputBuilder()
      .setCustomId('user_limit_value')
      .setLabel('Kişi Limiti (0-99, 0 = Limitsiz)')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('Örn: 2 (Duo), 5 (Squad), 0 (Limitsiz)')
      .setMaxLength(2)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(limitInput));
    return interaction.showModal(modal);
  }

  // ==========================================
  // 6. İSİM DEĞİŞTİRME MODALI
  // ==========================================
  if (customId === 'tv_rename') {
    const modal = new ModalBuilder()
      .setCustomId('tv_modal_rename')
      .setTitle('✏️ Oda İsmini Değiştir');

    const nameInput = new TextInputBuilder()
      .setCustomId('channel_name_value')
      .setLabel('Yeni Oda İsmi')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('Örn: 🎮・Valorant Dereceli')
      .setMaxLength(32)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(nameInput));
    return interaction.showModal(modal);
  }

  // ==========================================
  // 7. ODADAN AT (KICK) KULLANICI SEÇİMİ
  // ==========================================
  if (customId === 'tv_kick') {
    const userSelect = new UserSelectMenuBuilder()
      .setCustomId('tv_select_kick')
      .setPlaceholder('Odadan atmak istediğin kişiyi seç...')
      .setMaxValues(1);

    const row = new ActionRowBuilder().addComponents(userSelect);
    return interaction.reply({
      content: '👢 Odadan atmak istediğin kullanıcıyı seç:',
      components: [row],
      ephemeral: true,
    });
  }

  // ==========================================
  // 8. ODAYI DEVRET (TRANSFER) KULLANICI SEÇİMİ
  // ==========================================
  if (customId === 'tv_transfer') {
    const userSelect = new UserSelectMenuBuilder()
      .setCustomId('tv_select_transfer')
      .setPlaceholder('Oda sahipliğini devretmek istediğin kişiyi seç...')
      .setMaxValues(1);

    const row = new ActionRowBuilder().addComponents(userSelect);
    return interaction.reply({
      content: '👑 Oda sahipliğini devretmek istediğin kullanıcıyı seç:',
      components: [row],
      ephemeral: true,
    });
  }

  return false;
}

/**
 * Modal ve Select Menu teslimlerini yönetir.
 */
async function handleTempVoiceSubmission(interaction, client) {
  const customId = interaction.customId;
  const channel = interaction.channel;
  if (!channel || channel.type !== ChannelType.GuildVoice) return false;

  const active = await getActiveTempChannel(channel.id);
  if (!active) return false;

  const member = interaction.member;
  const isOwner = active.ownerId === member.id;
  const isAdmin = member.permissions.has(PermissionsBitField.Flags.Administrator);

  if (!isOwner && !isAdmin) {
    return interaction.reply({ content: 'Bu işlemi yapmaya yetkiniz yok.', ephemeral: true });
  }

  // Limit Modal Submit
  if (interaction.isModalSubmit() && customId === 'tv_modal_limit') {
    const val = interaction.fields.getTextInputValue('user_limit_value');
    const limit = parseInt(val, 10);
    if (isNaN(limit) || limit < 0 || limit > 99) {
      return interaction.reply({ content: 'Lütfen 0 ile 99 arasında geçerli bir sayı girin.', ephemeral: true });
    }
    await channel.setUserLimit(limit);
    return interaction.reply({
      content: limit === 0 ? '👥 Oda kişi limiti kaldırıldı (Limitsiz).' : `👥 Oda kişi limiti **${limit}** olarak ayarlandı.`,
      ephemeral: true,
    });
  }

  // Rename Modal Submit
  if (interaction.isModalSubmit() && customId === 'tv_modal_rename') {
    const newName = interaction.fields.getTextInputValue('channel_name_value').trim();
    if (!newName) {
      return interaction.reply({ content: 'Geçersiz kanal adı.', ephemeral: true });
    }
    await channel.setName(newName);
    return interaction.reply({
      content: `✏️ Oda ismi başarıyla **${newName}** olarak değiştirildi!`,
      ephemeral: true,
    });
  }

  // Kick Select Submit
  if (interaction.isUserSelectMenu() && customId === 'tv_select_kick') {
    const targetUserId = interaction.values[0];
    const targetMember = channel.members.get(targetUserId);

    if (!targetMember) {
      return interaction.reply({ content: 'Seçilen kullanıcı şu an bu odada değil.', ephemeral: true });
    }
    if (targetMember.id === member.id) {
      return interaction.reply({ content: 'Kendini odadan atamazsın!', ephemeral: true });
    }

    try {
      // Bağlantısını kes ve odaya tekrar girmesini engelle
      await targetMember.voice.disconnect('Oda sahibi tarafından atıldı');
      await channel.permissionOverwrites.edit(targetMember.id, { Connect: false });

      return interaction.reply({
        content: `👢 <@${targetMember.id}> odadan atıldı ve tekrar girmesi engellendi!`,
        ephemeral: true,
      });
    } catch (err) {
      return interaction.reply({ content: `Hata: ${err.message}`, ephemeral: true });
    }
  }

  // Transfer Select Submit
  if (interaction.isUserSelectMenu() && customId === 'tv_select_transfer') {
    const targetUserId = interaction.values[0];
    const targetMember = channel.members.get(targetUserId);

    if (!targetMember) {
      return interaction.reply({ content: 'Seçilen kullanıcı şu an bu odada değil.', ephemeral: true });
    }
    if (targetMember.id === member.id) {
      return interaction.reply({ content: 'Oda zaten senin!', ephemeral: true });
    }

    await updateTempChannelOwner(channel.id, targetMember.id);
    await channel.permissionOverwrites.edit(targetMember.id, {
      MoveMembers: true,
      MuteMembers: true,
    });

    await channel.send({
      content: `🎉 Oda sahipliği <@${member.id}> tarafından <@${targetMember.id}> kullanıcısına devredildi!`,
    });

    return interaction.reply({
      content: `👑 Oda sahipliğini başarıyla <@${targetMember.id}> kullanıcısına devrettin.`,
      ephemeral: true,
    });
  }

  return false;
}

module.exports = {
  buildTempVoicePanel,
  handleTempVoiceUpdate,
  handleTempVoiceInteraction,
  handleTempVoiceSubmission,
};
