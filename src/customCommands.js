const Discord = require('discord.js');
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
  PermissionsBitField,
} = Discord;
const { getCustomSlashCommands } = require('./db');
const { evaluateBdfdScript } = require('./bdfdEngine');
const logger = require('./logger');

const customCmdCooldowns = new Map();

const DANGEROUS_ROLE_PERMS = [
  PermissionsBitField.Flags.Administrator,
  PermissionsBitField.Flags.ManageGuild,
  PermissionsBitField.Flags.ManageRoles,
  PermissionsBitField.Flags.BanMembers,
  PermissionsBitField.Flags.KickMembers,
  PermissionsBitField.Flags.ManageChannels,
  PermissionsBitField.Flags.ManageWebhooks,
];

function isSafeRoleForAction(role, guild, me) {
  if (!role || role.managed || role.id === guild?.id) return false;
  if (me && role.position >= me.roles.highest.position) return false;
  return !DANGEROUS_ROLE_PERMS.some((perm) => role.permissions.has(perm));
}

function sanitizeArgValue(str) {
  return String(str ?? '')
    .replace(/@everyone/gi, '@\u200beveryone')
    .replace(/@here/gi, '@\u200bhere');
}

function pickVariant(text, randomReplies) {
  const str = String(text || '');
  if (!randomReplies || !str.includes('|||')) return str;
  const parts = str
    .split('|||')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return str;
  return parts[Math.floor(Math.random() * parts.length)];
}

