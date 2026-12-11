const Discord = require('discord.js');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = Discord;
const { getAutoRoleSettings } = require('../db');

function replacePlaceholders(text, member, role) {
  if (!text) return '';
  return text
    .replace(/<kullanıcıetiket>/gi, `<@${member.id}>`)
    .replace(/<kullanıcı>/gi, `<@${member.id}>`)
    .replace(/<kullanıcıadı>/gi, member.user.username)
    .replace(/<roletiket>/gi, role ? `<@&${role.id}>` : '@rol')
    .replace(/<roladı>/gi, role ? role.name : 'Rol')
    .replace(/<sunucuadı>/gi, member.guild.name)
    .replace(/<üyesayısı>/gi, String(member.guild.memberCount));
}

function buildActionRowButton(settings, member, role) {
  if (settings.hasButton === false || (!settings.buttonText && !settings.buttonEmoji)) {
    return null;
  }

  const button = new ButtonBuilder()
    .setLabel(replacePlaceholders(settings.buttonText || 'Aramıza Hoş Geldin!', member, role));

  if (settings.buttonType === 'LINK' && settings.buttonUrl) {
    button.setStyle(ButtonStyle.Link).setURL(settings.buttonUrl);
  } else {
    const buttonStyleMap = {
      PRIMARY: ButtonStyle.Primary,
      SECONDARY: ButtonStyle.Secondary,
      SUCCESS: ButtonStyle.Success,
      DANGER: ButtonStyle.Danger,
    };
    const chosenStyle = buttonStyleMap[settings.buttonStyle] || ButtonStyle.Primary;
    button.setStyle(chosenStyle).setCustomId(`otorol_greet_${member.id}`);
  }

  if (settings.buttonEmoji) {
    try {
      button.setEmoji(settings.buttonEmoji);
    } catch {}
  }

  return new ActionRowBuilder().addComponents(button);
}

