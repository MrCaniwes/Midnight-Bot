const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  EmbedBuilder,
  MessageFlags,
} = require('discord.js');
const {
  getLevelSettings,
  getUserLevel,
  addUserXp,
  updateUserLevel,
  incrementGuildDailyStat,
} = require('./db');

let emojis = {};
try {
  emojis = require('./emojiler.json');
} catch (e) {
  console.warn('emojiler.json okunamadı:', e.message);
}

// In-memory cooldowns map: `${guildId}_${userId}` -> timestamp
const messageCooldowns = new Map();

/**
 * Calculates XP required to advance from `level` to `level + 1`.
 * Formula: 5 * (L^2) + 50 * L + 100
 */
function xpForNextLevel(level) {
  const l = Math.max(0, parseInt(level, 10) || 0);
  return 5 * (l * l) + 50 * l + 100;
}

/**
 * Calculates current level and progress from total accumulated XP.
 */
function calculateLevel(totalXp) {
  let lvl = 0;
  let remaining = Math.max(0, Number(totalXp) || 0);

  while (remaining >= xpForNextLevel(lvl)) {
    remaining -= xpForNextLevel(lvl);
    lvl++;
  }

  const needed = xpForNextLevel(lvl);
  const percent = Math.min(100, Math.max(0, Math.round((remaining / needed) * 100)));

  return {
    level: lvl,
    currentXp: remaining,
    neededXp: needed,
    percent,
  };
}

/**
 * Generates an aesthetic ASCII/Unicode progress bar.
 */
function generateProgressBar(percent, length = 12) {
  const clamped = Math.max(0, Math.min(100, percent));
  const filledCount = Math.round((clamped / 100) * length);
  const emptyCount = length - filledCount;
  return '▰'.repeat(filledCount) + '▱'.repeat(emptyCount);
}

/**
 * Replaces placeholders in level-up message templates.
 */
function replacePlaceholders(template, member, level, totalXp) {
  return (template || '')
    .replace(/<kullanıcı>/gi, `<@${member.id}>`)
    .replace(/<kullanıcıadı>/gi, member.user.username)
    .replace(/<seviye>/gi, String(level))
    .replace(/<sunucu>/gi, member.guild.name)
    .replace(/<xp>/gi, String(totalXp));
}

/**
 * Handles XP gain and level-up detection on message events.
 */
async function handleMessageXp(message) {
  if (!message || !message.guild || !message.author || message.author.bot) return;

  const guildId = message.guild.id;
  const userId = message.author.id;

  try {
    const settings = await getLevelSettings(guildId);
    if (!settings.enabled) return;

    // 1. Channel blacklist check
    if (Array.isArray(settings.ignoredChannelIds) && settings.ignoredChannelIds.includes(message.channel.id)) {
      return;
    }

    // 2. Role blacklist check
    if (Array.isArray(settings.ignoredRoleIds) && settings.ignoredRoleIds.length > 0 && message.member) {
      const hasIgnored = message.member.roles.cache.some((r) => settings.ignoredRoleIds.includes(r.id));
      if (hasIgnored) return;
    }

    // 3. Cooldown check
    const cooldownKey = `${guildId}_${userId}`;
    const now = Date.now();
    const lastTime = messageCooldowns.get(cooldownKey) || 0;
    const cooldownMs = (settings.cooldownSeconds || 60) * 1000;

    if (now - lastTime < cooldownMs) {
      return;
    }
    messageCooldowns.set(cooldownKey, now);

    // 4. Calculate XP with booster multiplier
    const min = settings.minXp || 15;
    const max = Math.max(min, settings.maxXp || 25);
    let baseAward = Math.floor(Math.random() * (max - min + 1)) + min;

    // Check if user is boosting the server
    if (message.member?.premiumSince && settings.boosterMultiplier > 1) {
      baseAward = Math.round(baseAward * settings.boosterMultiplier);
    }

    // 5. Fetch previous XP
    const prevData = await getUserLevel(guildId, userId);
    const oldCalc = calculateLevel(prevData.xp);

    // 6. Grant XP
    const updated = await addUserXp(guildId, userId, baseAward, false);
    if (!updated) return;

    const newCalc = calculateLevel(updated.xp);

    // 7. Check if user leveled up
    if (newCalc.level > oldCalc.level) {
      await updateUserLevel(guildId, userId, newCalc.level);

      // A) Role Rewards Check
      if (Array.isArray(settings.rewards) && settings.rewards.length > 0 && message.member) {
        for (const reward of settings.rewards) {
          if (reward.level <= newCalc.level && reward.roleId) {
            if (!message.member.roles.cache.has(reward.roleId)) {
              await message.member.roles.add(reward.roleId).catch(() => {});
            }
          }
        }
      }

      // B) Send Level-Up Notification
      await sendLevelUpNotification(message, settings, newCalc.level, updated.xp);
    }
  } catch (err) {
    console.warn('[Levels] handleMessageXp hatası:', err.message);
  }
}

/**
 * Sends a level-up notification card to the target channel.
 */
