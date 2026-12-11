const {
  EmbedBuilder,
  PermissionsBitField,
} = require('discord.js');
const {
  getInviteSettings,
  recordInviteMember,
  getInviteMember,
  getUserInviteStats,
  updateUserInviteStats,
} = require('./db');
const logger = require('./logger');

// Sunucu davet önbelleği: Map<guildId, Map<code, { uses, inviterId, maxUses }>>
const guildInvitesCache = new Map();
// Vanity URL kullanım önbelleği: Map<guildId, number>
const guildVanityCache = new Map();

/**
 * Bot başladığında sunucuların mevcut davetlerini önbelleğe alır.
 */
async function initInviteTracker(client) {
  logger.info('INVITES', 'Sunucu davetleri taranıyor ve önbelleğe alınıyor...');
  let totalCached = 0;

  for (const [guildId, guild] of client.guilds.cache) {
    try {
      const me = guild.members.me;
      if (!me || !me.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        continue;
      }

      const invites = await guild.invites.fetch().catch(() => null);
      if (invites) {
        const inviteMap = new Map();
        for (const [code, inv] of invites) {
          inviteMap.set(code, {
            uses: inv.uses || 0,
            inviterId: inv.inviter?.id || null,
            maxUses: inv.maxUses || 0,
          });
        }
        guildInvitesCache.set(guildId, inviteMap);
        totalCached += inviteMap.size;
      }

      if (guild.features.includes('VANITY_URL')) {
        const vanity = await guild.fetchVanityData().catch(() => null);
        if (vanity && typeof vanity.uses === 'number') {
          guildVanityCache.set(guildId, vanity.uses);
        }
      }
    } catch (err) {
      // sessizce geç
    }
  }

  logger.success('INVITES', `${guildInvitesCache.size} sunucuda toplam ${totalCached} davet bağlantısı önbelleğe alındı.`);
}

/**
 * Yeni bir davet oluşturulduğunda önbelleğe ekler.
 */
function handleInviteCreate(invite) {
  if (!invite || !invite.guild) return;
  const guildId = invite.guild.id;
  let map = guildInvitesCache.get(guildId);
  if (!map) {
    map = new Map();
    guildInvitesCache.set(guildId, map);
  }
  map.set(invite.code, {
    uses: invite.uses || 0,
    inviterId: invite.inviter?.id || null,
    maxUses: invite.maxUses || 0,
  });
}

/**
 * Bir davet silindiğinde önbellekten kaldırır.
 */
function handleInviteDelete(invite) {
  if (!invite || !invite.guild) return;
  const map = guildInvitesCache.get(invite.guild.id);
  if (map) {
    map.delete(invite.code);
  }
}

/**
 * Mesaj şablonlarındaki placeholder değişkenleri doldurur.
 */
function formatInviteText(template, { member, inviter, stats, guild, inviteType }) {
  if (!template) return '';
  const memberName = member.user?.username || member.displayName || 'Üye';
  const inviterMention = inviter ? `<@${inviter.id}>` : (inviteType === 'VANITY' ? '**Özel URL (Vanity)**' : '**Doğrudan / Bilinmiyor**');
  const inviterName = inviter ? (inviter.username || inviter.displayName) : (inviteType === 'VANITY' ? 'Özel URL' : 'Bilinmiyor');

  const regular = stats?.regular || 0;
  const fake = stats?.fake || 0;
  const left = stats?.left || 0;
  const bonus = stats?.bonus || 0;
  const total = stats?.total ?? Math.max(0, regular + bonus - left - fake);

  return template
    .replace(/\{user\}/gi, `<@${member.id}>`)
    .replace(/<kullanıcı>/gi, `<@${member.id}>`)
    .replace(/<kullanıcıetiket>/gi, `<@${member.id}>`)
    .replace(/<üye>/gi, `<@${member.id}>`)
    .replace(/\{username\}/gi, memberName)
    .replace(/<kullanıcıadı>/gi, memberName)
    .replace(/<üyeadı>/gi, memberName)
    .replace(/\{inviter\}/gi, inviterMention)
    .replace(/<daveteden>/gi, inviterMention)
    .replace(/\{invitername\}/gi, inviterName)
    .replace(/<davetedenadı>/gi, inviterName)
    .replace(/\{total\}/gi, String(total))
    .replace(/<toplam>/gi, String(total))
    .replace(/<davetsayısı>/gi, String(total))
    .replace(/\{regular\}/gi, String(regular))
    .replace(/<normal>/gi, String(regular))
    .replace(/\{fake\}/gi, String(fake))
    .replace(/<sahte>/gi, String(fake))
    .replace(/\{left\}/gi, String(left))
    .replace(/<ayrılan>/gi, String(left))
    .replace(/\{bonus\}/gi, String(bonus))
    .replace(/<bonus>/gi, String(bonus))
    .replace(/\{memberCount\}/gi, String(guild.memberCount))
    .replace(/<üyesayısı>/gi, String(guild.memberCount))
    .replace(/\{guildName\}/gi, guild.name)
    .replace(/<sunucuadı>/gi, guild.name);
}

