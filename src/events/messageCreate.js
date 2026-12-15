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
const { getAutoResponders, incrementGuildDailyStat } = require('../db');
const { checkMessageGuard } = require('../guard');
const { handleMessageXp } = require('../levels');
const { handleMediaChannelMessage } = require('../mediaChannels');
const { handleMiniGameMessage } = require('../minigames');
const { handleCaptchaMessage } = require('../captcha');

// Cooldown map to avoid rapid spam pings: guildId_responderId_userId -> timestamp
const cooldowns = new Map();

function replacePlaceholders(text, message) {
  if (!text) return '';
  const member = message.member || { id: message.author.id, displayName: message.author.username };
  return text
    .replace(/<kullanıcıetiket>/gi, `<@${message.author.id}>`)
    .replace(/<kullanıcı>/gi, `<@${message.author.id}>`)
    .replace(/<kullanıcıadı>/gi, message.author.username)
    .replace(/<sunucuadı>/gi, message.guild.name)
    .replace(/<üyesayısı>/gi, String(message.guild.memberCount || 0))
    .replace(/<kanaladı>/gi, `#${message.channel.name}`);
}

function buildActionRowButton(responder, message) {
  if (responder.hasButton === false || (!responder.buttonText && !responder.buttonEmoji)) {
    return null;
  }

  const button = new ButtonBuilder()
    .setLabel(replacePlaceholders(responder.buttonText || 'Bilgi', message));

  if (responder.buttonType === 'LINK' && responder.buttonUrl) {
    button.setStyle(ButtonStyle.Link).setURL(responder.buttonUrl);
  } else {
    const buttonStyleMap = {
      PRIMARY: ButtonStyle.Primary,
      SECONDARY: ButtonStyle.Secondary,
      SUCCESS: ButtonStyle.Success,
      DANGER: ButtonStyle.Danger,
    };
    const chosenStyle = buttonStyleMap[responder.buttonStyle] || ButtonStyle.Primary;
    button.setStyle(chosenStyle).setCustomId(`autoresponder_btn_${responder.id}`);
  }

  if (responder.buttonEmoji) {
    try {
      button.setEmoji(responder.buttonEmoji);
    } catch {}
  }

  return new ActionRowBuilder().addComponents(button);
}

