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
  AttachmentBuilder,
} = Discord;
const { getWelcomeSettings, getRegisterSettings, incrementGuildDailyStat } = require('../db');
const { sendModLog } = require('../modlog');
const { checkClanTag } = require('../clantag');
const { checkMemberJoinGuard } = require('../guard');
const { startMemberCaptcha } = require('../captcha');
const { renderWelcomeCardBuffer } = require('../welcomeCard');

function replacePlaceholders(text, member) {
  if (!text) return '';
  return text
    .replace(/<kullanıcıetiket>/gi, `<@${member.id}>`)
    .replace(/<kullanıcı>/gi, `<@${member.id}>`)
    .replace(/<kullanıcıadı>/gi, member.user?.username || member.displayName || 'Üye')
    .replace(/<sunucuadı>/gi, member.guild.name)
    .replace(/<üyesayısı>/gi, String(member.guild.memberCount));
}

function buildActionRowButton(settings, member) {
  if (settings.welcomeHasButton === false || (!settings.welcomeButtonText && !settings.welcomeButtonEmoji)) {
    return null;
  }

  const button = new ButtonBuilder()
    .setLabel(replacePlaceholders(settings.welcomeButtonText || 'Aramıza Hoş Geldin!', member));

  if (settings.welcomeButtonType === 'LINK' && settings.welcomeButtonUrl) {
    button.setStyle(ButtonStyle.Link).setURL(settings.welcomeButtonUrl);
  } else {
    const buttonStyleMap = {
      PRIMARY: ButtonStyle.Primary,
      SECONDARY: ButtonStyle.Secondary,
      SUCCESS: ButtonStyle.Success,
      DANGER: ButtonStyle.Danger,
    };
    const chosenStyle = buttonStyleMap[settings.welcomeButtonStyle] || ButtonStyle.Success;
    button.setStyle(chosenStyle).setCustomId(`welcome_greet_${member.id}`);
  }

  if (settings.welcomeButtonEmoji) {
    try {
      button.setEmoji(settings.welcomeButtonEmoji);
    } catch {}
  }

  return new ActionRowBuilder().addComponents(button);
}