/**
 * Davet sayısı ödül rollerini denetler ve hak eden davet edene rolü verir.
 */
async function checkInviteRewards(guild, inviterId, totalInvites, rewards = []) {
  if (!guild || !inviterId || !Array.isArray(rewards) || rewards.length === 0) return;

  try {
    const inviterMember = await guild.members.fetch(inviterId).catch(() => null);
    if (!inviterMember) return;

    for (const reward of rewards) {
      const required = Number(reward.count || reward.threshold || 0);
      const roleId = reward.roleId;
      if (!roleId || required <= 0) continue;

      const role = guild.roles.cache.get(roleId);
      if (!role) continue;

      if (totalInvites >= required) {
        if (!inviterMember.roles.cache.has(roleId)) {
          await inviterMember.roles.add(roleId).catch((err) => {
            logger.warn('INVITES', `Rol ödülü verilemedi: ${err.message}`);
          });
          logger.info('INVITES', `${inviterMember.user.tag} kullanıcısına ${required} davet ödülü (${role.name}) verildi.`);
        }
      }
    }
  } catch (err) {
    logger.warn('INVITES', `checkInviteRewards hata: ${err.message}`);
  }
}

/**
 * Yeni üye katıldığında tetiklenir (guildMemberAdd).
 */
async function handleInviteMemberJoin(member, client) {
  if (!member || !member.guild) return;
  const guild = member.guild;
  const guildId = guild.id;

  // Bot ise davet takip edilmez
  if (member.user.bot) {
    await recordInviteMember(guildId, member.id, null, 'OAUTH_BOT', false);
    return;
  }

  const settings = await getInviteSettings(guildId);
  const me = guild.members.me;

  let usedInvite = null;
  let inviteType = 'DIRECT'; // 'NORMAL' | 'VANITY' | 'DIRECT'
  let inviterUser = null;

  // 1. Yetki varsa davetleri tara ve karşılaştır
  if (me && me.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
    try {
      const currentInvites = await guild.invites.fetch().catch(() => null);
      const cachedInvites = guildInvitesCache.get(guildId) || new Map();

      if (currentInvites) {
        for (const [code, inv] of currentInvites) {
          const cached = cachedInvites.get(code);
          if (cached && (inv.uses || 0) > (cached.uses || 0)) {
            usedInvite = inv;
            inviteType = 'NORMAL';
            inviterUser = inv.inviter || null;
            break;
          }
        }

        // Güncel davet listesini önbelleğe kaydet
        const newMap = new Map();
        for (const [code, inv] of currentInvites) {
          newMap.set(code, {
            uses: inv.uses || 0,
            inviterId: inv.inviter?.id || null,
            maxUses: inv.maxUses || 0,
          });
        }
        guildInvitesCache.set(guildId, newMap);
      }

      // Eğer normal davet bulunamadıysa Vanity URL kontrolü yap
      if (!usedInvite && guild.features.includes('VANITY_URL')) {
        const vanity = await guild.fetchVanityData().catch(() => null);
        const cachedVanity = guildVanityCache.get(guildId) || 0;
        if (vanity && typeof vanity.uses === 'number' && vanity.uses > cachedVanity) {
          inviteType = 'VANITY';
          guildVanityCache.set(guildId, vanity.uses);
        }
      }
    } catch (err) {
      logger.warn('INVITES', `Davet karşılaştırma hatası: ${err.message}`);
    }
  }

  // 2. Sahte hesap kontrolü
  const fakeThreshold = settings.fakeThresholdDays ?? 7;
  const accountAgeDays = (Date.now() - member.user.createdTimestamp) / (1000 * 60 * 60 * 24);
  const isFake = accountAgeDays < fakeThreshold;

  // 3. Veritabanına üyeyi kimin getirdiğini kaydet
  const inviterId = inviterUser ? inviterUser.id : null;
  const inviteCode = usedInvite ? usedInvite.code : (inviteType === 'VANITY' ? 'VANITY' : 'DIRECT');
  await recordInviteMember(guildId, member.id, inviterId, inviteCode, isFake);

  // 4. Davet eden kullanıcının istatistiklerini güncelle (Kendi kendini davet edemez)
  let inviterStats = null;
  if (inviterId && inviterId !== member.id) {
    if (isFake) {
      inviterStats = await updateUserInviteStats(guildId, inviterId, { fakeChange: 1 });
    } else {
      inviterStats = await updateUserInviteStats(guildId, inviterId, { regularChange: 1 });
    }

    // Rol ödülü kontrolü
    if (inviterStats && Array.isArray(settings.rewards) && settings.rewards.length > 0) {
      await checkInviteRewards(guild, inviterId, inviterStats.total, settings.rewards);
    }
  }

  // 5. Karşılama mesajı gönderimi (Sistem ve kanal aktifse)
  if (!settings.enabled || !settings.channelId) return;

  const logChannel = guild.channels.cache.get(settings.channelId);
  if (!logChannel || !logChannel.isTextBased()) return;

  try {
    let rawText = settings.welcomeMessage;
    if (inviteType === 'VANITY' && settings.vanityMessage) {
      rawText = settings.vanityMessage;
    } else if (inviteType === 'DIRECT' && settings.directMessage) {
      rawText = settings.directMessage;
    }

    const formattedMessage = formatInviteText(rawText, {
      member,
      inviter: inviterUser,
      stats: inviterStats || { total: 0, regular: 0, fake: 0, left: 0, bonus: 0 },
      guild,
      inviteType,
    });

    if (settings.messageType === 'EMBED') {
      const embed = new EmbedBuilder()
        .setTitle(settings.embedTitle || '📥 Yeni Üye Katıldı!')
        .setDescription(formattedMessage)
        .setColor(settings.embedColor || '#5865F2')
        .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
        .setFooter({
          text: `${guild.name} • Toplam ${guild.memberCount} Üye`,
          iconURL: guild.iconURL({ dynamic: true }),
        })
        .setTimestamp();

      if (isFake) {
        embed.addFields({
          name: '⚠️ Şüpheli Hesap Uyarısı',
          value: `Bu hesabın Discord'a katılalı henüz **${Math.floor(accountAgeDays)} gün** oldu (< ${fakeThreshold} gün). Sahte davet olarak sayıldı.`,
        });
      }

      await logChannel.send({ embeds: [embed] });
    } else {
      await logChannel.send({ content: formattedMessage });
    }
  } catch (sendErr) {
    logger.warn('INVITES', `Davet karşılama mesajı gönderilemedi: ${sendErr.message}`);
  }
}

