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
const { getWelcomeSettings, incrementGuildDailyStat } = require('../db');
const { sendModLog } = require('../modlog');
const { renderWelcomeCardBuffer } = require('../welcomeCard');

function replacePlaceholders(text, member) {
  if (!text) return '';
  const username = member.user?.username || member.displayName || 'Ayrılan Kullanıcı';
  return text
    .replace(/<kullanıcıetiket>/gi, `<@${member.id}>`)
    .replace(/<kullanıcı>/gi, `<@${member.id}>`)
    .replace(/<kullanıcıadı>/gi, username)
    .replace(/<sunucuadı>/gi, member.guild.name)
    .replace(/<üyesayısı>/gi, String(member.guild.memberCount));
}

function buildActionRowButton(settings, member) {
  if (settings.leaveHasButton === false || (!settings.leaveButtonText && !settings.leaveButtonEmoji)) {
    return null;
  }

  const button = new ButtonBuilder()
    .setLabel(replacePlaceholders(settings.leaveButtonText || 'Görüşmek Üzere', member));

  if (settings.leaveButtonType === 'LINK' && settings.leaveButtonUrl) {
    button.setStyle(ButtonStyle.Link).setURL(settings.leaveButtonUrl);
  } else {
    const buttonStyleMap = {
      PRIMARY: ButtonStyle.Primary,
      SECONDARY: ButtonStyle.Secondary,
      SUCCESS: ButtonStyle.Success,
      DANGER: ButtonStyle.Danger,
    };
    const chosenStyle = buttonStyleMap[settings.leaveButtonStyle] || ButtonStyle.Secondary;
    button.setStyle(chosenStyle).setCustomId(`leave_btn_${member.id}`);
  }

  if (settings.leaveButtonEmoji) {
    try {
      button.setEmoji(settings.leaveButtonEmoji);
    } catch {}
  }

  return new ActionRowBuilder().addComponents(button);
}

