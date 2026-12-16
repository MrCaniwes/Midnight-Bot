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

function getAvatarUrl(user) {
  if (!user || typeof user.displayAvatarURL !== 'function') return '';
  try {
    return user.displayAvatarURL({ extension: 'png', size: 256 }) || '';
  } catch {
    return '';
  }
}

function getGuildIconUrl(guild) {
  if (!guild || typeof guild.iconURL !== 'function') return '';
  try {
    return guild.iconURL({ extension: 'png', size: 256 }) || '';
  } catch {
    return '';
  }
}

function resolveThumbnailUrl(raw, { user, targetUser, guild }) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val === 'AUTHOR_AVATAR') return getAvatarUrl(user);
  if (val === 'TARGET_AVATAR') return getAvatarUrl(targetUser) || getAvatarUrl(user);
  if (val === 'SERVER_ICON') return getGuildIconUrl(guild);
  return val;
}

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

async function executeSafeModActions(guild, actorMember, channel, actions, cmdLabel) {
  if (!guild || !actorMember || !Array.isArray(actions) || actions.length === 0) return;

  for (const act of actions.slice(0, 2)) {
    try {
      if (act.type === 'BULK_DELETE') {
        const canManageMsgs =
          actorMember.permissions?.has?.(PermissionsBitField.Flags.ManageMessages) ||
          actorMember.permissions?.has?.(PermissionsBitField.Flags.Administrator);
        if (!canManageMsgs) continue;
        if (channel && channel.guildId === guild.id && typeof channel.bulkDelete === 'function') {
          await channel.bulkDelete(act.count, true).catch(() => null);
        }
      } else if (act.type === 'TIMEOUT') {
        const canModerate =
          actorMember.permissions?.has?.(PermissionsBitField.Flags.ModerateMembers) ||
          actorMember.permissions?.has?.(PermissionsBitField.Flags.Administrator);
        if (!canModerate) continue;
        if (!act.userId || act.userId === actorMember.id || act.userId === guild.ownerId) continue;

        const targetMember =
          guild.members.cache.get(act.userId) ||
          (await guild.members.fetch(act.userId).catch(() => null));
        if (!targetMember) continue;
        if (targetMember.permissions?.has?.(PermissionsBitField.Flags.Administrator)) continue;
        if (!targetMember.moderatable) continue;
        if (actorMember.id !== guild.ownerId) {
          const cmp = actorMember.roles?.highest?.comparePositionTo?.(targetMember.roles?.highest) ?? 0;
          if (cmp <= 0) continue;
        }

        const durationMs = act.minutes === 0 ? null : act.minutes * 60 * 1000;
        await targetMember.timeout(durationMs, `${cmdLabel}: ${act.reason}`).catch(() => null);
      }
    } catch {}
  }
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
async function syncGuildCustomCommands(client, guildId, { silent = false } = {}) {
  if (!client || !guildId) return { synced: 0, skipped: [] };
  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) {
    return { synced: 0, skipped: [], error: 'Bot bu sunucuda bulunamadı.' };
  }

  const allCmds = await getCustomSlashCommands(guildId);
  const activeCmds = allCmds.filter((c) => c.enabled && (c.triggerType || 'SLASH') === 'SLASH');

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
        } else if (opt.type === 'ROLE') {
          builder.addRoleOption((o) => o.setName(opt.name).setDescription(optDesc).setRequired(req));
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
  return { synced: payload.length, skipped };
}

/**
 * Sunucuya özel slash komutu güvenli sınırlarla çalıştırır. Eşleşme yoksa false döner.
 */