/**
 * Üye sunucudan çıktığında tetiklenir (guildMemberRemove).
 */
async function handleInviteMemberLeave(member, client) {
  if (!member || !member.guild) return;
  const guild = member.guild;
  const guildId = guild.id;

  // Bot ise işlem yapma
  if (member.user && member.user.bot) return;

  const inviteRecord = await getInviteMember(guildId, member.id);
  const settings = await getInviteSettings(guildId);

  let inviterUser = null;
  let inviterStats = null;

  if (inviteRecord && inviteRecord.inviterId) {
    try {
      inviterUser = await client.users.fetch(inviteRecord.inviterId).catch(() => null);
    } catch {}

    // Davet edenin ayrılan sayısını (left) artır
    inviterStats = await updateUserInviteStats(guildId, inviteRecord.inviterId, { leftChange: 1 });
  }

  // Ayrılma mesajı gönderimi (leaveChannelId veya channelId)
  if (!settings.enabled) return;
  const targetChannelId = settings.leaveChannelId || settings.channelId;
  if (!targetChannelId || !settings.leaveMessage) return;

  const leaveChannel = guild.channels.cache.get(targetChannelId);
  if (!leaveChannel || !leaveChannel.isTextBased()) return;

  try {
    const formattedMessage = formatInviteText(settings.leaveMessage, {
      member,
      inviter: inviterUser,
      stats: inviterStats || { total: 0, regular: 0, fake: 0, left: 0, bonus: 0 },
      guild,
      inviteType: inviteRecord ? inviteRecord.code : 'UNKNOWN',
    });

    if (settings.messageType === 'EMBED') {
      const embed = new EmbedBuilder()
        .setTitle('📤 Bir Üye Ayrıldı!')
        .setDescription(formattedMessage)
        .setColor('#EF4444')
        .setThumbnail(member.user?.displayAvatarURL ? member.user.displayAvatarURL({ dynamic: true, size: 256 }) : null)
        .setFooter({
          text: `${guild.name} • Kalan ${guild.memberCount} Üye`,
          iconURL: guild.iconURL({ dynamic: true }),
        })
        .setTimestamp();

      await leaveChannel.send({ embeds: [embed] });
    } else {
      await leaveChannel.send({ content: formattedMessage });
    }
  } catch (err) {
    logger.warn('INVITES', `Davet ayrılma mesajı gönderilemedi: ${err.message}`);
  }
}

module.exports = {
  initInviteTracker,
  handleInviteCreate,
  handleInviteDelete,
  handleInviteMemberJoin,
  handleInviteMemberLeave,
  checkInviteRewards,
  formatInviteText,
};
