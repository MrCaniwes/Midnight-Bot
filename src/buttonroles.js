const Discord = require('discord.js');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
} = Discord;
const { getButtonRolePanel, saveButtonRolePanel } = require('./db');

/**
 * Buton stil adını Discord ButtonStyle enum'ına çevirir.
 * @param {string} styleName 
 * @returns {number}
 */
function resolveButtonStyle(styleName) {
  switch ((styleName || '').toUpperCase()) {
    case 'SUCCESS':
      return ButtonStyle.Success;
    case 'DANGER':
      return ButtonStyle.Danger;
    case 'SECONDARY':
      return ButtonStyle.Secondary;
    case 'PRIMARY':
    default:
      return ButtonStyle.Primary;
  }
}

/**
 * Hex renk stringini integer renge çevirir.
 * @param {string} hex 
 * @returns {number}
 */
function parseColorHex(hex) {
  if (!hex) return 0x5865F2;
  const clean = hex.replace('#', '').trim();
  const parsed = parseInt(clean, 16);
  return isNaN(parsed) ? 0x5865F2 : parsed;
}

/**
 * Panel verisinden Discord mesaj payload'ını oluşturur (Container veya Embed).
 * @param {object} panel 
 * @returns {{ content?: string, embeds?: any[], components?: any[], flags?: number }}
 */
function buildButtonRolePayload(panel) {
  const isContainer = panel.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined';
  const colorInt = parseColorHex(panel.accentColor || '#5865F2');

  const actionRows = [];

  if (panel.mode === 'MODAL') {
    // MODAL MODU (Örn: 50. Seviye / Booster Özel Rol Ayarlama Butonu)
    const btn = new ButtonBuilder()
      .setCustomId(`br_modal_open_${panel.id}`)
      .setLabel(panel.buttonLabel || '🏆 Özel Rolünü Ayarla')
      .setStyle(resolveButtonStyle(panel.buttonStyle || 'SUCCESS'));

    if (panel.buttonEmoji) {
      try {
        btn.setEmoji(panel.buttonEmoji.trim());
      } catch {}
    }

    actionRows.push(new ActionRowBuilder().addComponents(btn));
  } else {
    // TOGGLE MODU (Örn: 5. Seviye Renk Rolleri - Tıkla Al / Tıkla Bırak)
    const buttonsList = Array.isArray(panel.buttons) ? panel.buttons : [];
    let currentRow = new ActionRowBuilder();

    for (let i = 0; i < buttonsList.length; i++) {
      const btnData = buttonsList[i];
      if (!btnData.roleId) continue;

      const btn = new ButtonBuilder()
        .setCustomId(`br_toggle_${panel.id}_${btnData.roleId}`)
        .setLabel(btnData.label || 'Rol Al')
        .setStyle(resolveButtonStyle(btnData.style || 'SECONDARY'));

      if (btnData.emoji) {
        try {
          btn.setEmoji(btnData.emoji.trim());
        } catch {}
      }

      currentRow.addComponents(btn);

      // Discord bir satırda en fazla 5 buton destekler
      if (currentRow.components.length === 5) {
        actionRows.push(currentRow);
        currentRow = new ActionRowBuilder();
      }

      // Discord bir mesajda en fazla 5 satır (toplam 25 buton) destekler
      if (actionRows.length === 5) break;
    }

    if (currentRow.components.length > 0 && actionRows.length < 5) {
      actionRows.push(currentRow);
    }
  }

  // 1. COMPONENTS V2 CONTAINER BUILDER
  if (isContainer) {
    try {
      const container = new ContainerBuilder().setAccentColor(colorInt);

      let contentText = `### ${panel.title || 'Rol Alma Paneli'}`;
      if (panel.description) {
        contentText += `\n\n${panel.description}`;
      }

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(contentText)
      );

      for (const row of actionRows) {
        container.addActionRowComponents(row);
      }

      return {
        components: [container],
        flags: MessageFlags?.IsComponentsV2 ?? 32768,
      };
    } catch (e) {
      console.warn('⚠️ [ButtonRole] ContainerBuilder hatası, fallback Embed:', e.message);
    }
  }

  // 2. FALLBACK RICH EMBED BUILDER
  const embed = new EmbedBuilder()
    .setColor(colorInt)
    .setTitle(panel.title || 'Rol Alma Paneli')
    .setDescription(panel.description || 'Aşağıdaki butonları kullanarak rol alabilirsiniz.')
    .setTimestamp();

  return {
    embeds: [embed],
    components: actionRows,
  };
}

/**
 * Belirtilen kanala buton rol mesajını gönderir veya mevcut olanı günceller.
 * @param {import('discord.js').Client} client 
 * @param {string} guildId 
 * @param {object} panel 
 * @param {string} channelId 
 * @returns {Promise<{ success: boolean, messageId?: string, error?: string }>}
 */
async function sendOrUpdateButtonRoleMessage(client, guildId, panel, channelId) {
  if (!client || !guildId || !panel || !channelId) {
    return { success: false, error: 'Eksik parametreler.' };
  }

  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) {
    return { success: false, error: 'Sunucu bulunamadı.' };
  }

  const channel = guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null));
  if (!channel || !channel.isTextBased()) {
    return { success: false, error: 'Geçerli bir metin kanalı bulunamadı.' };
  }

  const payload = buildButtonRolePayload(panel);

  // Mevcut mesajı güncelleme denemesi
  if (panel.messageId && panel.channelId === channelId) {
    try {
      const existingMessage = await channel.messages.fetch(panel.messageId).catch(() => null);
      if (existingMessage && existingMessage.author.id === client.user.id) {
        await existingMessage.edit(payload);
        return { success: true, messageId: existingMessage.id, channelId };
      }
    } catch (err) {
      console.warn('⚠️ [ButtonRole] Mevcut mesaj güncellenemedi, yeni mesaj gönderilecek:', err.message);
    }
  }

  // Yeni mesaj gönder
  try {
    const newMsg = await channel.send(payload);
    await saveButtonRolePanel(guildId, {
      ...panel,
      channelId,
      messageId: newMsg.id,
    });
    return { success: true, messageId: newMsg.id, channelId };
  } catch (err) {
    console.error('❌ [ButtonRole] Mesaj gönderme hatası:', err);
    return { success: false, error: err.message || 'Mesaj gönderilemedi.' };
  }
}

module.exports = {
  buildButtonRolePayload,
  sendOrUpdateButtonRoleMessage,
  resolveButtonStyle,
  parseColorHex,
};
