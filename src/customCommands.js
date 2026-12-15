const Discord = require('discord.js');
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
  PermissionsBitField,
} = Discord;
const { getCustomSlashCommands } = require('./db');
const logger = require('./logger');

const customCmdCooldowns = new Map();

function applyPlaceholders(text, interaction) {
  if (!text) return '';
  const guild = interaction.guild;
  const user = interaction.user;
  const channelName = interaction.channel?.name ? `#${interaction.channel.name}` : '#kanal';
  return String(text)
    .replace(/<kullanıcıetiket>/gi, `<@${user.id}>`)
    .replace(/<kullanıcı>/gi, `<@${user.id}>`)
    .replace(/<kullanıcıadı>/gi, user.username)
    .replace(/<sunucuadı>/gi, guild?.name || 'Sunucu')
    .replace(/<üyesayısı>/gi, String(guild?.memberCount || 0))
    .replace(/<kanaladı>/gi, channelName);
}

/**
 * Sunucuya özel aktif slash komutlarını Discord'a anında senkronize eder.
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
 * Sunucuya özel slash komutu çalıştırır. Eşleşme yoksa false döner.
 */
async function handleCustomSlashCommand(interaction) {
  if (!interaction?.guildId || !interaction.commandName) return false;

  const commands = await getCustomSlashCommands(interaction.guildId);
  const cmd = commands.find((c) => c.enabled && c.name === interaction.commandName);
  if (!cmd) return false;

  // Rol yetkisi kontrolü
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

  // Bekleme süresi (Cooldown)
  if (cmd.cooldownSeconds > 0) {
    const cdKey = `${interaction.guildId}_${cmd.name}_${interaction.user.id}`;
    const now = Date.now();
    const expiresAt = customCmdCooldowns.get(cdKey) || 0;
    if (now < expiresAt) {
      const left = Math.ceil((expiresAt - now) / 1000);
      await interaction.reply({
        content: `⏳ Bu komutu tekrar kullanmak için **${left} saniye** bekleyin.`,
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }
    customCmdCooldowns.set(cdKey, now + cmd.cooldownSeconds * 1000);
  }

  const baseFlags = cmd.ephemeral ? MessageFlags.Ephemeral : 0;

  if (cmd.messageType === 'NORMAL') {
    const content = applyPlaceholders(cmd.normalContent || 'Merhaba <kullanıcıetiket>!', interaction).slice(0, 2000);
    await interaction.reply({
      content: content || 'Merhaba!',
      ...(baseFlags ? { flags: baseFlags } : {}),
    });
    return true;
  }

  if (cmd.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined') {
    const title = applyPlaceholders(cmd.containerTitle || `/${cmd.name}`, interaction);
    const body = applyPlaceholders(cmd.containerText || 'Özel komut yanıtı.', interaction);
    const sub = applyPlaceholders(cmd.containerSubText || '', interaction);

    const container = new ContainerBuilder()
      .setAccentColor(parseInt((cmd.embedColor || '#5865F2').replace('#', ''), 16) || 0x5865f2)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${title}`))
      .addSeparatorComponents(new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 }))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(body));

    if (sub) {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${sub}`));
    }

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2 | baseFlags,
    });
    return true;
  }

  // Varsayılan: EMBED
  const embed = new EmbedBuilder()
    .setColor(cmd.embedColor || '#5865F2')
    .setDescription(applyPlaceholders(cmd.embedDescription || 'Özel komut yanıtı.', interaction).slice(0, 4000));

  if (cmd.embedTitle) {
    embed.setTitle(applyPlaceholders(cmd.embedTitle, interaction).slice(0, 256));
  }
  if (cmd.embedFooter) {
    embed.setFooter({ text: applyPlaceholders(cmd.embedFooter, interaction).slice(0, 2048) });
  }

  await interaction.reply({
    embeds: [embed],
    ...(baseFlags ? { flags: baseFlags } : {}),
  });
  return true;
}

module.exports = {
  syncGuildCustomCommands,
  handleCustomSlashCommand,
};
