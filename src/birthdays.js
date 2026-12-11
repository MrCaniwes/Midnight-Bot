const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const {
  getAllEnabledBirthdaySettings,
  listGuildBirthdays,
  markBirthdayCelebrated,
  clearBirthdayRoleAssigned,
  addWallet,
  getBirthdaySettings,
} = require('./db');
const logger = require('./logger');

let birthdayTimer = null;

function isValidCalendarDate(day, month, year = null) {
  const d = Number(day);
  const m = Number(month);
  if (!Number.isInteger(d) || !Number.isInteger(m) || m < 1 || m > 12 || d < 1 || d > 31) {
    return false;
  }
  const currentYear = new Date().getFullYear();
  let checkYear = 2024; // Yıl girilmediyse 29 Şubat dahil doğrulama için artık yıl kullan
  if (year !== null && year !== undefined && year !== '') {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1920 || y > currentYear) {
      return false;
    }
    checkYear = y;
  }
  const dt = new Date(Date.UTC(checkYear, m - 1, d));
  return (
    dt.getUTCFullYear() === checkYear &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function getIstanbulDateParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    hour12: false,
  });
  const parts = {};
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== 'literal') {
      parts[p.type] = parseInt(p.value, 10);
    }
  }
  return {
    day: parts.day,
    month: parts.month,
    year: parts.year,
    hour: parts.hour === 24 ? 0 : parts.hour,
  };
}