module.exports = {
  name: 'messageCreate',
  once: false,
  async execute(message, client) {
    if (!message || message.author?.bot) {
      return;
    }

    if (!message.guild) {
      try {
        await handleCaptchaMessage(message, client);
      } catch {}
      return;
    }

    incrementGuildDailyStat(message.guild.id, 'messages', 1).catch(() => {});

    // Anti-Raid & Koruma Kontrolleri (Tuzak, Spam, Küfür, Caps, Link)
    try {
      const blocked = await checkMessageGuard(message, client);
      if (blocked) return;
    } catch (guardErr) {
      console.error('[Guard MessageCreate Hatası]:', guardErr);
    }

    // Captcha Doğrulama Kodu Kontrolü
    try {
      const handledByCaptcha = await handleCaptchaMessage(message, client);
      if (handledByCaptcha) return;
    } catch (captchaErr) {
      console.error('[Captcha MessageCreate Hatası]:', captchaErr);
    }

    // Sadece Medya / Video Kanalı Kontrolü
    try {
      const mediaResult = await handleMediaChannelMessage(message, client);
      if (mediaResult?.deleted) return;
    } catch (mediaErr) {
      console.error('[MediaChannel MessageCreate Hatası]:', mediaErr);
    }

    // Seviye & XP Sistemi: Mesaj XP Kazanımı
    try {
      await handleMessageXp(message);
    } catch (lvlErr) {
      console.error('[Level MessageCreate Hatası]:', lvlErr);
    }

    // Sohbet Oyunları (Kelime Oyunu & BOM)
    try {
      const handledByGame = await handleMiniGameMessage(message);
      if (handledByGame) return;
    } catch (gameErr) {
      console.error('[MiniGames MessageCreate Hatası]:', gameErr);
    }

    if (!message.content) return;

    // ==========================================
    // MIDNIGHT AI: Etiket & Yanıt (Reply) Tetiklemesi
    // ==========================================
    try {
      const { AI_ASSISTANT_GLOBALLY_DISABLED } = require('../ai');
      if (!AI_ASSISTANT_GLOBALLY_DISABLED) {
        const isMentioned = message.mentions.has(client.user.id) && !message.mentions.everyone && !message.mentions.here;

        let isReplyToBot = false;
        let referencedContent = null;

        if (message.reference && message.reference.messageId) {
          try {
            const refMessage = await message.channel.messages.fetch(message.reference.messageId).catch(() => null);
            if (refMessage && refMessage.author.id === client.user.id) {
              isReplyToBot = true;
              referencedContent = refMessage.cleanContent || refMessage.content;
            }
          } catch {}
        }

        // Sunucu AI ayarlarını al
        const { getAiSettings } = require('../db');
        const aiSettings = await getAiSettings(message.guild.id);

        const isAiChannel = aiSettings?.enabled && aiSettings?.channelId && message.channel.id === aiSettings.channelId;

        const shouldTriggerAi =
          aiSettings?.enabled !== false &&
          (
            (isMentioned && aiSettings?.mentionEnabled !== false) ||
            (isReplyToBot && aiSettings?.replyEnabled !== false) ||
            isAiChannel
          );

        if (shouldTriggerAi) {
          const textContent = message.cleanContent || message.content;

          // 1. Resim Çizme Talebi mi? (Örn: "@Midnight bana uzayda kedi çiz")
          const { extractImageRequest, generateImage } = require('../imageGen');
          const requestedImagePrompt = extractImageRequest(textContent);

          if (requestedImagePrompt) {
            try {
              await message.channel.sendTyping();
            } catch {}

            const waitMsg = await message.reply({
              content: `🎨 Fırçaları hazırladım, senin için tuvali boyuyorum kankam... Azıcık bekle! *(Tarif: "${requestedImagePrompt}")*`,
            }).catch(() => null);

            const imgResult = await generateImage({ prompt: requestedImagePrompt });

            if (imgResult.success && imgResult.buffer) {
              const attachment = new Discord.AttachmentBuilder(imgResult.buffer, { name: 'midnight-art.jpg' });

              const embed = new Discord.EmbedBuilder()
                .setColor('#6366F1')
                .setAuthor({
                  name: 'Midnight AI Sanat Atölyesi • Flux Motoru',
                  iconURL: client.user.displayAvatarURL(),
                })
                .setDescription(`> 💬 **İsteyen:** <@${message.author.id}>\n> 🎨 **Tarif:** *${requestedImagePrompt}*`)
                .setImage('attachment://midnight-art.jpg')
                .setFooter({ text: 'Sıfır Token • Yüksek Çözünürlüklü Flux' })
                .setTimestamp();

              const downloadBtn = new Discord.ButtonBuilder()
                .setStyle(Discord.ButtonStyle.Link)
                .setURL(imgResult.imageUrl)
                .setLabel('Orijinal Çözünürlük İndir')
                .setEmoji('📥');

              const row = new Discord.ActionRowBuilder().addComponents(downloadBtn);

              if (waitMsg) {
                await waitMsg.edit({ content: null, embeds: [embed], files: [attachment], components: [row] }).catch(async () => {
                  await message.reply({ embeds: [embed], files: [attachment], components: [row] });
                });
              } else {
                await message.reply({ embeds: [embed], files: [attachment], components: [row] });
              }
              return;
            } else {
              if (waitMsg) {
                await waitMsg.edit({ content: `⚠️ Görsel çizilirken bir aksilik çıktı: ${imgResult.error || 'Bilinmeyen hata'}` }).catch(() => {});
              }
              return;
            }
          }

          // 2. Normal Metin Sohbeti
          const { generateAiReply } = require('../ai');

          // Yazıyor... göstergesi
          try {
            await message.channel.sendTyping();
          } catch {}

          const aiResult = await generateAiReply({
            guildId: message.guild.id,
            prompt: textContent,
            referencedText: referencedContent,
            user: message.author,
            member: message.member,
            guildOwnerId: message.guild.ownerId,
            botUsername: client.user.username,
            botDisplayName: message.guild?.members?.me?.displayName || client.user.displayName,
          });

          // 2a. Yapay Zeka Yetkili Eylemi mi? (Function Calling: rol ver, banla, sustur vs.)
          if (aiResult.success && aiResult.toolCalls && aiResult.toolCalls.length > 0) {
            const { executeAiToolCall } = require('../aiActions');
            for (const call of aiResult.toolCalls) {
              const actionResult = await executeAiToolCall(call, message);
              if (actionResult && actionResult.message && !actionResult.silent) {
                await message.reply({
                  content: actionResult.message,
                  allowedMentions: { repliedUser: true },
                });
              }
            }
            return;
          }

          // 2b. Normal Metin Sohbeti Cevabı
          if (aiResult.success && aiResult.text) {
            // Token tasarruflu ve temiz Discord cevabı gönder
            await message.reply({
              content: aiResult.text,
              allowedMentions: { repliedUser: true },
            });
            return; // AI cevap verdikten sonra oto-cevaplayıcıyı pas geç
          } else if (aiResult.cooldown) {
            try {
              const warning = await message.reply({
                content: `⏳ ${aiResult.error}`,
                allowedMentions: { repliedUser: true },
              });
              setTimeout(() => warning.delete().catch(() => {}), 4000);
            } catch {}
            return;
          }
        }
      }
    } catch (aiErr) {
      console.error('[AI MessageCreate Hatası]:', aiErr);
    }

    try {
      const { handleCustomEventTrigger } = require('../customCommands');
      const handledCustomPrefix = await handleCustomEventTrigger(client, 'MESSAGE_PREFIX', {
        guild: message.guild,
        member: message.member,
        user: message.author,
        channel: message.channel,
        message,
      });
      if (handledCustomPrefix) return;
    } catch (customEvtErr) {
      console.error('[CustomEvent MessageCreate Hatası]:', customEvtErr);
    }

    try {
      const responders = await getAutoResponders(message.guild.id);
      if (!responders || responders.length === 0) return;

      const userText = message.content.trim();

      for (const responder of responders) {
        if (!responder.enabled || !responder.trigger) continue;

        // 1. Kanal Kapsamı Kontrolü
        if (responder.channelScope === 'ONLY') {
          const allowedChannels = (responder.channelIds || '').split(',').map((id) => id.trim()).filter(Boolean);
          if (allowedChannels.length > 0 && !allowedChannels.includes(message.channel.id)) {
            continue;
          }
        } else if (responder.channelScope === 'EXCEPT') {
          const ignoredChannels = (responder.channelIds || '').split(',').map((id) => id.trim()).filter(Boolean);
          if (ignoredChannels.includes(message.channel.id)) {
            continue;
          }
        }

        // 2. Tetikleyici Eşleşme Kontrolü
        const targetTrigger = responder.trigger.trim();
        let isMatch = false;

        const compareUser = responder.caseSensitive ? userText : userText.toLowerCase();
        const compareTrigger = responder.caseSensitive ? targetTrigger : targetTrigger.toLowerCase();

        if (responder.matchType === 'EXACT') {
          isMatch = compareUser === compareTrigger;
        } else if (responder.matchType === 'STARTS_WITH') {
          isMatch = compareUser.startsWith(compareTrigger);
        } else if (responder.matchType === 'CONTAINS') {
          isMatch = compareUser.includes(compareTrigger);
        }

        if (!isMatch) continue;

        // 3. Spam Cooldown Kontrolü (Aynı kullanıcı aynı tetikleyiciye 3 saniyede bir cevap alabilir)
        const cooldownKey = `${message.guild.id}_${responder.id}_${message.author.id}`;
        const now = Date.now();
        const lastUsed = cooldowns.get(cooldownKey) || 0;
        if (now - lastUsed < 3000) {
          continue;
        }
        cooldowns.set(cooldownKey, now);

        // 4. Güvenlik Filtresi (İstenmeyen role veya toplu ping spamını önle)
        const allowedMentions = {
          parse: [],
          roles: [],
          users: [message.author.id],
          repliedUser: false, // Reply yapıldığında sesli ping atmaz
        };

        const messageType = responder.messageType || 'NORMAL';
        const isReply = responder.replyType === 'REPLY';

        if (messageType === 'NORMAL') {
          const rawContent = replacePlaceholders(responder.normalContent || 'Selam! 👋', message);
          const content = rawContent.replace(/^\s*---\s*$/gm, '──────────────────────────────');

          if (isReply) {
            await message.reply({ content, allowedMentions });
          } else {
            await message.channel.send({ content, allowedMentions });
          }
          break; // İlk eşleşen kural çalışınca diğerlerini tetikleme

        } else if (messageType === 'EMBED') {
          const hex = (responder.embedColor || '#5865F2').replace('#', '');
          const color = parseInt(hex, 16) || 0x5865f2;

          const rawDesc = replacePlaceholders(responder.embedDescription || '', message);
          const description = rawDesc.replace(/^\s*---\s*$/gm, '──────────────────────────────');

          const embed = new EmbedBuilder()
            .setColor(color)
            .setDescription(description || null)
            .setTimestamp();

          if (responder.embedTitle) {
            embed.setTitle(replacePlaceholders(responder.embedTitle, message));
          }

          if (responder.embedFooter) {
            embed.setFooter({
              text: replacePlaceholders(responder.embedFooter, message),
              iconURL: message.guild.iconURL({ dynamic: true }) || undefined,
            });
          }

          const actionRow = buildActionRowButton(responder, message);
          const payload = {
            embeds: [embed],
            components: actionRow ? [actionRow] : [],
            allowedMentions,
          };

          if (isReply) {
            await message.reply(payload);
          } else {
            await message.channel.send(payload);
          }
          break;

        } else if (messageType === 'CONTAINER') {
          const hex = (responder.embedColor || '#5865F2').replace('#', '');
          const color = parseInt(hex, 16) || 0x5865f2;

          const containerTitle = replacePlaceholders(responder.containerTitle || '🤖 Otomatik Yanıt', message);
          const rawText = replacePlaceholders(responder.containerText || 'Keyifli vakit geçirmeni dileriz.', message);
          const containerSubText = responder.containerSubText ? replacePlaceholders(responder.containerSubText, message) : null;
          const actionRow = buildActionRowButton(responder, message);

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
                  new SeparatorBuilder({ divider: false, spacing: SeparatorSpacingSize?.Small ?? 1 })
                );
                container.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(containerSubText)
                );
              }

              if (actionRow) {
                container.addActionRowComponents(actionRow);
              }

              const payload = {
                components: [container],
                flags: MessageFlags?.IsComponentsV2 ?? 32768,
                allowedMentions,
              };

              if (isReply) {
                await message.reply(payload);
              } else {
                await message.channel.send(payload);
              }
              sent = true;
            } catch (v2Err) {
              console.warn(`⚠️ [Oto-Cevap] Components V2 gönderilemedi, Embed deneniyor:`, v2Err.message);
            }
          }

          if (!sent) {
            const formattedDesc = rawText.replace(/^\s*---\s*$/gm, '\n──────────────────────────────\n');
            const fallbackEmbed = new EmbedBuilder()
              .setColor(color)
              .setTitle(containerTitle)
              .setDescription(containerSubText ? `${formattedDesc}\n\n${containerSubText}` : formattedDesc)
              .setTimestamp();

            const fallbackPayload = {
              embeds: [fallbackEmbed],
              components: actionRow ? [actionRow] : [],
              allowedMentions,
            };

            if (isReply) {
              await message.reply(fallbackPayload);
            } else {
              await message.channel.send(fallbackPayload);
            }
          }
          break;
        }
      }
    } catch (err) {
      console.error(`❌ [Oto-Cevap Event] Hata:`, err);
    }
  },
};
