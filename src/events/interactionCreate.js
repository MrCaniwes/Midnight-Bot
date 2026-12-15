const {
  EmbedBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = require('discord.js');
const {
  getRegisterSettings,
  incrementStaffRegisterStat,
  getStaffRegisterStat,
  getButtonRolePanel,
  getUserCustomRole,
  saveUserCustomRole,
  getCaptchaSettings,
} = require('../db');
const { startMemberCaptcha } = require('../captcha');
const {
  destroyQueue,
  getNowPlaying,
  getQueue,
  pause,
  resume,
  setLoop,
  skip,
} = require('../music');
const { handleShopInteraction, handleMarriageInteraction } = require('../economy');
const {
  handleTicketCreate,
  handleTicketClose,
  handleTicketTranscript,
  handleTicketAlert,
} = require('../tickets');
const { handleTempVoiceInteraction, handleTempVoiceSubmission } = require('../tempvoice');
const { handleGiveawayJoin } = require('../giveaways');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  console.warn('emojiler.json yüklenemedi:', e.message);
}

module.exports = {
  name: Events.InteractionCreate,

  async execute(interaction, client) {
    // 1. Müzik Buton Etkileşimleri
    if (interaction.isButton() && interaction.customId.startsWith('music_')) {
      const warnEmoji = emojis.warningblurple || '⚠️';
      const doneEmoji = emojis.done2blurple || '✅';
      const userEmoji = emojis.humanblurple || '👤';
      const listEmoji = emojis.listblurple || '📋';
      const leaveEmoji = emojis.leaveblurple || '🚪';

      const memberVoice = interaction.member?.voice?.channel;
      if (!memberVoice) {
        const errEmbed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({ name: 'İşlem Başarısız' })
          .setDescription(`> ${warnEmoji} **Durum:** \`Müziği kontrol edebilmek için bir ses kanalında olmalısın.\``)
          .setFooter({ text: `İsteyen: ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
          .setTimestamp();
        return interaction.reply({ embeds: [errEmbed], flags: MessageFlags.Ephemeral });
      }

      const queue = getQueue(interaction.guildId);
      if (!queue || !queue.current || memberVoice.id !== queue.channelId) {
        const errEmbed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({ name: 'İşlem Başarısız' })
          .setDescription(`> ${warnEmoji} **Durum:** \`Bot ile aynı ses kanalında olmalısın.\``)
          .setFooter({ text: `İsteyen: ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
          .setTimestamp();
        return interaction.reply({ embeds: [errEmbed], flags: MessageFlags.Ephemeral });
      }

      const action = interaction.customId;

      if (action === 'music_pause_resume') {
        const isPaused = pause(interaction.guildId);
        if (isPaused) {
          const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setAuthor({ name: 'Müzik Duraklatıldı' })
            .setDescription(`> ${warnEmoji} **Durum:** \`Müzik duraklatıldı. Devam ettirmek için tekrar butona basabilirsiniz.\``)
            .setFooter({ text: `İsteyen: ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();
          return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } else {
          resume(interaction.guildId);
          const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setAuthor({ name: 'Müzik Devam Ediyor' })
            .setDescription(`> ${doneEmoji} **Durum:** \`Şarkı kaldığı yerden çalmaya devam ediyor.\``)
            .setFooter({ text: `İsteyen: ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();
          return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
      }

      if (action === 'music_skip') {
        const skipped = skip(interaction.guildId);
        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({ name: skipped ? 'Şarkı Atlandı' : 'İşlem Başarısız' })
          .setDescription(
            skipped
              ? `> ${doneEmoji} **Durum:** \`Şarkı atlandı, sıradaki parçaya geçiliyor...\``
              : `> ${warnEmoji} **Durum:** \`Atlanabilecek başka şarkı bulunmuyor.\``
          )
          .setFooter({ text: `İsteyen: ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
          .setTimestamp();
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      if (action === 'music_loop') {
        const nowPlaying = getNowPlaying(interaction.guildId);
        const currentMode = nowPlaying?.loopMode || 'off';
        const nextMode = currentMode === 'off' ? 'track' : currentMode === 'track' ? 'queue' : 'off';
        setLoop(interaction.guildId, nextMode);

        const modeNames = {
          track: 'Tek Şarkı Tekrarı',
          queue: 'Tüm Kuyruk Tekrarı',
          off: 'Kapalı',
        };

        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({ name: 'Döngü Modu Güncellendi' })
          .setDescription(`> ${doneEmoji} **Yeni Mod:** \`${modeNames[nextMode]}\`\n> ${doneEmoji} **Durum:** \`Döngü modu başarıyla değiştirildi.\``)
          .setFooter({ text: `İsteyen: ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
          .setTimestamp();
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      if (action === 'music_queue') {
        const lines = [
          `### ${doneEmoji} Şimdi Çalıyor`,
          `> [**${queue.current.title}**](${queue.current.url || 'https://www.youtube.com'})`,
          `> ${userEmoji} **İsteyen:** ${queue.current.requestedBy ? `<@${queue.current.requestedBy.id}>` : '`Bilinmiyor`'}`,
          '',
          `### ${listEmoji} Sıradaki Şarkılar (\`${queue.tracks.length}\`)`,
        ];

        if (queue.tracks.length === 0) {
          lines.push('> `Sırada bekleyen başka şarkı yok.`');
        } else {
          queue.tracks.slice(0, 5).forEach((t, i) => {
            lines.push(`> **${i + 1}.** [${t.title}](${t.url || 'https://www.youtube.com'}) • \`${t.duration || 'Bilinmiyor'}\``);
          });
          if (queue.tracks.length > 5) {
            lines.push(`> \`... ve ${queue.tracks.length - 5} şarkı daha var.\``);
          }
        }

        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({ name: 'Hızlı Kuyruk Listesi' })
          .setTitle(`${listEmoji} Mevcut Şarkı Listesi`)
          .setDescription(lines.join('\n'))
          .setFooter({ text: `İsteyen: ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
          .setTimestamp();
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      if (action === 'music_stop') {
        destroyQueue(interaction.guildId);
        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({ name: 'Müzik Durduruldu' })
          .setDescription(`> ${userEmoji} **Durduran:** <@${interaction.user.id}>\n> ${leaveEmoji} **Durum:** \`Müzik durduruldu, kuyruk temizlendi ve kanaldan ayrılındı.\``)
          .setFooter({ text: `İsteyen: ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
          .setTimestamp();
        return interaction.reply({ embeds: [embed] });
      }

      return;
    }

    // 1.5 Otorol Karşılama Butonu Etkileşimi
    if (interaction.isButton() && interaction.customId.startsWith('otorol_greet_')) {
      return interaction.reply({
        content: `👋 Hoş geldin dileğiniz iletildi, teşekkürler!`,
        flags: MessageFlags.Ephemeral,
      });
    }

    // 1.6 Kayıt Sistemi Butonları (Erkek, Kız, Normal Kayıt)
    if (interaction.isButton() && interaction.customId.startsWith('reg_btn_')) {
      const parts = interaction.customId.split('_'); // ['reg', 'btn', 'male'|'female'|'normal', '123456...']
      const gender = parts[2];
      const targetId = parts[3];

      const settings = await getRegisterSettings(interaction.guildId);
      const isStaff = (settings?.staffRoleId && interaction.member.roles.cache.has(settings.staffRoleId)) ||
        interaction.member.permissions.has(PermissionsBitField.Flags.Administrator) ||
        interaction.member.permissions.has(PermissionsBitField.Flags.ManageRoles);

      if (!isStaff) {
        return interaction.reply({
          content: '❌ Bu işlemi sadece kayıt yetkilileri gerçekleştirebilir!',
          flags: MessageFlags.Ephemeral,
        });
      }

      const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
      if (!targetMember) {
        return interaction.reply({
          content: '❌ Kullanıcı sunucudan ayrılmış veya bulunamadı!',
          flags: MessageFlags.Ephemeral,
        });
      }

      const genderTitle = gender === 'male' ? 'Erkek Kayıt' : gender === 'female' ? 'Kız Kayıt' : 'Normal Kayıt';
      const modal = new ModalBuilder()
        .setCustomId(`reg_modal_${gender}_${targetId}`)
        .setTitle(`${genderTitle}: ${targetMember.user.username.slice(0, 15)}`);

      const nameInput = new TextInputBuilder()
        .setCustomId('reg_name')
        .setLabel('Kullanıcının İsmi')
        .setPlaceholder('Örn: Mehmet')
        .setStyle(TextInputStyle.Short)
        .setMinLength(1)
        .setMaxLength(25)
        .setRequired(true);

      const ageInput = new TextInputBuilder()
        .setCustomId('reg_age')
        .setLabel(settings?.ageRequired ? 'Yaşı (Zorunlu)' : 'Yaşı (İsteğe Bağlı)')
        .setPlaceholder('Örn: 18')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(3)
        .setRequired(Boolean(settings?.ageRequired));

      modal.addComponents(
        new ActionRowBuilder().addComponents(nameInput),
        new ActionRowBuilder().addComponents(ageInput)
      );

      return interaction.showModal(modal);
    }

    // 1.7 Kayıt İsim Değiştir Butonu
    if (interaction.isButton() && interaction.customId.startsWith('reg_rename_')) {
      const targetId = interaction.customId.replace('reg_rename_', '');
      const settings = await getRegisterSettings(interaction.guildId);
      const isStaff = (settings?.staffRoleId && interaction.member.roles.cache.has(settings.staffRoleId)) ||
        interaction.member.permissions.has(PermissionsBitField.Flags.Administrator) ||
        interaction.member.permissions.has(PermissionsBitField.Flags.ManageRoles);

      if (!isStaff) {
        return interaction.reply({
          content: '❌ Bu işlemi sadece kayıt yetkilileri gerçekleştirebilir!',
          flags: MessageFlags.Ephemeral,
        });
      }

      const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
      if (!targetMember) {
        return interaction.reply({
          content: '❌ Kullanıcı bulunamadı veya sunucudan ayrılmış!',
          flags: MessageFlags.Ephemeral,
        });
      }

      const modal = new ModalBuilder()
        .setCustomId(`reg_rename_modal_${targetId}`)
        .setTitle(`İsim Değiştir: ${targetMember.user.username.slice(0, 15)}`);

      const nameInput = new TextInputBuilder()
        .setCustomId('new_name')
        .setLabel('Yeni İsim')
        .setPlaceholder('Örn: Ahmet | 20')
        .setStyle(TextInputStyle.Short)
        .setMinLength(1)
        .setMaxLength(32)
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(nameInput));
      return interaction.showModal(modal);
    }

    // 1.8 Kayıtsız Ver Butonu
    if (interaction.isButton() && interaction.customId.startsWith('reg_unreg_')) {
      const targetId = interaction.customId.replace('reg_unreg_', '');
      const settings = await getRegisterSettings(interaction.guildId);
      const isStaff = (settings?.staffRoleId && interaction.member.roles.cache.has(settings.staffRoleId)) ||
        interaction.member.permissions.has(PermissionsBitField.Flags.Administrator) ||
        interaction.member.permissions.has(PermissionsBitField.Flags.ManageRoles);

      if (!isStaff) {
        return interaction.reply({
          content: '❌ Bu işlemi sadece kayıt yetkilileri gerçekleştirebilir!',
          flags: MessageFlags.Ephemeral,
        });
      }

      const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
      if (!targetMember) {
        return interaction.reply({
          content: '❌ Kullanıcı bulunamadı veya sunucudan ayrılmış!',
          flags: MessageFlags.Ephemeral,
        });
      }

      try {
        const rolesToRemove = [settings?.maleRoleId, settings?.femaleRoleId, settings?.registeredRoleId].filter(Boolean);
        if (rolesToRemove.length > 0) {
          await targetMember.roles.remove(rolesToRemove).catch(() => null);
        }
        if (settings?.unregisteredRoleId) {
          await targetMember.roles.add(settings.unregisteredRoleId).catch(() => null);
        }
        return interaction.reply({
          content: `✅ <@${targetId}> başarıyla kayıtsıza atıldı.`,
          flags: MessageFlags.Ephemeral,
        });
      } catch (err) {
        return interaction.reply({
          content: `❌ İşlem başarısız: ${err.message}`,
          flags: MessageFlags.Ephemeral,
        });
      }
    }

    // 1.9 Kayıt Modalı Gönderimi (Modal Submit)
    if (interaction.isModalSubmit() && interaction.customId.startsWith('reg_modal_')) {
      const parts = interaction.customId.split('_'); // ['reg', 'modal', 'male'|'female'|'normal', '12345...']
      const gender = parts[2];
      const targetId = parts[3];

      const name = interaction.fields.getTextInputValue('reg_name').trim();
      const age = interaction.fields.getTextInputValue('reg_age')?.trim() || '';

      const settings = await getRegisterSettings(interaction.guildId);
      const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
      if (!targetMember) {
        return interaction.reply({
          content: '❌ Kayıt edilmek istenen kullanıcı sunucudan ayrılmış!',
          flags: MessageFlags.Ephemeral,
        });
      }

      // 1. İsim Formatı
      let newNick = name;
      if (settings?.autoRename !== false) {
        const format = settings?.nameFormat || '{isim} | {yaş}';
        if (age) {
          newNick = format.replace('{isim}', name).replace('{yaş}', age);
        } else {
          newNick = format.includes('{yaş}') ? name : format.replace('{isim}', name);
        }
        newNick = newNick.slice(0, 32);
        await targetMember.setNickname(newNick).catch((e) => {
          console.warn('[Kayıt] İsim güncellenemedi:', e.message);
        });
      }

      // 2. Rolleri Tanımla
      let chosenRoleId = null;
      if (gender === 'male') chosenRoleId = settings?.maleRoleId;
      else if (gender === 'female') chosenRoleId = settings?.femaleRoleId;
      else chosenRoleId = settings?.registeredRoleId;

      // Kayıtsız rolünü al
      if (settings?.unregisteredRoleId) {
        await targetMember.roles.remove(settings.unregisteredRoleId).catch(() => null);
      }
      // Kayıtlı rolünü ver
      if (chosenRoleId) {
        await targetMember.roles.add(chosenRoleId).catch(() => null);
      }
      // Eğer normal kayıtlı rolü ayrı tanımlıysa ve erkek/kız ile birlikte verilmesi isteniyorsa
      if (settings?.registeredRoleId && settings.registeredRoleId !== chosenRoleId) {
        await targetMember.roles.add(settings.registeredRoleId).catch(() => null);
      }

      // 3. Yetkili İstatistiğini Güncelle
      await incrementStaffRegisterStat(interaction.guildId, interaction.user.id, gender);
      const stat = await getStaffRegisterStat(interaction.guildId, interaction.user.id);
      const genderText = gender === 'male' ? 'Erkek' : gender === 'female' ? 'Kız' : 'Normal';
      const countForGender = gender === 'male' ? stat.maleCount : gender === 'female' ? stat.femaleCount : stat.totalCount;

      // 4. Kayıt Yapıldı Yanıt Kartı (Görsel 2 - Components V2 Container)
      const cleanSuccessColor = (settings?.successColor || '#10B981').replace('#', '');
      const successColorInt = parseInt(cleanSuccessColor, 16) || 0x10B981;
      const successTitle = (settings?.successTitle || 'Kayıt Yapıldı!')
        .replace(/{sunucuadı}/gi, interaction.guild.name)
        .replace(/{sunucuadi}/gi, interaction.guild.name);
      const targetAvatarUrl = targetMember.user.displayAvatarURL({ dynamic: true, size: 256 });
      const roleMentionText = chosenRoleId ? `<@&${chosenRoleId}>` : '`Tanımsız`';
      const successBody = `• **Kayıt Edilen:** <@${targetId}>\n• **Kayıt Eden:** <@${interaction.user.id}>\n• **Verilen Roller:** ${roleMentionText}\n• **Yeni İsim:** \`${newNick}\`\n• **Kayıt Türü:** \`${genderText}\``;
      const footerInfo = `${interaction.user.username} • ${genderText} kayıt sayın: ${countForGender}`;

      const controlButtons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`reg_rename_${targetId}`)
          .setLabel('İsim Değiştir')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('✏️'),
        new ButtonBuilder()
          .setCustomId(`reg_unreg_${targetId}`)
          .setLabel('Kayıtsız Ver')
          .setStyle(ButtonStyle.Danger)
          .setEmoji('🚫')
      );

      let repliedWithContainer = false;
      if (typeof ContainerBuilder !== 'undefined' && typeof SeparatorBuilder !== 'undefined') {
        try {
          const successContainer = new ContainerBuilder().setAccentColor(successColorInt);

          if (typeof TextDisplayBuilder !== 'undefined') {
            successContainer.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`### ${successTitle}\n\n${successBody}`)
            );
          }

          // Ayırıcı Çizgi
          successContainer.addSeparatorComponents(
            new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
          );

          // Kontrol butonları doğrudan container içine
          successContainer.addActionRowComponents(controlButtons);

          // Alt Bilgi
          if (footerInfo && typeof TextDisplayBuilder !== 'undefined') {
            successContainer.addSeparatorComponents(
              new SeparatorBuilder({ divider: false, spacing: SeparatorSpacingSize?.Small ?? 1 })
            );
            successContainer.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(footerInfo)
            );
          }

          await interaction.reply({
            components: [successContainer],
            flags: MessageFlags?.IsComponentsV2 ?? 32768,
          });
          repliedWithContainer = true;
        } catch (contErr) {
          console.warn('⚠️ [Kayıt] interaction.reply Components V2 hatası, fallback Embed deneniyor:', contErr.message);
        }
      }

      if (!repliedWithContainer) {
        const successEmbed = new EmbedBuilder()
          .setColor(successColorInt)
          .setTitle(successTitle)
          .setDescription(successBody)
          .setThumbnail(targetAvatarUrl)
          .setFooter({ text: footerInfo })
          .setTimestamp();

        await interaction.reply({
          embeds: [successEmbed],
          components: [controlButtons],
        });
      }

      // 5. Genel Sohbete Duyuru (Görsel 3 - Components V2 Container)
      if (settings?.chatChannelId) {
        const chatChannel = interaction.guild.channels.cache.get(settings.chatChannelId) ||
          (await interaction.guild.channels.fetch(settings.chatChannelId).catch(() => null));

        if (chatChannel && chatChannel.isTextBased()) {
          let chatDesc = settings.chatWelcomeText ||
            '{kullanıcı} aramıza {roller} rolleriyle katıldı.\n\n• **Kaydı Gerçekleştiren Yetkili:** {yetkili}\n• **Aramıza Hoş Geldin:** {kullanıcı}';

          const roleMention = chosenRoleId ? `<@&${chosenRoleId}>` : 'Üye';
          chatDesc = chatDesc
            .replace(/{kullanıcı}/gi, `<@${targetId}>`)
            .replace(/{kullanici}/gi, `<@${targetId}>`)
            .replace(/{kullanıcıadı}/gi, targetMember.user.username)
            .replace(/{kullaniciadi}/gi, targetMember.user.username)
            .replace(/{roller}/gi, roleMention)
            .replace(/{yetkili}/gi, `<@${interaction.user.id}>`)
            .replace(/{sunucuadı}/gi, interaction.guild.name)
            .replace(/{sunucuadi}/gi, interaction.guild.name);

          const chatCleanColor = (settings.chatWelcomeColor || '#8B5CF6').replace('#', '');
          const chatColorInt = parseInt(chatCleanColor, 16) || 0x8B5CF6;
          const chatTitle = (settings.chatWelcomeTitle || 'Kayıt Yapıldı!')
            .replace(/{sunucuadı}/gi, interaction.guild.name)
            .replace(/{sunucuadi}/gi, interaction.guild.name);
          const chatFooter = (settings.chatWelcomeFooter || 'Midnight Kayıt Sistemi')
            .replace(/{sunucuadı}/gi, interaction.guild.name)
            .replace(/{sunucuadi}/gi, interaction.guild.name);

          let chatSentWithContainer = false;
          if (typeof ContainerBuilder !== 'undefined' && typeof SeparatorBuilder !== 'undefined') {
            try {
              const chatContainer = new ContainerBuilder().setAccentColor(chatColorInt);

              if (typeof TextDisplayBuilder !== 'undefined') {
                chatContainer.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(`### ${chatTitle}\n\n${chatDesc}`)
                );
              }

              if (chatFooter && typeof TextDisplayBuilder !== 'undefined') {
                chatContainer.addSeparatorComponents(
                  new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
                );
                chatContainer.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(chatFooter)
                );
              }

              await chatChannel.send({
                components: [chatContainer],
                flags: MessageFlags?.IsComponentsV2 ?? 32768,
                allowedMentions: { users: [targetId] },
              });
              chatSentWithContainer = true;
            } catch (contErr) {
              console.warn('⚠️ [Kayıt Sohbet] Container gönderim hatası, fallback Embed:', contErr.message);
            }
          }

          if (!chatSentWithContainer) {
            const chatEmbed = new EmbedBuilder()
              .setColor(chatColorInt)
              .setTitle(chatTitle)
              .setDescription(chatDesc)
              .setThumbnail(targetAvatarUrl)
              .setFooter({ text: chatFooter })
              .setTimestamp();

            await chatChannel.send({
              embeds: [chatEmbed],
              allowedMentions: { users: [targetId] },
            }).catch((err) => console.warn('[Kayıt Sohbet Duyuru Hatası]:', err.message));
          }
        }
      }

      return;
    }

    // 1.10 Kayıt İsim Değiştirme Modalı
    if (interaction.isModalSubmit() && interaction.customId.startsWith('reg_rename_modal_')) {
      const targetId = interaction.customId.replace('reg_rename_modal_', '');
      const newName = interaction.fields.getTextInputValue('new_name').trim();

      const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
      if (!targetMember) {
        return interaction.reply({
          content: '❌ Kullanıcı bulunamadı!',
          flags: MessageFlags.Ephemeral,
        });
      }

      await targetMember.setNickname(newName.slice(0, 32)).catch((e) => {
        return interaction.reply({
          content: `❌ İsim değiştirilemedi: ${e.message}`,
          flags: MessageFlags.Ephemeral,
        });
      });

      return interaction.reply({
        content: `✅ <@${targetId}> kullanıcısının ismi \`${newName}\` olarak güncellendi.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    // ----------------------------------------------------
    // 1.11 BUTON ROL: MOD 1 - TOGGLE ROL (TIKLA AL / TIKLA BIRAK)
    // ----------------------------------------------------
    if (interaction.isButton() && interaction.customId.startsWith('br_toggle_')) {
      const parts = interaction.customId.split('_');
      // Format: br_toggle_${panelId}_${roleId}
      const roleId = parts[parts.length - 1];

      if (!interaction.guild || !roleId) {
        return interaction.reply({
          content: '❌ Geçersiz buton parametresi.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const role = interaction.guild.roles.cache.get(roleId) ||
        (await interaction.guild.roles.fetch(roleId).catch(() => null));

      if (!role) {
        return interaction.reply({
          content: '❌ Bu rol artık sunucuda bulunmuyor.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const botMember = interaction.guild.members.me ||
        (await interaction.guild.members.fetchMe().catch(() => null));

      if (!botMember || !botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
        return interaction.reply({
          content: '❌ Botun `Rolleri Yönet` yetkisi bulunmuyor.',
          flags: MessageFlags.Ephemeral,
        });
      }

      if (role.position >= botMember.roles.highest.position) {
        return interaction.reply({
          content: '❌ Bu rol botun en yüksek rolünden daha üstte olduğu için yönetilemiyor.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const hasRole = interaction.member.roles.cache.has(role.id);

      try {
        if (hasRole) {
          await interaction.member.roles.remove(role);
          return interaction.reply({
            content: `❌ **${role.name}** (<@&${role.id}>) rolü üzerinizden alındı.`,
            flags: MessageFlags.Ephemeral,
          });
        } else {
          await interaction.member.roles.add(role);
          return interaction.reply({
            content: `✅ **${role.name}** (<@&${role.id}>) rolü üzerinize tanımlandı!`,
            flags: MessageFlags.Ephemeral,
          });
        }
      } catch (err) {
        console.error('Buton rol hatası:', err);
        return interaction.reply({
          content: `❌ Rol işlemi sırasında hata oluştu: ${err.message}`,
          flags: MessageFlags.Ephemeral,
        });
      }
    }

    // ----------------------------------------------------
    // 1.12 BUTON ROL: MOD 2 - ÖZEL ROL MODALINI AÇ
    // ----------------------------------------------------
    if (interaction.isButton() && interaction.customId.startsWith('br_modal_open_')) {
      const panelId = interaction.customId.replace('br_modal_open_', '');
      const panel = await getButtonRolePanel(panelId);

      if (!panel) {
        return interaction.reply({
          content: '❌ Bu rol paneli bulunamadı veya silinmiş.',
          flags: MessageFlags.Ephemeral,
        });
      }

      // Gerekli rol kontrolü (Örn: Seviye 50 veya Booster rolü)
      if (panel.requiredRoleId) {
        const hasRequired = interaction.member.roles.cache.has(panel.requiredRoleId);
        if (!hasRequired) {
          return interaction.reply({
            content: `❌ Bu butonu kullanabilmek için <@&${panel.requiredRoleId}> rolüne sahip olmalısınız!`,
            flags: MessageFlags.Ephemeral,
          });
        }
      }

      // Kullanıcının daha önce bu panelden oluşturduğu özel rol var mı?
      const existing = await getUserCustomRole(interaction.guildId, interaction.user.id, panel.id);

      const modal = new ModalBuilder()
        .setCustomId(`br_modal_submit_${panel.id}`)
        .setTitle((panel.modalTitle || 'Özel Rol Ayarları').slice(0, 45));

      const nameInput = new TextInputBuilder()
        .setCustomId('rolIsmi')
        .setLabel('Rol İsmi')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Rolünüzün adını girin (Örn: Efsane)')
        .setMaxLength(32)
        .setRequired(true);
      if (existing?.roleName) nameInput.setValue(existing.roleName);

      const color1Input = new TextInputBuilder()
        .setCustomId('renk1')
        .setLabel('1. Renk (Hex Kodu)')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Örn: #FF0000')
        .setMaxLength(7)
        .setRequired(true);
      if (existing?.primaryColor) color1Input.setValue(existing.primaryColor);

      const color2Input = new TextInputBuilder()
        .setCustomId('renk2')
        .setLabel('2. Renk (Opsiyonel)')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Gradyan için (Örn: #0000FF)')
        .setMaxLength(7)
        .setRequired(false);
      if (existing?.secondaryColor) color2Input.setValue(existing.secondaryColor);

      modal.addComponents(
        new ActionRowBuilder().addComponents(nameInput),
        new ActionRowBuilder().addComponents(color1Input),
        new ActionRowBuilder().addComponents(color2Input)
      );

      return interaction.showModal(modal);
    }

    // ----------------------------------------------------
    // 1.13 BUTON ROL: MOD 2 - ÖZEL ROL MODAL FORMU GÖNDERİLDİ
    // ----------------------------------------------------
    if (interaction.isModalSubmit() && interaction.customId.startsWith('br_modal_submit_')) {
      const panelId = interaction.customId.replace('br_modal_submit_', '');
      const panel = await getButtonRolePanel(panelId);

      const rolIsmi = interaction.fields.getTextInputValue('rolIsmi').trim();
      let renk1 = interaction.fields.getTextInputValue('renk1').trim();
      let renk2 = '';
      try {
        renk2 = interaction.fields.getTextInputValue('renk2').trim();
      } catch (e) {}

      // Hex kodu doğrulama
      const hexRegex = /^#([0-9A-F]{3}){1,2}$/i;

      if (!renk1.startsWith('#')) renk1 = '#' + renk1;
      if (!hexRegex.test(renk1)) {
        return interaction.reply({
          content: '❌ 1. Renk için girdiğiniz Hex kodu geçersiz. (Örn: #FF0000)',
          flags: MessageFlags.Ephemeral,
        });
      }

      if (renk2) {
        if (!renk2.startsWith('#')) renk2 = '#' + renk2;
        if (!hexRegex.test(renk2)) {
          return interaction.reply({
            content: '❌ 2. Renk için girdiğiniz Hex kodu geçersiz. Lütfen boş bırakın veya doğru formatta girin. (Örn: #0000FF)',
            flags: MessageFlags.Ephemeral,
          });
        }
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      // Discord'un yeni Rol Stili özelliğine uyumlu colors nesnesi
      const primaryInt = parseInt(renk1.replace('#', ''), 16);
      let rolRengiNesnesi = {
        primaryColor: primaryInt,
      };
      let stil = 'Katı (Solid)';
      let renklerMetni = renk1;

      if (renk2 && panel?.allowGradient !== false) {
        rolRengiNesnesi.secondaryColor = parseInt(renk2.replace('#', ''), 16);
        stil = 'Gradyan';
        renklerMetni += ` / ${renk2}`;
      }

      const botMember = interaction.guild.members.me ||
        (await interaction.guild.members.fetchMe().catch(() => null));

      if (!botMember || !botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
        return interaction.editReply({
          content: '❌ Botun `Rolleri Yönet` yetkisi bulunmuyor.',
        });
      }

      try {
        const existingRecord = await getUserCustomRole(interaction.guildId, interaction.user.id, panelId);
        let existingRole = null;

        if (existingRecord?.roleId) {
          existingRole = interaction.guild.roles.cache.get(existingRecord.roleId) ||
            (await interaction.guild.roles.fetch(existingRecord.roleId).catch(() => null));
        }

        if (existingRole) {
          // Zaten rolü var -> GÜNCELLE
          let appliedGradient = Boolean(renk2 && panel?.allowGradient !== false);
          try {
            await existingRole.edit({
              name: rolIsmi,
              colors: rolRengiNesnesi,
              reason: `Özel rol güncellemesi: ${interaction.user.tag}`,
            });
          } catch (gradErr) {
            // Sunucuda gradyan özelliği açık değilse katı renge geç
            appliedGradient = false;
            stil = 'Katı (Solid - Sunucuda gradyan rol özelliği aktif değil)';
            await existingRole.edit({
              name: rolIsmi,
              color: primaryInt,
              reason: `Özel rol güncellemesi: ${interaction.user.tag}`,
            });
          }

          if (!interaction.member.roles.cache.has(existingRole.id)) {
            await interaction.member.roles.add(existingRole).catch(() => {});
          }

          await saveUserCustomRole({
            guildId: interaction.guildId,
            userId: interaction.user.id,
            panelId,
            roleId: existingRole.id,
            roleName: rolIsmi,
            primaryColor: renk1,
            secondaryColor: appliedGradient ? renk2 : null,
          });

          const embed = new EmbedBuilder()
            .setColor(primaryInt)
            .setDescription(`✅ Özel rolünüz başarıyla güncellendi!\n**İsim:** ${rolIsmi}\n**Stil:** ${stil}\n**Renkler:** ${renklerMetni}`);

          return interaction.editReply({ embeds: [embed] });
        } else {
          // Yeni rol oluştur
          let hedefPozisyon = 1;
          if (panel?.baseRoleId) {
            const hedefRol = interaction.guild.roles.cache.get(panel.baseRoleId) ||
              (await interaction.guild.roles.fetch(panel.baseRoleId).catch(() => null));
            if (hedefRol) {
              hedefPozisyon = hedefRol.position + 1;
            }
          }
          if (hedefPozisyon === 1) {
            const botRole = botMember.roles.highest;
            hedefPozisyon = botRole.position > 0 ? botRole.position - 1 : 1;
          }

          let yeniRol = null;
          let appliedGradient = Boolean(renk2 && panel?.allowGradient !== false);

          try {
            yeniRol = await interaction.guild.roles.create({
              name: rolIsmi,
              colors: rolRengiNesnesi,
              permissions: [],
              reason: `Özel rol oluşturuldu: ${interaction.user.tag}`,
              mentionable: false,
            });
          } catch (gradErr) {
            // Gradyan özelliği sunucuda açık değilse katı renkle oluştur
            appliedGradient = false;
            stil = 'Katı (Solid - Sunucuda gradyan rol özelliği aktif değil)';
            yeniRol = await interaction.guild.roles.create({
              name: rolIsmi,
              color: primaryInt,
              permissions: [],
              reason: `Özel rol oluşturuldu: ${interaction.user.tag}`,
              mentionable: false,
            });
          }

          try {
            await yeniRol.setPosition(hedefPozisyon);
          } catch (posErr) {
            console.warn('Pozisyon ayarlanamadı:', posErr.message);
          }

          await interaction.member.roles.add(yeniRol).catch(() => {});

          await saveUserCustomRole({
            guildId: interaction.guildId,
            userId: interaction.user.id,
            panelId,
            roleId: yeniRol.id,
            roleName: rolIsmi,
            primaryColor: renk1,
            secondaryColor: appliedGradient ? renk2 : null,
          });

          const embed = new EmbedBuilder()
            .setColor(primaryInt)
            .setDescription(`✅ Size özel rol başarıyla oluşturuldu ve üstünüze verildi!\n**İsim:** ${rolIsmi}\n**Stil:** ${stil}\n**Renkler:** ${renklerMetni}`);

          return interaction.editReply({ embeds: [embed] });
        }
      } catch (err) {
        console.error('Özel rol oluşturma/güncelleme hatası:', err);
        return interaction.editReply({
          content: `❌ Rol işlemleri sırasında bir hata oluştu: ${err.message}. Botun yetkilerinin yeterli olduğundan emin olun.`,
        });
      }
    }

    // ----------------------------------------------------
    // 1.14 TİCKET SİSTEMİ ETKİLEŞİMLERİ (SELECT MENU & BUTONLAR)
    // ----------------------------------------------------
    // A) Kategori Seçim Menüsü -> Yeni Talep Kanalı Aç
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_select_category') {
      return handleTicketCreate(interaction, client);
    }

    // B) Talebi Kapat Butonu
    if (interaction.isButton() && interaction.customId.startsWith('ticket_close_')) {
      const caseId = interaction.customId.replace('ticket_close_', '');
      return handleTicketClose(interaction, client, caseId);
    }

    // C) Transkript Butonu
    if (interaction.isButton() && interaction.customId.startsWith('ticket_transcript_')) {
      const caseId = interaction.customId.replace('ticket_transcript_', '');
      return handleTicketTranscript(interaction, client, caseId);
    }

    // D) Yetkili Çağır Butonu
    if (interaction.isButton() && interaction.customId.startsWith('ticket_alert_')) {
      const caseId = interaction.customId.replace('ticket_alert_', '');
      return handleTicketAlert(interaction, client, caseId);
    }

    // E) Mağaza & Ekonomi Etkileşimleri
    if (
      (interaction.isButton() && (interaction.customId.startsWith('buy#') || interaction.customId.startsWith('shop_page_') || interaction.customId.startsWith('shop_buy_') || interaction.customId.startsWith('eco_buy#'))) ||
      (interaction.isStringSelectMenu() && (interaction.customId === 'kategori_secim' || interaction.customId.startsWith('shop_cat_') || interaction.customId.startsWith('eco_cat_')))
    ) {
      return handleShopInteraction(interaction, client);
    }

    // F) Evlilik Teklifi Butonları
    if (interaction.isButton() && interaction.customId.startsWith('marry_')) {
      return handleMarriageInteraction(interaction, client);
    }

    // G.5) Çekiliş (Giveaway) Katılım Butonu
    if (interaction.isButton() && interaction.customId.startsWith('gw_join#')) {
      return handleGiveawayJoin(interaction);
    }

    // G.6) Captcha "Ben Robot Değilim" Butonu (Resimli Kanal / DM modu)
    if (interaction.isButton() && interaction.customId.startsWith('captcha_start_')) {
      const settings = await getCaptchaSettings(interaction.guildId);
      if (!settings?.enabled || !settings?.verifiedRoleId) {
        return interaction.reply({
          content: '⚠️ Bu sunucuda doğrulama sistemi şu anda devre dışı.',
          flags: MessageFlags.Ephemeral,
        });
      }
      if (interaction.member?.roles?.cache?.has(settings.verifiedRoleId)) {
        return interaction.reply({
          content: '✅ Zaten doğrulanmışsınız!',
          flags: MessageFlags.Ephemeral,
        });
      }
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const result = await startMemberCaptcha(interaction.member, client, settings);
      if (!result.started) {
        return interaction.editReply({
          content: '❌ Doğrulama kodu gönderilemedi. Lütfen DM kutunuzu veya kanal izinlerini kontrol edin.',
        });
      }
      return interaction.editReply({
        content:
          result.mode === 'IMAGE_DM'
            ? '📩 Doğrulama görseli DM kutunuza gönderildi!'
            : '🛡️ Doğrulama görseli kanala gönderildi, lütfen görseldeki kodu yazın!',
      });
    }

    // H) Geçici Ses Odası (Temp Voice) Butonları, Modalları ve Menüleri
    if (interaction.customId && interaction.customId.startsWith('tv_')) {
      if (interaction.isButton()) {
        const handled = await handleTempVoiceInteraction(interaction, client);
        if (handled !== false) return;
      }
      if (interaction.isModalSubmit() || interaction.isUserSelectMenu()) {
        const handled = await handleTempVoiceSubmission(interaction, client);
        if (handled !== false) return;
      }
    }

    // 1.5 Autocomplete Etkileşimleri
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (command && typeof command.autocomplete === 'function') {
        try {
          await command.autocomplete(interaction);
        } catch (err) {
          console.error(`/${interaction.commandName} autocomplete hatası:`, err);
        }
      }
      return;
    }

    // 2. Slash Komut Etkileşimleri
    if (!interaction.isChatInputCommand()) {
      return;
    }

    const command = client.commands.get(interaction.commandName);

    if (!command) {
      if (interaction.guildId) {
        try {
          const { handleCustomSlashCommand } = require('../customCommands');
          const handled = await handleCustomSlashCommand(interaction);
          if (handled) return;
        } catch (customCmdErr) {
          console.error(`/${interaction.commandName} özel komut hatası:`, customCmdErr);
        }
      }
      await interaction.reply({
        content: 'Bu komut bulunamadı.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(`/${interaction.commandName} komut hatası:`, error);

      const response = {
        content: error.message || 'Komut çalıştırılırken beklenmeyen bir hata oluştu.',
        flags: MessageFlags.Ephemeral,
      };

      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(response);
      } else {
        await interaction.reply(response);
      }
    }
  },
};