async function handleCustomSlashCommand(interaction) {
  if (!interaction?.guildId || !interaction.commandName) return false;

  const commands = await getCustomSlashCommands(interaction.guildId);
  const cmd = commands.find(
    (c) => c.enabled && (c.triggerType || 'SLASH') === 'SLASH' && c.name === interaction.commandName
  );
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
  let targetRole = null;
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
    } else if (opt.type === 'ROLE') {
      const r = interaction.options.getRole(opt.name);
      if (r) {
        if (!targetRole) targetRole = r;
        optionMap[opt.name] = `<@&${r.id}>`;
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
  let scriptAborted = false;
  let scriptChannelMessages = [];
  let scriptDmMessages = [];
  let scriptDeleteInSeconds = 0;

  if (cmd.messageType === 'SCRIPT') {
    const targetMemberObj =
      targetUser && interaction.guild
        ? interaction.guild.members.cache.get(targetUser.id) ||
          (await interaction.guild.members.fetch(targetUser.id).catch(() => null))
        : null;

    const scriptRes = await evaluateBdfdScript(cmd.scriptCode || '', {
      username: interaction.user.username,
      userId: interaction.user.id,
      targetName: targetUser?.username || interaction.user.username,
      targetId: targetUser?.id || interaction.user.id,
      targetRoleId: targetRole?.id || '',
      targetRoleName: targetRole?.name || '',
      serverName: interaction.guild?.name || 'Sunucu',
      serverId: interaction.guildId,
      memberCount: interaction.guild?.memberCount || 0,
      boostCount: interaction.guild?.premiumSubscriptionCount || 0,
      roleCount: interaction.guild?.roles?.cache?.size || 0,
      channelName: interaction.channel?.name || 'kanal',
      channelId: interaction.channelId,
      authorAvatar: getAvatarUrl(interaction.user),
      targetAvatar: getAvatarUrl(targetUser) || getAvatarUrl(interaction.user),
      serverIcon: getGuildIconUrl(interaction.guild),
      optionMap,
      memberRoleIds: interaction.member?.roles?.cache ? Array.from(interaction.member.roles.cache.keys()) : [],
      targetRoleIds: targetMemberObj?.roles?.cache ? Array.from(targetMemberObj.roles.cache.keys()) : [],
      memberPermissions: interaction.member?.permissions?.toArray?.() || [],
    });

    scriptAborted = Boolean(scriptRes.aborted);
    if (scriptAborted) effectiveSendDm = false;
    if (scriptRes.ephemeral) effectiveEphemeral = true;
    if (!scriptAborted && scriptRes.sendDm) effectiveSendDm = true;
    if (!scriptAborted && scriptRes.reactions?.length) extraReactions = scriptRes.reactions;
    if (!scriptAborted && Array.isArray(scriptRes.channelMessages)) {
      scriptChannelMessages = scriptRes.channelMessages;
    }
    if (!scriptAborted && Array.isArray(scriptRes.dmMessages)) {
      scriptDmMessages = scriptRes.dmMessages;
    }
    if (!scriptAborted && Number(scriptRes.deleteInSeconds) > 0) {
      scriptDeleteInSeconds = Number(scriptRes.deleteInSeconds);
    }

    // Script içi güvenli moderasyon aksiyonları ($bulkDelete, $timeout) — yanıt silinmesin diye önce çalışır
    if (!scriptAborted && Array.isArray(scriptRes.modActions) && scriptRes.modActions.length > 0) {
      await executeSafeModActions(
        interaction.guild,
        interaction.member,
        interaction.channel,
        scriptRes.modActions,
        `BDFD Script: /${cmd.name}`
      );
    }

    // Script içi güvenli rol aksiyonları ($giveRole, $takeRole, $toggleRole)
    if (Array.isArray(scriptRes.roleActions) && scriptRes.roleActions.length > 0) {
      const me = interaction.guild.members.me || (await interaction.guild.members.fetchMe().catch(() => null));
      const canTargetOther =
        allowedRoles.length > 0 ||
        interaction.member?.permissions?.has?.(PermissionsBitField.Flags.ManageRoles) ||
        interaction.member?.permissions?.has?.(PermissionsBitField.Flags.Administrator);

      for (const act of scriptRes.roleActions.slice(0, 2)) {
        try {
          const role = interaction.guild.roles.cache.get(act.roleId);
          const wantedUid =
            act.targetUserId && canTargetOther
              ? act.targetUserId
              : targetUser && canTargetOther
                ? targetUser.id
                : interaction.user.id;
          const targetMember =
            wantedUid === interaction.user.id
              ? interaction.member
              : await interaction.guild.members.fetch(wantedUid).catch(() => null);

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
      !scriptAborted &&
      scriptRes.embed &&
      (scriptRes.embed.title ||
        scriptRes.embed.description ||
        scriptRes.embed.footer ||
        scriptRes.embed.image ||
        scriptRes.embed.thumbnail ||
        scriptRes.embed.author?.name ||
        scriptRes.embed.fields?.length > 0);

    let scriptEmbed = null;
    if (scriptHasEmbed) {
      scriptEmbed = new EmbedBuilder().setColor(scriptRes.embed.color || cmd.embedColor || '#5865F2');
      if (scriptRes.embed.title) scriptEmbed.setTitle(scriptRes.embed.title);
      if (scriptRes.embed.description) scriptEmbed.setDescription(scriptRes.embed.description);
      if (scriptRes.embed.footer) scriptEmbed.setFooter({ text: scriptRes.embed.footer });
      if (scriptRes.embed.image) scriptEmbed.setImage(scriptRes.embed.image);
      if (scriptRes.embed.thumbnail) scriptEmbed.setThumbnail(scriptRes.embed.thumbnail);
      if (scriptRes.embed.author?.name) {
        scriptEmbed.setAuthor({
          name: scriptRes.embed.author.name,
          ...(scriptRes.embed.author.iconURL ? { iconURL: scriptRes.embed.author.iconURL } : {}),
        });
      }
      if (scriptRes.embed.timestamp) scriptEmbed.setTimestamp();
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
    const resolvedThumb = resolveThumbnailUrl(cmd.embedThumbnail, {
      user: interaction.user,
      targetUser,
      guild: interaction.guild,
    });
    if (resolvedThumb) embed.setThumbnail(resolvedThumb);

    dmEmbed = embed;
    replyPayload = {
      ...replyPayload,
      embeds: [embed],
      ...(linkRow ? { components: [linkRow] } : {}),
      ...(baseFlags ? { flags: baseFlags } : {}),
    };
  }

  await interaction.reply(replyPayload);

  if (!scriptAborted && scriptDeleteInSeconds > 0 && !effectiveEphemeral) {
    setTimeout(() => {
      interaction.deleteReply().catch(() => {});
    }, scriptDeleteInSeconds * 1000);
  }

  if (effectiveSendDm && !scriptAborted) {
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

  if (!scriptAborted && scriptChannelMessages.length > 0 && interaction.guild) {
    for (const cMsg of scriptChannelMessages.slice(0, 1)) {
      try {
        const ch = interaction.guild.channels.cache.get(cMsg.channelId);
        if (ch && ch.guildId === interaction.guildId && ch.isTextBased()) {
          await ch.send({
            content: cMsg.content.slice(0, 2000),
            allowedMentions: { parse: ['users'] },
          }).catch(() => null);
        }
      } catch {}
    }
  }

  if (!scriptAborted && scriptDmMessages.length > 0 && interaction.guild) {
    for (const dMsg of scriptDmMessages.slice(0, 1)) {
      try {
        const gm =
          interaction.guild.members.cache.get(dMsg.userId) ||
          (await interaction.guild.members.fetch(dMsg.userId).catch(() => null));
        if (gm?.user && !gm.user.bot) {
          await gm.user.send({ content: dMsg.content.slice(0, 2000) }).catch(() => null);
        }
      } catch {}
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

/**
 * Olay tabanlı özel komutları (MEMBER_JOIN, MEMBER_LEAVE, MESSAGE_PREFIX) güvenli şekilde çalıştırır.
 */
async function handleCustomEventTrigger(client, triggerType, eventCtx = {}) {
  const guild = eventCtx.guild;
  if (!guild?.id || !triggerType) return false;
  const user = eventCtx.user || eventCtx.member?.user;
  if (user?.bot) return false;

  const allCmds = await getCustomSlashCommands(guild.id);
  const matching = allCmds.filter((c) => c.enabled && c.triggerType === triggerType);
  if (matching.length === 0) return false;

  if (triggerType === 'MESSAGE_PREFIX') {
    const message = eventCtx.message;
    const contentRaw = String(message?.content || '').trim();
    if (!contentRaw) return false;
    const firstWord = contentRaw.split(/\s+/)[0].toLowerCase();

    const matchedCmd = matching.find((c) => {
      const pref = String(c.triggerValue || '').trim().toLowerCase();
      return pref.length >= 2 && firstWord === pref;
    });
    if (!matchedCmd) return false;

    const allowedChannels = String(matchedCmd.allowedChannelIds || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (allowedChannels.length > 0 && !allowedChannels.includes(message.channel.id)) return false;

    const allowedRoles = String(matchedCmd.allowedRoleIds || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (allowedRoles.length > 0) {
      const isAdmin = message.member?.permissions?.has?.(PermissionsBitField.Flags.Administrator);
      const hasAllowedRole = allowedRoles.some((rid) => message.member?.roles?.cache?.has?.(rid));
      if (!isAdmin && !hasAllowedRole) return false;
    }

    const effectiveCooldown = Math.max(3, Number(matchedCmd.cooldownSeconds) || 0);
    const cdKey = `ev_${guild.id}_${matchedCmd.id}_${user.id}`;
    const now = Date.now();
    if (now < (customCmdCooldowns.get(cdKey) || 0)) return true;
    customCmdCooldowns.set(cdKey, now + effectiveCooldown * 1000);

    const mentionedTarget = message.mentions?.users?.find((u) => u.id !== client.user?.id && !u.bot) || null;
    const mentionedRole = message.mentions?.roles?.first?.() || null;
    const restText = contentRaw.slice(firstWord.length).trim();
    const restClean = restText.replace(/<@!?\d+>/g, '').trim();

    await runEventScriptAndSend({
      guild,
      member: message.member,
      user,
      channel: message.channel,
      replyToMessage: message,
      cmd: matchedCmd,
      targetUser: mentionedTarget,
      targetRole: mentionedRole,
      optionMap: {
        mesaj: restClean,
        arg1: restClean.split(/\s+/)[0] || '',
        miktar: restClean.match(/\d+/)?.[0] || '0',
      },
      allowedRoles,
    });
    return true;
  }

  // MEMBER_JOIN / MEMBER_LEAVE (sunucu başı olay başına en fazla 3 script)
  for (const cmd of matching.slice(0, 3)) {
    let targetChannel = null;
    if (cmd.targetChannelId) {
      const ch = guild.channels.cache.get(cmd.targetChannelId) || (await guild.channels.fetch(cmd.targetChannelId).catch(() => null));
      if (ch && ch.guildId === guild.id && ch.isTextBased?.()) {
        targetChannel = ch;
      }
    }

    await runEventScriptAndSend({
      guild,
      member: eventCtx.member,
      user,
      channel: targetChannel,
      cmd,
      targetUser: user,
      optionMap: {},
      allowedRoles: ['__EVENT_AUTO__'],
      skipRoleActions: triggerType === 'MEMBER_LEAVE',
    });
  }
  return true;
}

async function runEventScriptAndSend({
  guild,
  member,
  user,
  channel,
  replyToMessage = null,
  cmd,
  targetUser = null,
  targetRole = null,
  optionMap = {},
  allowedRoles = [],
  skipRoleActions = false,
}) {
  const me = guild.members.me || (await guild.members.fetchMe().catch(() => null));
  const canTargetOther =
    allowedRoles.length > 0 ||
    member?.permissions?.has?.(PermissionsBitField.Flags.ManageRoles) ||
    member?.permissions?.has?.(PermissionsBitField.Flags.Administrator);

  let actionSummary = '';
  if (!skipRoleActions && cmd.actionType && cmd.actionType !== 'NONE' && cmd.actionRoleId) {
    try {
      const role = guild.roles.cache.get(cmd.actionRoleId);
      const targetMember =
        targetUser && canTargetOther && targetUser.id !== user?.id
          ? await guild.members.fetch(targetUser.id).catch(() => null)
          : member;
      if (isSafeRoleForAction(role, guild, me) && targetMember?.roles) {
        const hasRole = targetMember.roles.cache.has(role.id);
        if (cmd.actionType === 'ADD_ROLE' || (cmd.actionType === 'TOGGLE_ROLE' && !hasRole)) {
          if (!hasRole) await targetMember.roles.add(role, `Özel Olay/Komut: ${cmd.name}`);
          actionSummary = `✅ <@${targetMember.id}> kullanıcısına <@&${role.id}> rolü verildi.`;
        } else if (cmd.actionType === 'REMOVE_ROLE' || (cmd.actionType === 'TOGGLE_ROLE' && hasRole)) {
          if (hasRole) await targetMember.roles.remove(role, `Özel Olay/Komut: ${cmd.name}`);
          actionSummary = `➖ <@${targetMember.id}> kullanıcısından <@&${role.id}> rolü alındı.`;
        }
      }
    } catch {}
  }

  let payload = { allowedMentions: { parse: ['users'] } };
  let sendDm = Boolean(cmd.sendDm);
  let reactions = [];
  let scriptDeleteInSeconds = 0;
  let linkRow =
    cmd.buttonLabel && cmd.buttonUrl
      ? new ActionRowBuilder().addComponents(
          new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(cmd.buttonLabel.slice(0, 80)).setURL(cmd.buttonUrl)
        )
      : null;

  if (cmd.messageType === 'SCRIPT') {
    const scriptRes = await evaluateBdfdScript(cmd.scriptCode || '', {
      username: user?.username || 'Üye',
      userId: user?.id || '',
      targetName: targetUser?.username || user?.username || 'Üye',
      targetId: targetUser?.id || user?.id || '',
      targetRoleId: targetRole?.id || '',
      targetRoleName: targetRole?.name || '',
      serverName: guild.name,
      serverId: guild.id,
      memberCount: guild.memberCount || 0,
      boostCount: guild.premiumSubscriptionCount || 0,
      roleCount: guild.roles?.cache?.size || 0,
      channelName: channel?.name || 'kanal',
      channelId: channel?.id || '',
      authorAvatar: getAvatarUrl(user),
      targetAvatar: getAvatarUrl(targetUser) || getAvatarUrl(user),
      serverIcon: getGuildIconUrl(guild),
      optionMap,
      memberRoleIds: member?.roles?.cache ? Array.from(member.roles.cache.keys()) : [],
      targetRoleIds: targetUser
        ? Array.from(guild.members.cache.get(targetUser.id)?.roles?.cache?.keys?.() || [])
        : [],
      memberPermissions: member?.permissions?.toArray?.() || [],
    });
    if (scriptRes.aborted) {
      if (replyToMessage && scriptRes.content) {
        await replyToMessage
          .reply({ content: scriptRes.content, allowedMentions: { parse: ['users'] } })
          .catch(() => null);
      }
      return;
    }
    if (scriptRes.sendDm) sendDm = true;
    if (scriptRes.reactions?.length) reactions = scriptRes.reactions;
    if (Number(scriptRes.deleteInSeconds) > 0) {
      scriptDeleteInSeconds = Number(scriptRes.deleteInSeconds);
    }

    if (!skipRoleActions && replyToMessage && Array.isArray(scriptRes.modActions) && scriptRes.modActions.length > 0) {
      await executeSafeModActions(
        guild,
        member,
        channel,
        scriptRes.modActions,
        `BDFD Event: ${cmd.name}`
      );
    }

    if (!skipRoleActions && Array.isArray(scriptRes.roleActions)) {
      for (const act of scriptRes.roleActions.slice(0, 2)) {
        try {
          const role = guild.roles.cache.get(act.roleId);
          const wantedUid =
            act.targetUserId && canTargetOther
              ? act.targetUserId
              : targetUser && canTargetOther
                ? targetUser.id
                : user?.id;
          const targetMember =
            wantedUid === user?.id ? member : await guild.members.fetch(wantedUid).catch(() => null);
          if (!isSafeRoleForAction(role, guild, me) || !targetMember?.roles) continue;
          const hasRole = targetMember.roles.cache.has(role.id);
          if (act.type === 'ADD_ROLE' || (act.type === 'TOGGLE_ROLE' && !hasRole)) {
            if (!hasRole) await targetMember.roles.add(role, `BDFD Event: ${cmd.name}`);
          } else if (act.type === 'REMOVE_ROLE' || (act.type === 'TOGGLE_ROLE' && hasRole)) {
            if (hasRole) await targetMember.roles.remove(role, `BDFD Event: ${cmd.name}`);
          }
        } catch {}
      }
    }

    const hasEmbed =
      scriptRes.embed &&
      (scriptRes.embed.title ||
        scriptRes.embed.description ||
        scriptRes.embed.footer ||
        scriptRes.embed.image ||
        scriptRes.embed.thumbnail ||
        scriptRes.embed.author?.name ||
        scriptRes.embed.fields?.length > 0);
    let embed = null;
    if (hasEmbed) {
      embed = new EmbedBuilder().setColor(scriptRes.embed.color || cmd.embedColor || '#5865F2');
      if (scriptRes.embed.title) embed.setTitle(scriptRes.embed.title);
      if (scriptRes.embed.description) embed.setDescription(scriptRes.embed.description);
      if (scriptRes.embed.footer) embed.setFooter({ text: scriptRes.embed.footer });
      if (scriptRes.embed.image) embed.setImage(scriptRes.embed.image);
      if (scriptRes.embed.thumbnail) embed.setThumbnail(scriptRes.embed.thumbnail);
      if (scriptRes.embed.author?.name) {
        embed.setAuthor({
          name: scriptRes.embed.author.name,
          ...(scriptRes.embed.author.iconURL ? { iconURL: scriptRes.embed.author.iconURL } : {}),
        });
      }
      if (scriptRes.embed.timestamp) embed.setTimestamp();
      if (scriptRes.embed.fields?.length > 0) embed.addFields(scriptRes.embed.fields);
    }
    if (scriptRes.buttons?.length > 0) {
      linkRow = new ActionRowBuilder().addComponents(
        ...scriptRes.buttons.slice(0, 2).map((b) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(b.label).setURL(b.url))
      );
    }
    payload = {
      ...payload,
      ...(scriptRes.content ? { content: scriptRes.content } : {}),
      ...(embed ? { embeds: [embed] } : {}),
      ...(linkRow ? { components: [linkRow] } : {}),
    };
  } else {
    const fakeInteraction = { guild, user, channel };
    const phCtx = { optionMap, targetUser, actionSummary };
    if (cmd.messageType === 'NORMAL') {
      const raw = pickVariant(cmd.normalContent || '', cmd.randomReplies);
      const content = applyPlaceholders(raw, fakeInteraction, phCtx).slice(0, 2000);
      if (content) payload.content = content;
    } else {
      const rawDesc = pickVariant(cmd.embedDescription || cmd.containerText || '', cmd.randomReplies);
      const desc = applyPlaceholders(rawDesc, fakeInteraction, phCtx).slice(0, 4000);
      const title = applyPlaceholders(cmd.embedTitle || cmd.containerTitle || '', fakeInteraction, phCtx).slice(0, 256);
      if (title || desc) {
        const embed = new EmbedBuilder().setColor(cmd.embedColor || '#5865F2');
        if (title) embed.setTitle(title);
        if (desc) embed.setDescription(desc);
        if (cmd.embedFooter) embed.setFooter({ text: applyPlaceholders(cmd.embedFooter, fakeInteraction, phCtx).slice(0, 2048) });
        if (cmd.embedImage) embed.setImage(cmd.embedImage);
        const resolvedThumb = resolveThumbnailUrl(cmd.embedThumbnail, { user, targetUser, guild });
        if (resolvedThumb) embed.setThumbnail(resolvedThumb);
        payload.embeds = [embed];
      }
    }
    if (linkRow) payload.components = [linkRow];
  }

  const hasSendableBody = Boolean(payload.content || payload.embeds?.length);
  if (hasSendableBody) {
    let sentMsg = null;
    if (replyToMessage) {
      sentMsg = await replyToMessage.reply(payload).catch(() => null);
    } else if (channel) {
      sentMsg = await channel.send(payload).catch(() => null);
    }
    if (sentMsg && reactions.length > 0) {
      for (const em of reactions.slice(0, 3)) {
        await sentMsg.react(em).catch(() => {});
      }
    }
    if (sentMsg && scriptDeleteInSeconds > 0) {
      setTimeout(() => {
        sentMsg.delete().catch(() => {});
      }, scriptDeleteInSeconds * 1000);
    }
    if (sendDm && user && !user.bot) {
      user.send(payload).catch(() => {});
    }
  }
}

module.exports = {
  syncGuildCustomCommands,
  handleCustomSlashCommand,
  handleCustomEventTrigger,
  isSafeRoleForAction,
};
