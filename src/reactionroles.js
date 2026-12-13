const Discord = require('discord.js');
const {
  EmbedBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
} = Discord;
const {
  getReactionRolePanel,
  getReactionRolePanelByMessage,
  saveReactionRolePanel,
} = require('./db');

function parseColorHex(hex) {
  if (!hex) return 0x5865F2;
  const clean = String(hex).replace('#', '').trim();
  const parsed = parseInt(clean, 16);
  return Number.isNaN(parsed) ? 0x5865F2 : parsed;
}

function getEmojiKey(rawEmoji) {
  const s = String(rawEmoji || '').trim();
  const custom = s.match(/^<a?:[a-zA-Z0-9_]+:(\d+)>$/);
  if (custom) return custom[1];
  return s;
}

function getDiscordReactionKey(reactionEmoji) {
  if (!reactionEmoji) return '';
  if (reactionEmoji.id) return String(reactionEmoji.id);
  return String(reactionEmoji.name || '');
}

function buildReactionRolePayload(panel) {
  const colorInt = parseColorHex(panel.accentColor || '#5865F2');
  const isContainer = panel.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined';

  const roleLines = (panel.reactions || [])
    .map((r) => `${r.emoji} — <@&${r.roleId}>${r.label ? ` *(${r.label})*` : ''}`)
    .join('\n');

  const descParts = [panel.description || 'Aşağıdaki tepkilere tıklayarak rol alabilirsiniz.'];
  if (roleLines) descParts.push(`\n${roleLines}`);
  if (panel.uniqueMode) descParts.push('\n*Bu panelden aynı anda yalnızca 1 rol alabilirsiniz.*');
  const fullDesc = descParts.join('\n');

  if (isContainer) {
    try {
      const container = new ContainerBuilder()
        .setAccentColor(colorInt)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${panel.title || 'Emoji Rol Paneli'}`))
        .addSeparatorComponents(new SeparatorBuilder({ divider: true }))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(fullDesc));

      return {
        components: [container],
        flags: MessageFlags?.IsComponentsV2 ?? 32768,
      };
    } catch {}
  }

  const embed = new EmbedBuilder()
    .setColor(colorInt)
    .setTitle(panel.title || 'Emoji Rol Paneli')
    .setDescription(fullDesc)
    .setFooter({ text: 'Midnight Emoji Rol Sistemi' })
    .setTimestamp();

  return { embeds: [embed] };
}

async function sendOrUpdateReactionRoleMessage(client, guildId, panelId) {
  const panel = await getReactionRolePanel(panelId);
  if (!panel || panel.guildId !== guildId) {
    return { success: false, error: 'Emoji rol paneli bulunamadı.' };
  }
  if (!panel.channelId) {
    return { success: false, error: 'Hedef metin kanalı seçilmemiş.' };
  }
  if (!Array.isArray(panel.reactions) || panel.reactions.length === 0) {
    return { success: false, error: 'En az bir emoji-rol eşleşmesi eklemelisiniz.' };
  }

  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

  const channel =
    guild.channels.cache.get(panel.channelId) ||
    (await guild.channels.fetch(panel.channelId).catch(() => null));
  if (!channel || channel.guildId !== guild.id || !channel.isTextBased()) {
    return { success: false, error: 'Seçilen metin kanalı bulunamadı.' };
  }

  let targetMsg = null;

  if (panel.messageId) {
    targetMsg = await channel.messages.fetch(panel.messageId).catch(() => null);
  }

  if (panel.existingMessage && !targetMsg) {
    return { success: false, error: 'Belirtilen mevcut mesaj ID bu kanalda bulunamadı.' };
  }

  if (targetMsg && !panel.existingMessage) {
    await targetMsg.edit(buildReactionRolePayload(panel)).catch(() => null);
  } else if (!targetMsg) {
    targetMsg = await channel.send(buildReactionRolePayload(panel)).catch(() => null);
    if (!targetMsg) {
      return { success: false, error: 'Kanala mesaj gönderilemedi. Bot yetkilerini kontrol edin.' };
    }
  }

  // Tepkileri sırayla ekle
  for (const r of panel.reactions) {
    const reactTarget = getEmojiKey(r.emoji);
    await targetMsg.react(reactTarget).catch(() => {});
  }

  const updated = await saveReactionRolePanel(guildId, {
    ...panel,
    messageId: targetMsg.id,
  });

  return { success: true, panel: updated, messageId: targetMsg.id };
}

async function handleReactionRoleToggle(reaction, user, isAdd) {
  if (!reaction || !user || user.bot) return;

  try {
    if (reaction.partial) await reaction.fetch().catch(() => null);
    if (reaction.message?.partial) await reaction.message.fetch().catch(() => null);
  } catch {
    return;
  }

  const message = reaction.message;
  const guild = message?.guild;
  if (!guild || !message?.id) return;

  const panel = await getReactionRolePanelByMessage(guild.id, message.id);
  if (!panel || !Array.isArray(panel.reactions) || panel.reactions.length === 0) return;

  const incomingKey = getDiscordReactionKey(reaction.emoji);
  const matched = panel.reactions.find((r) => getEmojiKey(r.emoji) === incomingKey);
  if (!matched) return;

  const member =
    guild.members.cache.get(user.id) ||
    (await guild.members.fetch(user.id).catch(() => null));
  if (!member) return;

  const botMember = guild.members.me || (await guild.members.fetchMe().catch(() => null));
  const targetRole =
    guild.roles.cache.get(matched.roleId) ||
    (await guild.roles.fetch(matched.roleId).catch(() => null));
  if (!targetRole) return;
  if (botMember && targetRole.position >= botMember.roles.highest.position) return;

  if (isAdd) {
    if (panel.uniqueMode) {
      const otherRoleIds = panel.reactions
        .map((r) => r.roleId)
        .filter((rid) => rid && rid !== targetRole.id && member.roles.cache.has(rid));
      for (const rid of otherRoleIds) {
        await member.roles.remove(rid, 'Emoji Rol (Tekil Seçim)').catch(() => {});
      }
    }
    if (!member.roles.cache.has(targetRole.id)) {
      await member.roles.add(targetRole, 'Emoji Rol Eklendi').catch(() => {});
    }
  } else {
    if (member.roles.cache.has(targetRole.id)) {
      await member.roles.remove(targetRole, 'Emoji Rol Kaldırıldı').catch(() => {});
    }
  }
}

module.exports = {
  getEmojiKey,
  getDiscordReactionKey,
  sendOrUpdateReactionRoleMessage,
  handleReactionRoleToggle,
};