module.exports = {
  name: 'guildMemberAdd',
  once: false,
  async execute(member, client) {
    if (!member) return;

    if (member.partial) {
      try {
        await member.fetch();
      } catch (fetchErr) {
        console.warn('⚠️ [Giriş] Üye partial bilgisi fetch edilirken uyarı:', fetchErr.message);
      }
    }

    if (!member.guild) return;

    if (!member.user?.bot) {
      incrementGuildDailyStat(member.guild.id, 'joins', 1).catch(() => {});
    }

    // Fake / Yeni Hesap Koruması (Anti-Raid)
    try {
      await checkMemberJoinGuard(member, client);
    } catch (guardErr) {
      console.warn('[Giriş Guard Hatası]:', guardErr.message);
    }

    // Captcha Doğrulama (Aktifse)
    try {
      await startMemberCaptcha(member, client);
    } catch (captchaErr) {
      console.warn('[Giriş Captcha Hatası]:', captchaErr.message);
    }

    // Klan / İsim Tag Kontrolü
    try {
      await checkClanTag(member, client);
    } catch (tagErr) {
      console.warn('[Giriş Tag Hatası]:', tagErr.message);
    }

    // Mod-Log Gönderimi
    try {
      const user = member.user;
      const description = `>> **${user?.username || member.displayName || 'Bir üye'}** sunucuya giriş yaptı!\n\n**👤 Kullanıcı:** <@${member.id}>\n**🆔 ID:** ${member.id}`;
      await sendModLog(client, member.guild.id, 'MEMBER_JOIN', {
        title: 'Yeni Biri Katıldı!',
        icon: '📥',
        color: 0x2ECC71, // Yeşil
        description,
        isBot: Boolean(user?.bot),
        thumbnail: user?.displayAvatarURL ? user.displayAvatarURL({ dynamic: true, size: 256 }) : null,
      });
    } catch (logErr) {
      console.error('[Giriş ModLog Hatası]:', logErr);
    }

    // 2. Kayıt Sistemi (Register System)
    try {
      const regSettings = await getRegisterSettings(member.guild.id);
      if (regSettings && regSettings.enabled) {
        // Kayıtsız rolü tanımla
        if (regSettings.unregisteredRoleId) {
          await member.roles.add(regSettings.unregisteredRoleId).catch((err) => {
            console.warn(`[Kayıt] Kayıtsız rolü verilemedi (${member.id}):`, err.message);
          });
        }

        // Kayıt kanalına karşılama kartını (Görsel 1) gönder
        if (regSettings.registerChannelId) {
          const regChannel = member.guild.channels.cache.get(regSettings.registerChannelId) ||
            (await member.guild.channels.fetch(regSettings.registerChannelId).catch(() => null));

          if (regChannel && regChannel.isTextBased()) {
            const createdTimestamp = member.user.createdTimestamp;
            const daysOld = Math.floor((Date.now() - createdTimestamp) / (1000 * 60 * 60 * 24));
            const trustStatus = daysOld >= 7 ? 'Güvenilir' : 'Şüpheli (Yeni Hesap)';
            const createdDateStr = new Date(createdTimestamp).toLocaleDateString('tr-TR', {
              day: '2-digit',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            const staffRoleMention = regSettings.staffRoleId ? `<@&${regSettings.staffRoleId}>` : '@Yetkili';
            const userMention = `<@${member.id}>`;
            const userName = member.user.username;
            const guildName = member.guild.name;
            const memberCount = member.guild.memberCount;

            const replaceRegPlaceholders = (text) => {
              if (!text) return '';
              return text
                .replace(/{yetkilirol}/gi, staffRoleMention)
                .replace(/{kullanıcı}/gi, userMention)
                .replace(/{kullanici}/gi, userMention)
                .replace(/{kullanıcıadı}/gi, userName)
                .replace(/{kullaniciadi}/gi, userName)
                .replace(/{sunucuadı}/gi, guildName)
                .replace(/{sunucuadi}/gi, guildName)
                .replace(/{üyesayısı}/gi, String(memberCount))
                .replace(/{uyesayisi}/gi, String(memberCount))
                .replace(/<sunucuadı>/gi, guildName)
                .replace(/<sunucuadi>/gi, guildName)
                .replace(/<kullanıcıadı>/gi, userName)
                .replace(/<kullaniciadi>/gi, userName)
                .replace(/<üyesayısı>/gi, String(memberCount))
                .replace(/<uyesayisi>/gi, String(memberCount));
            };

            // Ping metni (dış metin)
            let pingText = replaceRegPlaceholders(regSettings.welcomePingText || '{yetkilirol}, {kullanıcı} sunucuya giriş yaptı.');

            // Embed / Container Açıklaması
            let desc = replaceRegPlaceholders(
              regSettings.welcomeDescription ||
              `**${guildName}** sunucumuza hoş geldin **${userName}**!\nSeninle birlikte **${memberCount}** kişiyiz. Kayıt olmak için ${staffRoleMention} rolündeki yetkililerimizi beklemen yeterlidir.`
            );

            let title = replaceRegPlaceholders(regSettings.welcomeTitle || '👋 Yeni Bir Kullanıcı Katıldı, {kullanıcıadı}!');
            const subtitleText = replaceRegPlaceholders(regSettings.welcomeSubtitle || guildName);
            const footerText = replaceRegPlaceholders(regSettings.welcomeFooter || 'Midnight Kayıt Sistemi');

            const cleanColor = (regSettings.welcomeColor || '#3B82F6').replace('#', '');
            const colorInt = parseInt(cleanColor, 16) || 0x3B82F6;

            // Butonlar
            const buttons = [];
            if (regSettings.genderMode) {
              buttons.push(
                new ButtonBuilder()
                  .setCustomId(`reg_btn_male_${member.id}`)
                  .setLabel('Erkek Kayıt')
                  .setEmoji('♂️')
                  .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                  .setCustomId(`reg_btn_female_${member.id}`)
                  .setLabel('Kız Kayıt')
                  .setEmoji('♀️')
                  .setStyle(ButtonStyle.Danger)
              );
            } else {
              buttons.push(
                new ButtonBuilder()
                  .setCustomId(`reg_btn_normal_${member.id}`)
                  .setLabel('Kayıt Et')
                  .setEmoji('👤')
                  .setStyle(ButtonStyle.Primary)
              );
            }

            const row = new ActionRowBuilder().addComponents(buttons);
            const avatarUrl = member.user.displayAvatarURL({ dynamic: true, size: 256 });
            const bulletDetails = `• **Kullanıcı ID:** \`${member.id}\`\n• **Hesap Oluşturulma Tarihi:** \`${createdDateStr}\`\n• **Güvenilirlik Durumu:** \`${trustStatus}\``;

            let sent = false;

            // 1. DENE: Discord.js Components V2 Container
            if (typeof ContainerBuilder !== 'undefined' && typeof SeparatorBuilder !== 'undefined') {
              try {
                const container = new ContainerBuilder().setAccentColor(colorInt);

                const headerContent = subtitleText
                  ? `### ${title}\n*${subtitleText}*\n\n${desc}`
                  : `### ${title}\n\n${desc}`;

                if (typeof TextDisplayBuilder !== 'undefined') {
                  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(headerContent));
                }

                // Ayırıcı Çizgi
                container.addSeparatorComponents(
                  new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
                );

                // Kullanıcı ve Güvenilirlik Bilgileri
                if (typeof TextDisplayBuilder !== 'undefined') {
                  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bulletDetails));
                }

                // Ayırıcı Çizgi (Butonlar Öncesi)
                container.addSeparatorComponents(
                  new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
                );

                // Butonlar Doğrudan Container İçinde
                container.addActionRowComponents(row);

                // Alt Bilgi (Footer)
                if (footerText && typeof TextDisplayBuilder !== 'undefined') {
                  container.addSeparatorComponents(
                    new SeparatorBuilder({ divider: false, spacing: SeparatorSpacingSize?.Small ?? 1 })
                  );
                  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(footerText));
                }

                try {
                  // A. Ping metnini (content) ve Container'ı Components V2 olarak gönder
                  await regChannel.send({
                    content: pingText || undefined,
                    components: [container],
                    flags: MessageFlags?.IsComponentsV2 ?? 32768,
                    allowedMentions: {
                      roles: regSettings.staffRoleId ? [regSettings.staffRoleId] : [],
                      users: [member.id],
                    },
                  });
                  sent = true;
                } catch (sendErr) {
                  console.warn('⚠️ [Kayıt] Components V2 content ile gönderilemedi, contentsiz deneniyor:', sendErr.message);
                  try {
                    // B. Eğer Discord API content alanını V2 bayrağıyla reddederse, sadece container gönder
                    await regChannel.send({
                      components: [container],
                      flags: MessageFlags?.IsComponentsV2 ?? 32768,
                      allowedMentions: {
                        roles: regSettings.staffRoleId ? [regSettings.staffRoleId] : [],
                        users: [member.id],
                      },
                    });
                    sent = true;
                    } catch (retryErr) {
                    throw retryErr;
                  }
                }
              } catch (contErr) {
                console.warn('⚠️ [Kayıt] Components V2 Container denenirken hata, fallback embede geçiliyor:', contErr.message);
              }
            }

            // 2. YEDEK: Klasik Embed (Eğer Components V2 desteklenmezse veya hata verirse)
            if (!sent) {
              const regEmbed = new EmbedBuilder()
                .setColor(colorInt)
                .setAuthor({ name: subtitleText })
                .setTitle(title)
                .setDescription(`${desc}\n\n${bulletDetails}`)
                .setThumbnail(avatarUrl)
                .setFooter({ text: footerText })
                .setTimestamp();

              await regChannel.send({
                content: pingText,
                embeds: [regEmbed],
                components: [row],
                allowedMentions: {
                  roles: regSettings.staffRoleId ? [regSettings.staffRoleId] : [],
                  users: [member.id],
                },
              });
            }
          }
        }
      }
    } catch (regErr) {
      console.error('[Kayıt Giriş Hatası]:', regErr);
    }

    try {
      const settings = await getWelcomeSettings(member.guild.id);
      if (!settings || !settings.welcomeEnabled) {
        return;
      }

      if (!settings.welcomeChannelId) {
        console.warn(`⚠️ [Giriş] ${member.guild.name} için hoş geldin kanalı seçilmemiş.`);
        return;
      }

      let channel = member.guild.channels.cache.get(settings.welcomeChannelId);
      if (!channel) {
        try {
          channel = await member.guild.channels.fetch(settings.welcomeChannelId);
        } catch {}
      }

      if (!channel || !channel.isTextBased()) {
        console.warn(`⚠️ [Giriş] Hoş geldin kanalı (${settings.welcomeChannelId}) bulunamadı veya metin kanalı değil.`);
        return;
      }

      const messageType = settings.welcomeMessageType || 'CONTAINER';
      const outsideText = settings.welcomeOutsideText
        ? replacePlaceholders(settings.welcomeOutsideText, member).trim()
        : null;

      // Container veya Embed içindeki rol ve kullanıcı etiketlerinin bildirim (ping) atmasını engelle
      const allowedMentions = {
        parse: [], // @everyone, @here ve rolleri tamamen engelle
        roles: [], // Kesinlikle rollere ping gitmesin
        users: outsideText && outsideText.includes(member.id) ? [member.id] : [], // Sadece dış metinde özellikle kullanıcı etiketi varsa o kullanıcıya bildirim gitsin
      };

      if (messageType === 'NORMAL') {
        const rawContent = replacePlaceholders(
          settings.welcomeNormalContent || '👋 <kullanıcıetiket> aramıza katıldı! Sunucumuza hoş geldin!',
          member
        );
        const content = rawContent.replace(/^\s*---\s*$/gm, '──────────────────────────────');
        await channel.send({ content, allowedMentions });

      } else if (messageType === 'EMBED') {
        const hex = (settings.welcomeEmbedColor || '#10B981').replace('#', '');
        const color = parseInt(hex, 16) || 0x10b981;

        const rawDesc = replacePlaceholders(
          settings.welcomeEmbedDescription ||
            '<kullanıcıetiket> aramıza katıldı!\n\nSeninle birlikte **<üyesayısı>** kişi olduk. Kuralları okumayı unutma!',
          member
        );
        const description = rawDesc.replace(/^\s*---\s*$/gm, '──────────────────────────────');

        const embed = new EmbedBuilder()
          .setColor(color)
          .setTitle(replacePlaceholders(settings.welcomeEmbedTitle || '👋 Sunucumuza Hoş Geldin!', member))
          .setDescription(description)
          .setThumbnail(member.user?.displayAvatarURL({ dynamic: true, size: 256 }) || null)
          .setFooter({
            text: replacePlaceholders(settings.welcomeEmbedFooter || 'Midnight Hoş Geldin Sistemi', member),
            iconURL: member.guild.iconURL({ dynamic: true }) || undefined,
          })
          .setTimestamp();

        const actionRow = buildActionRowButton(settings, member);
        const components = actionRow ? [actionRow] : [];

        await channel.send({
          content: outsideText || undefined,
          embeds: [embed],
          components,
          allowedMentions,
        });

      } else if (messageType === 'CONTAINER') {
        const hex = (settings.welcomeEmbedColor || '#10B981').replace('#', '');
        const color = parseInt(hex, 16) || 0x10b981;

        const containerTitle = replacePlaceholders(
          settings.welcomeContainerTitle || '👋 Yeni Bir Üye Katıldı!',
          member
        );

        const rawText = replacePlaceholders(
          settings.welcomeContainerText ||
            'Sunucumuza hoş geldin <kullanıcıetiket>!\n---\n• **Kullanıcı:** <kullanıcıetiket>\n• **Sunucu:** <sunucuadı>\n• **Toplam Üye:** **<üyesayısı>** kişi olduk!\n---\nKeyifli vakit geçirmeni dileriz.',
          member
        );

        const containerSubText = settings.welcomeContainerSubText
          ? replacePlaceholders(settings.welcomeContainerSubText, member)
          : null;

        const actionRow = buildActionRowButton(settings, member);
        let sent = false;

        if (typeof ContainerBuilder !== 'undefined' && typeof SeparatorBuilder !== 'undefined') {
          try {
            const container = new ContainerBuilder().setAccentColor(color);

            if (containerTitle && typeof TextDisplayBuilder !== 'undefined') {
              container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`# ${containerTitle}`)
              );
              container.addSeparatorComponents(
                new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
              );
            }

            const parts = rawText.split(/^\s*---\s*$/gm);
            parts.forEach((part, idx) => {
              const trimmed = part.trim();
              if (trimmed && typeof TextDisplayBuilder !== 'undefined') {
                container.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(trimmed)
                );
              }
              if (idx < parts.length - 1) {
                container.addSeparatorComponents(
                  new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
                );
              }
            });

            if (containerSubText && typeof TextDisplayBuilder !== 'undefined') {
              container.addSeparatorComponents(
                new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
              );
              container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(containerSubText)
              );
            }

            if (actionRow) {
              container.addActionRowComponents(actionRow);
            }

            // IS_COMPONENTS_V2 bayrağında legacy 'content' alanı Discord API tarafından kesinlikle yasaklanmıştır.
            // Dış metin varsa Components V2 kök TextDisplay bileşeni olarak eklenir.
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
              // Eğer kök TextDisplay kabul edilmezse sadece container'ı dene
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
            console.warn(`⚠️ [Giriş] Components V2 gönderimi başarısız oldu, zengin Embed moduna geçiliyor:`, v2Err.message);
          }
        }

        // Yedek fallback
        if (!sent) {
          const dividerVisual = '\n──────────────────────────────\n';
          const formattedDesc = rawText.replace(/^\s*---\s*$/gm, dividerVisual);
          const fullDesc = containerSubText
            ? `${formattedDesc}\n\n${containerSubText}`
            : formattedDesc;

          const fallbackEmbed = new EmbedBuilder()
            .setColor(color)
            .setTitle(containerTitle || '👋 Hoş Geldin!')
            .setDescription(fullDesc)
            .setThumbnail(member.user?.displayAvatarURL({ dynamic: true, size: 256 }) || null)
            .setFooter({
              text: 'Midnight Hoş Geldin',
              iconURL: member.guild.iconURL({ dynamic: true }) || undefined,
            })
            .setTimestamp();

          const fallbackPayload = {
            embeds: [fallbackEmbed],
            components: actionRow ? [actionRow] : [],
            allowedMentions,
          };
          if (outsideText) {
            fallbackPayload.content = outsideText;
          }

          await channel.send(fallbackPayload);
        }
      } else if (messageType === 'IMAGE') {
        const actionRow = buildActionRowButton(settings, member);
        const components = actionRow ? [actionRow] : [];
        try {
          const avatarUrl = member.user?.displayAvatarURL?.({ extension: 'png', size: 256 }) || '';
          const buffer = await renderWelcomeCardBuffer(settings.welcomeImageConfig, {
            username: member.user?.username || member.displayName || 'Üye',
            displayName: member.displayName || member.user?.username || 'Üye',
            avatarUrl,
            serverName: member.guild.name,
            memberCount: member.guild.memberCount,
            isLeave: false,
          });
          const attachment = new AttachmentBuilder(buffer, { name: 'welcome.png' });
          await channel.send({
            content: outsideText || undefined,
            files: [attachment],
            components,
            allowedMentions,
          });
        } catch (imgErr) {
          console.warn('⚠️ [Giriş] Resimli kart render hatası:', imgErr.message);
          const fallbackContent = replacePlaceholders(
            settings.welcomeNormalContent || '👋 <kullanıcıetiket> aramıza katıldı! Sunucumuza hoş geldin!',
            member
          );
          await channel.send({ content: fallbackContent, components, allowedMentions });
        }
      }
    } catch (err) {
      console.error(`❌ [Giriş Event] Hata:`, err);
    }

    if (!member.user?.bot) {
      try {
        const { handleCustomEventTrigger } = require('../customCommands');
        await handleCustomEventTrigger(client, 'MEMBER_JOIN', {
          guild: member.guild,
          member,
          user: member.user,
        });
      } catch {}
    }
  },
};