module.exports = {
  name: 'guildMemberRemove',
  once: false,
  async execute(member, client) {
    if (!member || !member.guild) return;

    if (!member.user?.bot) {
      incrementGuildDailyStat(member.guild.id, 'leaves', 1).catch(() => {});
    }

    // Mod-Log Gönderimi
    try {
      const user = member.user || { username: 'Bilinmeyen Kullanıcı', id: member.id };
      const description = `>> **${user.username || member.displayName || 'Bir üye'}** sunucudan çıkış yaptı!\n\n**👤 Kullanıcı:** <@${member.id}>\n**🆔 ID:** ${member.id}`;
      await sendModLog(client, member.guild.id, 'MEMBER_LEAVE', {
        title: 'Biri Ayrıldı!',
        icon: '📤',
        color: 0xE74C3C, // Kırmızı
        description,
        isBot: Boolean(user?.bot),
        thumbnail: user.displayAvatarURL ? user.displayAvatarURL({ dynamic: true, size: 256 }) : null,
      });
    } catch (logErr) {
      console.error('[Çıkış ModLog Hatası]:', logErr);
    }

    try {
      const settings = await getWelcomeSettings(member.guild.id);
      if (!settings || !settings.leaveEnabled) {
        return;
      }

      if (!settings.leaveChannelId) {
        console.warn(`⚠️ [Çıkış] ${member.guild.name} için çıkış kanalı seçilmemiş.`);
        return;
      }

      let channel = member.guild.channels.cache.get(settings.leaveChannelId);
      if (!channel) {
        try {
          channel = await member.guild.channels.fetch(settings.leaveChannelId);
        } catch {}
      }

      if (!channel || !channel.isTextBased()) {
        console.warn(`⚠️ [Çıkış] Çıkış kanalı (${settings.leaveChannelId}) bulunamadı veya metin kanalı değil.`);
        return;
      }

      const messageType = settings.leaveMessageType || 'CONTAINER';
      const outsideText = settings.leaveOutsideText
        ? replacePlaceholders(settings.leaveOutsideText, member).trim()
        : null;

      // Ayrılış mesajlarında kesinlikle hiç kimseye bildirim (ping) gitmesin
      const allowedMentions = {
        parse: [],
        roles: [],
        users: [],
      };

      if (messageType === 'NORMAL') {
        const rawContent = replacePlaceholders(
          settings.leaveNormalContent || '👋 <kullanıcıadı> sunucumuzdan ayrıldı. Görüşmek üzere...',
          member
        );
        const content = rawContent.replace(/^\s*---\s*$/gm, '──────────────────────────────');
        await channel.send({ content, allowedMentions });

      } else if (messageType === 'EMBED') {
        const hex = (settings.leaveEmbedColor || '#EF4444').replace('#', '');
        const color = parseInt(hex, 16) || 0xef4444;

        const rawDesc = replacePlaceholders(
          settings.leaveEmbedDescription ||
            '**<kullanıcıadı>** aramızdan ayrıldı.\n\nKalan üye sayısı: **<üyesayısı>**',
          member
        );
        const description = rawDesc.replace(/^\s*---\s*$/gm, '──────────────────────────────');

        const embed = new EmbedBuilder()
          .setColor(color)
          .setTitle(replacePlaceholders(settings.leaveEmbedTitle || '👋 Güle Güle...', member))
          .setDescription(description)
          .setThumbnail(member.user?.displayAvatarURL({ dynamic: true, size: 256 }) || null)
          .setFooter({
            text: replacePlaceholders(settings.leaveEmbedFooter || 'Midnight Ayrılış Bildirimi', member),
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
        const hex = (settings.leaveEmbedColor || '#EF4444').replace('#', '');
        const color = parseInt(hex, 16) || 0xef4444;

        const containerTitle = replacePlaceholders(
          settings.leaveContainerTitle || '🚪 Bir Üye Aramızdan Ayrıldı',
          member
        );

        const rawText = replacePlaceholders(
          settings.leaveContainerText ||
            '**<kullanıcıadı>** sunucumuzdan ayrıldı.\n---\n• **Ayrılan:** <kullanıcıadı>\n• **Kalan Üye Sayısı:** **<üyesayısı>**\n---\nKendisine hayatında başarılar dileriz.',
          member
        );

        const containerSubText = settings.leaveContainerSubText
          ? replacePlaceholders(settings.leaveContainerSubText, member)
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
            console.warn(`⚠️ [Çıkış] Components V2 gönderimi başarısız oldu, zengin Embed moduna geçiliyor:`, v2Err.message);
          }
        }

        // Fallback
        if (!sent) {
          const dividerVisual = '\n──────────────────────────────\n';
          const formattedDesc = rawText.replace(/^\s*---\s*$/gm, dividerVisual);
          const fullDesc = containerSubText
            ? `${formattedDesc}\n\n${containerSubText}`
            : formattedDesc;

          const fallbackEmbed = new EmbedBuilder()
            .setColor(color)
            .setTitle(containerTitle || '👋 Ayrılış')
            .setDescription(fullDesc)
            .setThumbnail(member.user?.displayAvatarURL({ dynamic: true, size: 256 }) || null)
            .setFooter({
              text: 'Midnight Ayrılış',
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
          const buffer = await renderWelcomeCardBuffer(settings.leaveImageConfig, {
            username: member.user?.username || member.displayName || 'Ayrılan Üye',
            displayName: member.displayName || member.user?.username || 'Ayrılan Üye',
            avatarUrl,
            serverName: member.guild.name,
            memberCount: member.guild.memberCount,
            isLeave: true,
          });
          const attachment = new AttachmentBuilder(buffer, { name: 'goodbye.png' });
          await channel.send({
            content: outsideText || undefined,
            files: [attachment],
            components,
            allowedMentions,
          });
        } catch (imgErr) {
          console.warn('⚠️ [Çıkış] Resimli kart render hatası:', imgErr.message);
          const fallbackContent = replacePlaceholders(
            settings.leaveNormalContent || '👋 <kullanıcıadı> sunucumuzdan ayrıldı. Görüşmek üzere...',
            member
          );
          await channel.send({ content: fallbackContent, components, allowedMentions });
        }
      }
    } catch (err) {
      console.error(`❌ [Çıkış Event] Hata:`, err);
    }

    if (!member.user?.bot) {
      try {
        const { handleCustomEventTrigger } = require('../customCommands');
        await handleCustomEventTrigger(client, 'MEMBER_LEAVE', {
          guild: member.guild,
          member,
          user: member.user,
        });
      } catch {}
    }
  },
};