async function sendLevelUpNotification(message, settings, newLevel, totalXp) {
  let targetChannel = message.channel;

  if (settings.channelType === 'CUSTOM' && settings.logChannelId) {
    const custom = message.guild.channels.cache.get(settings.logChannelId);
    if (custom) targetChannel = custom;
  } else if (settings.channelType === 'DM') {
    targetChannel = message.author;
  }

  if (!targetChannel) return;

  const levelEmoji = emojis.levelup || '🏆';
  const textContent = replacePlaceholders(
    settings.levelUpMessage || 'Tebrikler <kullanıcı>! Seviye atladın ve Seviye **<seviye>** oldun! 🎉',
    message.member || { id: message.author.id, user: message.author, guild: message.guild },
    newLevel,
    totalXp
  );

  // Components V2 ContainerBuilder Support
  if (settings.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined') {
    try {
      const container = new ContainerBuilder().setAccentColor(0xa855f7); // Royal Purple

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${levelEmoji} Seviye Atladın!\n` +
          `${textContent}`
        )
      );

      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

      const calc = calculateLevel(totalXp);
      const bar = generateProgressBar(calc.percent, 12);

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**Yeni Seviye:** \` ${newLevel} \` • **Toplam XP:** \` ${totalXp.toLocaleString()} \`\n` +
          `\`${bar}\` **%${calc.percent}** (${calc.currentXp}/${calc.neededXp} XP)`
        )
      );

      return await targetChannel.send({
        components: [container],
        flags: MessageFlags?.IsComponentsV2 || (1 << 15),
      });
    } catch (err) {
      console.warn('[Levels] ContainerBuilder hatası, fallback Embed:', err.message);
    }
  }

  // Fallback Embed
  const embed = new EmbedBuilder()
    .setColor(0xa855f7)
    .setTitle(`${levelEmoji} Seviye Atladın!`)
    .setDescription(textContent)
    .addFields(
      { name: 'Yeni Seviye', value: `\` ${newLevel} \``, inline: true },
      { name: 'Toplam XP', value: `\` ${totalXp.toLocaleString()} \``, inline: true }
    )
    .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: `${message.guild.name} Seviye Sistemi` })
    .setTimestamp();

  await targetChannel.send({ embeds: [embed] }).catch(() => {});
}

/**
 * Periodic voice XP tracker for users in active voice channels.
 */
async function handleVoiceXp(client) {
  if (!client) return;

  try {
    for (const guild of client.guilds.cache.values()) {
      const settings = await getLevelSettings(guild.id);
      if (!settings.enabled || !settings.voiceXpEnabled) continue;

      const xpPerMin = settings.voiceXpPerMinute || 10;
      if (xpPerMin <= 0) continue;

      for (const channel of guild.channels.cache.values()) {
        if (!channel.isVoiceBased() || channel.members.size < 2) continue; // Yalnızken XP kazanılmaz

        // Check if channel is ignored
        if (Array.isArray(settings.ignoredChannelIds) && settings.ignoredChannelIds.includes(channel.id)) {
          continue;
        }

        for (const member of channel.members.values()) {
          if (member.user.bot) continue;

          // Check deafened/muted status
          const voiceState = member.voice;
          if (voiceState.selfDeaf || voiceState.serverDeaf) continue;

          // Check ignored roles
          if (Array.isArray(settings.ignoredRoleIds) && settings.ignoredRoleIds.length > 0) {
            const hasIgnored = member.roles.cache.some((r) => settings.ignoredRoleIds.includes(r.id));
            if (hasIgnored) continue;
          }

          let award = xpPerMin;
          if (member.premiumSince && settings.boosterMultiplier > 1) {
            award = Math.round(award * settings.boosterMultiplier);
          }

          const prevData = await getUserLevel(guild.id, member.id);
          const oldCalc = calculateLevel(prevData.xp);

          const updated = await addUserXp(guild.id, member.id, award, true);
          if (!updated) continue;

          incrementGuildDailyStat(guild.id, 'voiceMinutes', 1).catch(() => {});

          const newCalc = calculateLevel(updated.xp);
          if (newCalc.level > oldCalc.level) {
            await updateUserLevel(guild.id, member.id, newCalc.level);

            // Role rewards
            if (Array.isArray(settings.rewards) && settings.rewards.length > 0) {
              for (const reward of settings.rewards) {
                if (reward.level <= newCalc.level && reward.roleId) {
                  if (!member.roles.cache.has(reward.roleId)) {
                    await member.roles.add(reward.roleId).catch(() => {});
                  }
                }
              }
            }

            // Send level up message
            let targetChannel = null;
            if (settings.channelType === 'CUSTOM' && settings.logChannelId) {
              targetChannel = guild.channels.cache.get(settings.logChannelId);
            } else if (settings.channelType === 'DM') {
              targetChannel = member;
            } else if (guild.systemChannel) {
              targetChannel = guild.systemChannel;
            }

            if (targetChannel) {
              const levelEmoji = emojis.levelup || '🏆';
              const textContent = replacePlaceholders(
                settings.levelUpMessage || 'Tebrikler <kullanıcı>! Seviye atladın ve Seviye **<seviye>** oldun! 🎉',
                member,
                newCalc.level,
                updated.xp
              );

              if (settings.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined') {
                const container = new ContainerBuilder().setAccentColor(0xa855f7);
                container.addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(`# ${levelEmoji} Seviye Atladın!\n${textContent}`)
                );
                await targetChannel.send({
                  components: [container],
                  flags: MessageFlags?.IsComponentsV2 || (1 << 15),
                }).catch(() => {});
              } else {
                const embed = new EmbedBuilder()
                  .setColor(0xa855f7)
                  .setTitle(`${levelEmoji} Seviye Atladın!`)
                  .setDescription(textContent)
                  .setTimestamp();
                await targetChannel.send({ embeds: [embed] }).catch(() => {});
              }
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('[Levels] handleVoiceXp hatası:', err.message);
  }
}

let voiceInterval = null;

function startVoiceTracker(client) {
  if (voiceInterval) clearInterval(voiceInterval);
  // Run voice XP tick every 60 seconds
  voiceInterval = setInterval(() => {
    handleVoiceXp(client).catch((err) => {
      console.warn('[Levels] Voice XP tick hatası:', err.message);
    });
  }, 60000);
}

module.exports = {
  calculateLevel,
  xpForNextLevel,
  generateProgressBar,
  handleMessageXp,
  handleVoiceXp,
  startVoiceTracker,
};