function applyPlaceholders(text, interaction, { optionMap = {}, targetUser = null, actionSummary = '' } = {}) {
  if (!text) return '';
  const guild = interaction.guild;
  const user = interaction.user;
  const channelName = interaction.channel?.name ? `#${interaction.channel.name}` : '#kanal';

  let out = String(text)
    .replace(/<kullanıcıetiket>/gi, `<@${user.id}>`)
    .replace(/<kullanıcı>/gi, `<@${user.id}>`)
    .replace(/<kullanıcıadı>/gi, user.username)
    .replace(/<sunucuadı>/gi, guild?.name || 'Sunucu')
    .replace(/<üyesayısı>/gi, String(guild?.memberCount || 0))
    .replace(/<kanaladı>/gi, channelName)
    .replace(/<hedefetiket>/gi, targetUser ? `<@${targetUser.id}>` : `<@${user.id}>`)
    .replace(/<hedefadı>/gi, targetUser ? targetUser.username : user.username)
    .replace(/<aksiyon>/gi, actionSummary || '');

  for (const [optName, optVal] of Object.entries(optionMap)) {
    const escaped = optName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\{arg:${escaped}\\}|<secenek:${escaped}>`, 'gi'), optVal);
  }
  return out;
}

/**
 * Sunucuya özel aktif slash komutlarını ve seçeneklerini Discord'a anında senkronize eder.
 */
async function syncGuildCustomCommands(client, guildId) {
  if (!client || !guildId) return { synced: 0, skipped: [] };
  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) {
    return { synced: 0, skipped: [], error: 'Bot bu sunucuda bulunamadı.' };
  }

  const allCmds = await getCustomSlashCommands(guildId);
  const activeCmds = allCmds.filter((c) => c.enabled);

  const payload = [];
  const skipped = [];

  for (const cmd of activeCmds) {
    if (!cmd.name || client.commands?.has(cmd.name)) {
      skipped.push(cmd.name);
      continue;
    }
    try {
      const builder = new SlashCommandBuilder()
        .setName(cmd.name)
        .setDescription((cmd.description || 'Özel sunucu komutu').slice(0, 100));

      const opts = Array.isArray(cmd.options) ? cmd.options.slice(0, 3) : [];
      for (const opt of opts) {
        if (!opt?.name) continue;
        const optDesc = (opt.description || 'Seçenek değeri').slice(0, 100);
        const req = Boolean(opt.required);
        if (opt.type === 'USER') {
          builder.addUserOption((o) => o.setName(opt.name).setDescription(optDesc).setRequired(req));
        } else if (opt.type === 'INTEGER') {
          builder.addIntegerOption((o) => o.setName(opt.name).setDescription(optDesc).setRequired(req));
        } else if (opt.type === 'CHANNEL') {
          builder.addChannelOption((o) => o.setName(opt.name).setDescription(optDesc).setRequired(req));
        } else {
          builder.addStringOption((o) =>
            o.setName(opt.name).setDescription(optDesc).setRequired(req).setMaxLength(300)
          );
        }
      }

      payload.push(builder.toJSON());
    } catch {
      skipped.push(cmd.name);
    }
  }

  await guild.commands.set(payload);
  logger.info('CUSTOM_CMD', `${guild.name} için ${payload.length} özel slash komutu Discord'a senkronize edildi.`);
  return { synced: payload.length, skipped };
}

/**
 * Sunucuya özel slash komutu güvenli sınırlarla çalıştırır. Eşleşme yoksa false döner.
 */
async function handleCustomSlashCommand(interaction) {
  if (!interaction?.guildId || !interaction.commandName) return false;

  const commands = await getCustomSlashCommands(interaction.guildId);
  const cmd = commands.find((c) => c.enabled && c.name === interaction.commandName);
  if (!cmd) return false;

  // 1. Kanal kısıtlaması kontrolü
  const allowedChannels = String(cmd.allowedChannelIds || '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
  if (allowedChannels.length > 0 && !allowedChannels.includes(interaction.channelId)) {
    await interaction.reply({
      content: '🚫 Bu komut bu kanalda kullanılamaz.',
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  // 2. Rol yetkisi kontrolü
  const allowedRoles = String(cmd.allowedRoleIds || '')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);

  if (allowedRoles.length > 0) {
    const isAdmin = interaction.member?.permissions?.has?.(PermissionsBitField.Flags.Administrator);
    const hasAllowedRole = allowedRoles.some((rid) => interaction.member?.roles?.cache?.has?.(rid));
    if (!isAdmin && !hasAllowedRole) {
      await interaction.reply({
        content: '🔒 Bu özel komutu kullanmak için gerekli role sahip değilsiniz.',
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }
  }

  // 3. Anti-spam bekleme süresi (en az 2 saniye)
  const effectiveCooldown = Math.max(2, Number(cmd.cooldownSeconds) || 0);
  const cdKey = `${interaction.guildId}_${cmd.name}_${interaction.user.id}`;
  const now = Date.now();
  if (customCmdCooldowns.size > 2000) {
    for (const [k, exp] of customCmdCooldowns.entries()) {
      if (now >= exp) customCmdCooldowns.delete(k);
    }
  }
  const expiresAt = customCmdCooldowns.get(cdKey) || 0;
  if (now < expiresAt) {
    const left = Math.ceil((expiresAt - now) / 1000);
    await interaction.reply({
      content: `⏳ Bu komutu tekrar kullanmak için **${left} saniye** bekleyin.`,
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }
  customCmdCooldowns.set(cdKey, now + effectiveCooldown * 1000);

  // 4. Parametreleri topla
  const optionMap = {};
  let targetUser = null;
  for (const opt of Array.isArray(cmd.options) ? cmd.options : []) {
    if (!opt?.name) continue;
    if (opt.type === 'USER') {
      const u = interaction.options.getUser(opt.name);
      if (u) {
        if (!targetUser) targetUser = u;
        optionMap[opt.name] = `<@${u.id}>`;
      } else {
        optionMap[opt.name] = '';
      }
    } else if (opt.type === 'CHANNEL') {
      const ch = interaction.options.getChannel(opt.name);
      optionMap[opt.name] = ch ? `<#${ch.id}>` : '';
    } else if (opt.type === 'INTEGER') {
      const num = interaction.options.getInteger(opt.name);
      optionMap[opt.name] = num !== null && num !== undefined ? String(num) : '';
    } else {
      const str = interaction.options.getString(opt.name);
      optionMap[opt.name] = str ? sanitizeArgValue(str) : '';
    }
  }

  // 5. Güvenli Rol Aksiyonu (Administrator/yetkili rolleri engeller)
  let actionSummary = '';
  if (cmd.actionType && cmd.actionType !== 'NONE' && cmd.actionRoleId) {
    try {
      const me = interaction.guild.members.me || (await interaction.guild.members.fetchMe().catch(() => null));
      const role = interaction.guild.roles.cache.get(cmd.actionRoleId);
      if (!isSafeRoleForAction(role, interaction.guild, me)) {
        actionSummary = '⚠️ Seçili rol güvenlik gereği bu komutla verilemez/alınamaz.';
      } else {
        const canTargetOther =
          allowedRoles.length > 0 ||
          interaction.member?.permissions?.has?.(PermissionsBitField.Flags.ManageRoles) ||
          interaction.member?.permissions?.has?.(PermissionsBitField.Flags.Administrator);
        const targetMember =
          targetUser && canTargetOther
            ? await interaction.guild.members.fetch(targetUser.id).catch(() => null)
            : interaction.member;

        if (targetMember?.roles) {
          const hasRole = targetMember.roles.cache.has(role.id);
          if (cmd.actionType === 'ADD_ROLE' || (cmd.actionType === 'TOGGLE_ROLE' && !hasRole)) {
            if (!hasRole) await targetMember.roles.add(role, `Özel Slash Komut: /${cmd.name}`);
            actionSummary = `✅ <@${targetMember.id}> kullanıcısına <@&${role.id}> rolü verildi.`;
          } else if (cmd.actionType === 'REMOVE_ROLE' || (cmd.actionType === 'TOGGLE_ROLE' && hasRole)) {
            if (hasRole) await targetMember.roles.remove(role, `Özel Slash Komut: /${cmd.name}`);
            actionSummary = `➖ <@${targetMember.id}> kullanıcısından <@&${role.id}> rolü alındı.`;
          }
        }
      }
    } catch {
      actionSummary = '⚠️ Rol işlemi sırasında yetki hatası oluştu.';
    }
  }

  const phCtx = { optionMap, targetUser, actionSummary };
  const baseFlags = cmd.ephemeral ? MessageFlags.Ephemeral : 0;
  const linkRow =
    cmd.buttonLabel && cmd.buttonUrl
      ? new ActionRowBuilder().addComponents(
          new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(cmd.buttonLabel.slice(0, 80)).setURL(cmd.buttonUrl)
        )
      : null;

  let replyPayload = { allowedMentions: { parse: ['users'] } };
  let dmEmbed = null;
  let dmText = '';
  let effectiveSendDm = Boolean(cmd.sendDm);
  let effectiveEphemeral = Boolean(cmd.ephemeral);
  let extraReactions = [];
  let effectiveLinkRow = linkRow;

  if (cmd.messageType === 'SCRIPT') {
    const scriptRes = evaluateBdfdScript(cmd.scriptCode || '', {
      username: interaction.user.username,
      userId: interaction.user.id,
      targetName: targetUser?.username || interaction.user.username,
      targetId: targetUser?.id || interaction.user.id,
      serverName: interaction.guild?.name || 'Sunucu',
      serverId: interaction.guildId,
      memberCount: interaction.guild?.memberCount || 0,
      channelName: interaction.channel?.name || 'kanal',
      channelId: interaction.channelId,
      optionMap,
      memberRoleIds: interaction.member?.roles?.cache ? Array.from(interaction.member.roles.cache.keys()) : [],
    });

    if (scriptRes.ephemeral) effectiveEphemeral = true;
    if (scriptRes.sendDm) effectiveSendDm = true;
    if (scriptRes.reactions?.length) extraReactions = scriptRes.reactions;

    // Script içi güvenli rol aksiyonları ($giveRole, $takeRole, $toggleRole)
    if (Array.isArray(scriptRes.roleActions) && scriptRes.roleActions.length > 0) {
      const me = interaction.guild.members.me || (await interaction.guild.members.fetchMe().catch(() => null));
      const canTargetOther =
        allowedRoles.length > 0 ||
        interaction.member?.permissions?.has?.(PermissionsBitField.Flags.ManageRoles) ||
        interaction.member?.permissions?.has?.(PermissionsBitField.Flags.Administrator);
      const targetMember =
        targetUser && canTargetOther
          ? await interaction.guild.members.fetch(targetUser.id).catch(() => null)
          : interaction.member;

      for (const act of scriptRes.roleActions.slice(0, 2)) {
        try {
          const role = interaction.guild.roles.cache.get(act.roleId);
          if (!isSafeRoleForAction(role, interaction.guild, me) || !targetMember?.roles) continue;
          const hasRole = targetMember.roles.cache.has(role.id);
          if (act.type === 'ADD_ROLE' || (act.type === 'TOGGLE_ROLE' && !hasRole)) {
            if (!hasRole) await targetMember.roles.add(role, `BDFD Script: /${cmd.name}`);
          } else if (act.type === 'REMOVE_ROLE' || (act.type === 'TOGGLE_ROLE' && hasRole)) {
            if (hasRole) await targetMember.roles.remove(role, `BDFD Script: /${cmd.name}`);
          }
        } catch {}
      }
    }

    const scriptHasEmbed =
      scriptRes.embed &&
      (scriptRes.embed.title ||
        scriptRes.embed.description ||
        scriptRes.embed.footer ||
        scriptRes.embed.image ||
        scriptRes.embed.thumbnail ||
        scriptRes.embed.fields?.length > 0);

    let scriptEmbed = null;
    if (scriptHasEmbed) {
      scriptEmbed = new EmbedBuilder().setColor(scriptRes.embed.color || cmd.embedColor || '#5865F2');
      if (scriptRes.embed.title) scriptEmbed.setTitle(scriptRes.embed.title);
      if (scriptRes.embed.description) scriptEmbed.setDescription(scriptRes.embed.description);
      if (scriptRes.embed.footer) scriptEmbed.setFooter({ text: scriptRes.embed.footer });
      if (scriptRes.embed.image) scriptEmbed.setImage(scriptRes.embed.image);
      if (scriptRes.embed.thumbnail) scriptEmbed.setThumbnail(scriptRes.embed.thumbnail);
      if (scriptRes.embed.fields?.length > 0) scriptEmbed.addFields(scriptRes.embed.fields);
    }

    if (scriptRes.buttons?.length > 0) {
      effectiveLinkRow = new ActionRowBuilder().addComponents(
        ...scriptRes.buttons
          .slice(0, 2)
          .map((b) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(b.label).setURL(b.url))
      );
    }

    const finalFlags = effectiveEphemeral ? MessageFlags.Ephemeral : 0;
    const textContent = scriptRes.content || (!scriptEmbed ? '✅ Komut çalıştırıldı.' : '');
    dmEmbed = scriptEmbed;
    dmText = textContent;

    replyPayload = {
      ...replyPayload,
      ...(textContent ? { content: textContent } : {}),
      ...(scriptEmbed ? { embeds: [scriptEmbed] } : {}),
      ...(effectiveLinkRow ? { components: [effectiveLinkRow] } : {}),
      ...(finalFlags ? { flags: finalFlags } : {}),
    };
  } else if (cmd.messageType === 'NORMAL') {
    const raw = pickVariant(cmd.normalContent || 'Merhaba <kullanıcıetiket>!', cmd.randomReplies);
    const content = applyPlaceholders(raw, interaction, phCtx).slice(0, 2000) || 'Merhaba!';
    dmText = content;
    replyPayload = {
      ...replyPayload,
      content,
      ...(linkRow ? { components: [linkRow] } : {}),
      ...(baseFlags ? { flags: baseFlags } : {}),
    };
  } else if (cmd.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined') {
    const title = applyPlaceholders(cmd.containerTitle || `/${cmd.name}`, interaction, phCtx);
    const rawBody = pickVariant(cmd.containerText || 'Özel komut yanıtı.', cmd.randomReplies);
    const body = applyPlaceholders(rawBody, interaction, phCtx);
    const sub = applyPlaceholders(cmd.containerSubText || '', interaction, phCtx);
    dmText = `**${title}**\n${body}`;

    const container = new ContainerBuilder()
      .setAccentColor(parseInt((cmd.embedColor || '#5865F2').replace('#', ''), 16) || 0x5865f2)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${title}`))
      .addSeparatorComponents(new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 }))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(body));

    if (sub) {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${sub}`));
    }
    if (linkRow && typeof container.addActionRowComponents === 'function') {
      container.addActionRowComponents(linkRow);
    }

    replyPayload = {
      ...replyPayload,
      components: [container],
      flags: MessageFlags.IsComponentsV2 | baseFlags,
    };
  } else {
    const rawDesc = pickVariant(cmd.embedDescription || 'Özel komut yanıtı.', cmd.randomReplies);
    const embed = new EmbedBuilder()
      .setColor(cmd.embedColor || '#5865F2')
      .setDescription(applyPlaceholders(rawDesc, interaction, phCtx).slice(0, 4000));

    if (cmd.embedTitle) {
      embed.setTitle(applyPlaceholders(cmd.embedTitle, interaction, phCtx).slice(0, 256));
    }
    if (cmd.embedFooter) {
      embed.setFooter({ text: applyPlaceholders(cmd.embedFooter, interaction, phCtx).slice(0, 2048) });
    }
    if (cmd.embedImage) embed.setImage(cmd.embedImage);
    if (cmd.embedThumbnail) embed.setThumbnail(cmd.embedThumbnail);

    dmEmbed = embed;
    replyPayload = {
      ...replyPayload,
      embeds: [embed],
      ...(linkRow ? { components: [linkRow] } : {}),
      ...(baseFlags ? { flags: baseFlags } : {}),
    };
  }

  await interaction.reply(replyPayload);

  if (effectiveSendDm) {
    const dmTarget = targetUser || interaction.user;
    if (dmTarget && !dmTarget.bot) {
      dmTarget
        .send(
          dmEmbed
            ? { embeds: [dmEmbed], ...(effectiveLinkRow ? { components: [effectiveLinkRow] } : {}) }
            : { content: dmText }
        )
        .catch(() => {});
    }
  }

  if ((cmd.autoReactions || extraReactions.length > 0) && !effectiveEphemeral) {
    const emojis = [
      ...extraReactions,
      ...String(cmd.autoReactions || '')
        .split(',')
        .map((e) => e.trim())
        .filter(Boolean),
    ].slice(0, 3);
    if (emojis.length > 0) {
      interaction
        .fetchReply()
        .then(async (msg) => {
          for (const em of emojis) {
            await msg.react(em).catch(() => {});
          }
        })
        .catch(() => {});
    }
  }

  return true;
}

module.exports = {
  syncGuildCustomCommands,
  handleCustomSlashCommand,
  isSafeRoleForAction,
};