function daysUntilBirthday(day, month, now = new Date()) {
  const ist = getIstanbulDateParts(now);
  const todayUtc = Date.UTC(ist.year, ist.month - 1, ist.day);
  let targetYear = ist.year;
  let targetUtc = Date.UTC(targetYear, month - 1, day);
  if (targetUtc < todayUtc) {
    targetYear += 1;
    targetUtc = Date.UTC(targetYear, month - 1, day);
  }
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

function formatBirthdayMessage(template, { userMention, guildName, age, rewardCoins }) {
  return String(template || '🎂 Mutlu yıllar {user}! İyi ki aramızdasın! 🎉')
    .replace(/\{user\}|<kullanıcıetiket>/gi, userMention)
    .replace(/\{server\}|<sunucuadı>/gi, guildName)
    .replace(/\{age\}|\{yas\}/gi, age ? String(age) : '')
    .replace(/\{coins\}|\{odul\}/gi, String(rewardCoins || 0));
}

async function sendTestBirthdayAnnouncement(client, guildId, channelId, settingsOverride = null) {
  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

  const settings = settingsOverride || (await getBirthdaySettings(guildId));
  const targetChannelId = channelId || settings.channelId;
  if (!targetChannelId) return { success: false, error: 'Kutlama kanalı seçilmemiş.' };

  const channel =
    guild.channels.cache.get(targetChannelId) ||
    (await guild.channels.fetch(targetChannelId).catch(() => null));
  if (!channel || channel.guildId !== guild.id || !channel.isTextBased()) {
    return { success: false, error: 'Geçerli bir metin kanalı bulunamadı.' };
  }

  const desc = formatBirthdayMessage(settings.messageTemplate, {
    userMention: `<@${client.user.id}>`,
    guildName: guild.name,
    age: 20,
    rewardCoins: settings.rewardCoins,
  });

  const embed = new EmbedBuilder()
    .setColor(settings.embedColor || '#EC4899')
    .setTitle('🎂 Doğum Günü Kutlaması (Önizleme Testi)')
    .setDescription(desc)
    .setFooter({ text: `${guild.name} • Doğum Günü Takvimi` })
    .setTimestamp();

  if (settings.rewardCoins > 0) {
    embed.addFields({
      name: '🎁 Doğum Günü Hediyesi',
      value: `+**${Number(settings.rewardCoins).toLocaleString('tr-TR')}** Coin hediye tanımlanır.`,
      inline: true,
    });
  }

  await channel.send({ embeds: [embed] });
  return { success: true, channelName: channel.name };
}

async function processBirthdays(client) {
  try {
    const enabledList = await getAllEnabledBirthdaySettings();
    if (!enabledList || enabledList.length === 0) return;

    const now = new Date();
    const { day, month, year, hour } = getIstanbulDateParts(now);

    for (const settings of enabledList) {
      const guild = client.guilds.cache.get(settings.guildId);
      if (!guild) continue;

      const entries = await listGuildBirthdays(guild.id);
      if (!entries || entries.length === 0) continue;

      const me = guild.members.me || (await guild.members.fetchMe().catch(() => null));
      const canManageRoles = Boolean(me?.permissions?.has(PermissionsBitField.Flags.ManageRoles));

      for (const entry of entries) {
        // 1. 24 saat dolan doğum günü rolünü temizle
        if (entry.roleAssignedAt && settings.roleId && canManageRoles) {
          const assignedMs = new Date(entry.roleAssignedAt).getTime();
          if (Date.now() - assignedMs >= 24 * 60 * 60 * 1000) {
            const member = await guild.members.fetch(entry.userId).catch(() => null);
            if (member && member.roles.cache.has(settings.roleId)) {
              await member.roles.remove(settings.roleId, '24 saatlik doğum günü rolü süresi doldu').catch(() => {});
            }
            await clearBirthdayRoleAssigned(guild.id, entry.userId);
          }
        }

        // 2. Doğum günü bugün mü ve kutlama saati geldi mi?
        if (entry.day !== day || entry.month !== month) continue;
        if (hour < (Number(settings.announceHour) || 0)) continue;
        if (Number(entry.lastCelebratedYear) === year) continue;

        const member = await guild.members.fetch(entry.userId).catch(() => null);
        if (!member) continue;

        let roleAssigned = false;
        if (settings.roleId && canManageRoles) {
          const role = guild.roles.cache.get(settings.roleId);
          if (role && me && role.position < me.roles.highest.position) {
            await member.roles.add(role.id, 'Doğum günü özel rolü').then(() => {
              roleAssigned = true;
            }).catch(() => {});
          }
        }

        if (Number(settings.rewardCoins) > 0) {
          await addWallet(guild.id, member.id, Number(settings.rewardCoins)).catch(() => {});
        }

        if (settings.channelId) {
          const channel = guild.channels.cache.get(settings.channelId);
          if (channel && channel.guildId === guild.id && channel.isTextBased()) {
            const age = entry.year ? year - entry.year : null;
            const desc = formatBirthdayMessage(settings.messageTemplate, {
              userMention: `<@${member.id}>`,
              guildName: guild.name,
              age,
              rewardCoins: settings.rewardCoins,
            });

            const embed = new EmbedBuilder()
              .setColor(settings.embedColor || '#EC4899')
              .setTitle('🎂 Mutlu Yıllar!')
              .setDescription(desc)
              .setThumbnail(member.displayAvatarURL({ size: 256 }))
              .setFooter({ text: `${guild.name} • Doğum Günü Takvimi` })
              .setTimestamp();

            if (age && age > 0 && age < 120) {
              embed.addFields({ name: '🎈 Yeni Yaş', value: `${age}`, inline: true });
            }
            if (Number(settings.rewardCoins) > 0) {
              embed.addFields({
                name: '🎁 Hediye',
                value: `+${Number(settings.rewardCoins).toLocaleString('tr-TR')} Coin`,
                inline: true,
              });
            }

            await channel.send({
              content: settings.mentionEveryone ? '@everyone' : `<@${member.id}>`,
              embeds: [embed],
            }).catch(() => {});
          }
        }

        await markBirthdayCelebrated(guild.id, member.id, year, roleAssigned);
      }
    }
  } catch (err) {
    logger.warn('BIRTHDAYS', `Doğum günü döngü hatası: ${err.message}`);
  }
}

function startBirthdayTicker(client) {
  if (birthdayTimer) clearInterval(birthdayTimer);
  setTimeout(() => processBirthdays(client), 15_000);
  birthdayTimer = setInterval(() => processBirthdays(client), 5 * 60 * 1000);
  logger.info('BIRTHDAYS', 'Doğum günü takip döngüsü başlatıldı (5 dk aralıkla).');
}

module.exports = {
  isValidCalendarDate,
  getIstanbulDateParts,
  daysUntilBirthday,
  sendTestBirthdayAnnouncement,
  processBirthdays,
  startBirthdayTicker,
};