module.exports = {
  name: 'guildMemberAdd',
  once: false,
  async execute(member, client) {
    if (!member) return;

    // Partial üye kontrolü ve fetch
    if (member.partial) {
      try {
        await member.fetch();
      } catch (fetchErr) {
        console.warn('⚠️ [Otorol] Üye partial bilgisi fetch edilirken uyarı:', fetchErr.message);
      }
    }

    if (!member.guild) return;

    const userTag = member.user ? `${member.user.username}#${member.user.discriminator || '0'}` : member.id;
    console.log(`📥 [guildMemberAdd] Sunucuya yeni üye katıldı: ${userTag} (${member.id}) | Sunucu: ${member.guild.name} (${member.guild.id})`);

    try {
      const settings = await getAutoRoleSettings(member.guild.id);
      if (!settings) {
        console.log(`ℹ️ [Otorol] ${member.guild.name} için veritabanında ayar kaydı bulunamadı.`);
        return;
      }

      if (!settings.enabled) {
        console.log(`ℹ️ [Otorol] ${member.guild.name} için Otorol sistemi DEVRE DIŞI (enabled = false).`);
        return;
      }

      if (!settings.roleId) {
        console.warn(`⚠️ [Otorol] ${member.guild.name} için atanacak rol seçilmemiş (roleId boş).`);
        return;
      }

      // 1. Rolü bul (önce önbellekten, yoksa Discord API'den fetch ile)
      let role = member.guild.roles.cache.get(settings.roleId);
      if (!role) {
        try {
          role = await member.guild.roles.fetch(settings.roleId);
        } catch {}
      }

      if (!role) {
        console.warn(`⚠️ [Otorol] Sunucuda (${member.guild.name}) rol ID'si (${settings.roleId}) bulunamadı.`);
        return;
      }

      // Botun yetkisini kontrol et
      let botMember = member.guild.members.me;
      if (!botMember) {
        try {
          botMember = await member.guild.members.fetchMe();
        } catch {}
      }

      if (!botMember || !botMember.permissions.has('ManageRoles')) {
        console.warn(`⚠️ [Otorol] Botun '${member.guild.name}' sunucusunda Rolleri Yönet (ManageRoles) yetkisi yok!`);
        return;
      }

      if (role.position >= botMember.roles.highest.position) {
        console.warn(`⚠️ [Otorol] @${role.name} rolünün pozisyonu (${role.position}) botun en yüksek rolünden (${botMember.roles.highest.position}) yukarıda veya eşit! Rol hiyerarşisinde botun rolünü daha yukarı taşıyın.`);
        return;
      }

      // Rolü ata
      await member.roles.add(role);
      console.log(`✅ [Otorol] @${role.name} rolü başarıyla ${userTag} kullanıcısına atandı (${member.guild.name})`);

      // 2. Eğer mesaj gönderme aktif değilse bitir
      if (!settings.sendMessage || !settings.channelId) {
        console.log(`ℹ️ [Otorol] Bilgilendirme mesajı kapalı veya kanal seçilmemiş.`);
        return;
      }

      let channel = member.guild.channels.cache.get(settings.channelId);
      if (!channel) {
        try {
          channel = await member.guild.channels.fetch(settings.channelId);
        } catch {}
      }

      if (!channel || !channel.isTextBased()) {
        console.warn(`⚠️ [Otorol] Mesaj kanalı (${settings.channelId}) bulunamadı veya metin kanalı değil.`);
        return;
      }

      // 3. Mesaj Türüne göre gönder
      const messageType = settings.messageType || 'EMBED';
      const outsideText = settings.outsideText
        ? replacePlaceholders(settings.outsideText, member, role)
        : null;

      // Container veya Embed içindeki rol ve kullanıcı etiketlerinin bildirim (ping) atmasını engelle
      const allowedMentions = {
        parse: [], // @everyone, @here ve rolleri tamamen engelle
        roles: [], // Kesinlikle rollere ping gitmesin
        users: outsideText && outsideText.includes(member.id) ? [member.id] : [], // Sadece dış metinde özellikle kullanıcı etiketi varsa o kullanıcıya ping gitsin, kutu içi pinglemesin
      };

      if (messageType === 'NORMAL') {
        // --- 1. NORMAL DÜZ METİN MESAJI ---
        const rawContent = replacePlaceholders(
          settings.normalContent || '<kullanıcıetiket> sunucuya katıldı ve <roletiket> rolü verildi! 🎉',
          member,
          role
        );
        const content = rawContent.replace(/^\s*---\s*$/gm, '──────────────────────────────');
        await channel.send({ content, allowedMentions });

      } else if (messageType === 'EMBED') {
        // --- 2. ZENGİN EMBED MESAJI ---
        const hex = (settings.embedColor || '#5865F2').replace('#', '');
        const color = parseInt(hex, 16) || 0x5865f2;

        const rawDesc = replacePlaceholders(
          settings.embedDescription ||
            '<kullanıcıetiket> sunucumuza hoş geldin! Sana <roletiket> rolü başarıyla tanımlandı.\n\nSeninle birlikte **<üyesayısı>** kişi olduk!',
          member,
          role
        );
        const description = rawDesc.replace(/^\s*---\s*$/gm, '──────────────────────────────');

        const embed = new EmbedBuilder()
          .setColor(color)
          .setTitle(replacePlaceholders(settings.embedTitle || '🎉 Otomatik Rol Verildi!', member, role))
          .setDescription(description)
          .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
          .setFooter({
            text: replacePlaceholders(settings.embedFooter || 'Midnight Otorol Sistemi', member, role),
            iconURL: member.guild.iconURL({ dynamic: true }) || undefined,
          })
          .setTimestamp();

        const actionRow = buildActionRowButton(settings, member, role);
        const components = actionRow ? [actionRow] : [];

        await channel.send({
          content: outsideText || undefined,
          embeds: [embed],
          components,
          allowedMentions,
        });

      } else if (messageType === 'CONTAINER') {
        // --- 3. MESSAGE COMPONENTS CONTAINER (COMPONENTS V2) MESAJI ---
        const hex = (settings.embedColor || '#5865F2').replace('#', '');
        const color = parseInt(hex, 16) || 0x5865f2;

        const containerTitle = replacePlaceholders(
          settings.containerTitle || '📦 Yeni Üye Katıldı & Rol Tanımlandı',
          member,
          role
        );

        const rawText = replacePlaceholders(
          settings.containerText ||
            'Discord.js Components V2 mimarisiyle hazırlanan ContainerBuilder kutusu.\n---\n• **Kullanıcı:** <kullanıcıetiket>\n• **Verilen Rol:** <roletiket>\n---\n• **Toplam Üye:** **<üyesayısı>** kişi olduk!',
          member,
          role
        );

        const containerSubText = settings.containerSubText
          ? replacePlaceholders(settings.containerSubText, member, role)
          : null;

        const actionRow = buildActionRowButton(settings, member, role);

        let sent = false;

        // 1. DENE: Resmi discord.js Components V2 (ContainerBuilder + SeparatorBuilder)
        if (typeof ContainerBuilder !== 'undefined' && typeof SeparatorBuilder !== 'undefined') {
          try {
            const container = new ContainerBuilder().setAccentColor(color);

            // Başlık (# TextDisplayBuilder)
            if (containerTitle) {
              if (typeof TextDisplayBuilder !== 'undefined') {
                container.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(`# ${containerTitle}`)
                );
              }
              container.addSeparatorComponents(
                new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
              );
            }

            // Metin içindeki '---' satırlarını gerçek SeparatorBuilder nesnelerine dönüştür
            const parts = rawText.split(/^\s*---\s*$/gm);
            parts.forEach((part, idx) => {
              const trimmed = part.trim();
              if (trimmed && typeof TextDisplayBuilder !== 'undefined') {
                container.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(trimmed)
                );
              }
              if (idx < parts.length - 1) {
                // SeparatorBuilder constructor(data?: Partial<APISeparatorComponent>)
                container.addSeparatorComponents(
                  new SeparatorBuilder({
                    divider: true,
                    spacing: SeparatorSpacingSize?.Small ?? 1,
                  })
                );
              }
            });

            // Alt metin (Sub-TextDisplay)
            if (containerSubText && typeof TextDisplayBuilder !== 'undefined') {
              container.addSeparatorComponents(
                new SeparatorBuilder({ divider: false, spacing: SeparatorSpacingSize?.Small ?? 1 })
              );
              container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(containerSubText)
              );
            }

            // Aksiyon Butonu
            if (actionRow) {
              container.addActionRowComponents(actionRow);
            }

            // IS_COMPONENTS_V2 bayrağında legacy 'content' alanı Discord API tarafından kesinlikle yasaklanmıştır.
            let rootComponents = [container];
            if (outsideText && typeof TextDisplayBuilder !== 'undefined') {
              rootComponents = [new TextDisplayBuilder().setContent(outsideText), container];
            }

            try {
              await channel.send({
                components: rootComponents,
                flags: MessageFlags?.IsComponentsV2 ?? 32768,
                allowedMentions,
              });
              sent = true;
            } catch (rootSendErr) {
              if (rootComponents.length > 1) {
                await channel.send({
                  components: [container],
                  flags: MessageFlags?.IsComponentsV2 ?? 32768,
                  allowedMentions,
                });
                sent = true;
              } else {
                throw rootSendErr;
              }
            }
          } catch (v2Err) {
            console.warn('⚠️ [Otorol] Components V2 ContainerBuilder denenirken uyarı, yedek düzene geçiliyor:', v2Err.message);
          }
        }

        // 2. YEDEK DÜZEN: Components V2 desteklenmediğinde zarif Embed formatı
        if (!sent) {
          const formattedDescription = rawText.replace(/^\s*---\s*$/gm, '──────────────────────────────');

          const containerEmbed = new EmbedBuilder()
            .setColor(color)
            .setTitle(containerTitle)
            .setDescription(formattedDescription);

          if (containerSubText) {
            containerEmbed.setFooter({
              text: containerSubText.replace(/^\*/, '').replace(/\*$/, ''),
            });
          }

          const messagePayload = {
            embeds: [containerEmbed],
            allowedMentions,
          };

          if (outsideText) {
            messagePayload.content = outsideText;
          }

          if (actionRow) {
            messagePayload.components = [actionRow];
          }

          await channel.send(messagePayload);
        }
      }

    } catch (err) {
      console.error(`❌ [Otorol] Hata meydana geldi (${member.guild.name}):`, err);
    }
  },
};
