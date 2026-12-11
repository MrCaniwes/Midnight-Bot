const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { getGuardSettings } = require('./db');

// In-memory tracking maps
// Spam: key -> array of timestamps [number]
const spamTracker = new Map();
// Staff Rate Limit: key -> array of timestamps [number]
const staffActionTracker = new Map();

// Temizleme aralığı (bellek sızıntısını önlemek için her 10 dakikada bir eski kayıtları temizle)
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamps] of spamTracker.entries()) {
    const valid = timestamps.filter((t) => now - t < 5000);
    if (valid.length === 0) spamTracker.delete(key);
    else spamTracker.set(key, valid);
  }
  for (const [key, timestamps] of staffActionTracker.entries()) {
    const valid = timestamps.filter((t) => now - t < 600000);
    if (valid.length === 0) staffActionTracker.delete(key);
    else staffActionTracker.set(key, valid);
  }
}, 10 * 60 * 1000);

// Türkçe küfür ve argo listesi (Kapsamlı ve varyasyonlu)
const TURKISH_PROFANITY_LIST = [
  'amk', 'amq', 'aq', 'oç', 'oc', 'orospu', 'orospuçocuğu', 'orospucocugu',
  'piç', 'pic', 'sik', 'sikerim', 'sikim', 'sikik', 'siktir', 'siktirgit',
  'yarrak', 'yarak', 'yarram', 'göt', 'götveren', 'gotveren', 'pezevenk',
  'kahpe', 'yavşak', 'yavsak', 'amcık', 'amcik', 'dalyarak', 'taşak', 'tasak',
  'daşşak', 'dassak', 'sikiş', 'sikis', 'ananı', 'anani', 'anana', 'bacını', 'bacini',
  'ibne', 'puşt', 'pust', 'fahişe', 'fahise', 'amına', 'amina', 'koyayım', 'koyayim',
  'sikeyim', 'skrm', 'amguard', 'siktiğimin', 'siktigimin'
];

/**
 * Metni küfür / sansür atlatma girişimlerine karşı normalize eder (Leetspeak, aralık açma vb.)
 */
function normalizeText(text) {
  if (!text) return '';
  let clean = text.toLowerCase();

  // Leetspeak ve benzeri karakter dönüşümleri
  clean = clean
    .replace(/@|4/g, 'a')
    .replace(/1|!|\||l/g, 'i')
    .replace(/3/g, 'e')
    .replace(/0/g, 'o')
    .replace(/5|\$/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');

  // Harfler arasındaki boşlukları ve sembolleri kaldırıp sıkılaştır (Örn: "o . ç" -> "oc", "s i k" -> "sik")
  return clean;
}

/**
 * Metnin küfür içerip içermediğini kontrol eder
 */
function checkProfanity(text, customBlacklist = '') {
  if (!text) return false;
  const normalized = normalizeText(text);

  // 1. Kelime bazlı ayrıştırma
  const words = normalized.replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(Boolean);

  // 2. Birleştirilmiş düz metin (harf aralarına nokta/boşluk koyanlar için)
  const compacted = normalized.replace(/[^a-z0-9]/g, '');

  // Özel sunucu kara listesi
  const customList = customBlacklist
    ? customBlacklist.split(/[\n,]/).map((w) => normalizeText(w.trim())).filter(Boolean)
    : [];

  const combinedList = [...TURKISH_PROFANITY_LIST, ...customList];

  for (const badWord of combinedList) {
    if (!badWord) continue;

    // Kelime tam eşleşmesi
    if (words.includes(badWord)) return true;

    // Uzun küfürlerin (örn: orospu, siktir, pezevenk) aralara sızmasını yakala (3 harfliden uzunsa)
    if (badWord.length >= 4 && compacted.includes(badWord)) {
      return true;
    }

    // Kısa küfürler için (amk, oç, piç) kelime sınırıyla regex kontrolü
    if (badWord.length < 4) {
      const regex = new RegExp(`(^|[^a-z])${badWord}([^a-z]|$)`, 'i');
      if (regex.test(normalized)) return true;
    }
  }

  return false;
}

/**
 * Log kanalına Guard güvenlik olayı bildirim embed'i gönderir
 */
async function sendGuardLog(guild, settings, data) {
  if (!guild || !settings || !settings.logChannelId) return;

  try {
    const channel = guild.channels.cache.get(settings.logChannelId) || 
      await guild.channels.fetch(settings.logChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(data.color || 0xE74C3C)
      .setTitle(`🛡️ Midnight Koruma | ${data.title}`)
      .setDescription(data.description)
      .setTimestamp()
      .setFooter({ text: 'Midnight Anti-Raid & Güvenlik Kalkanı', iconURL: guild.iconURL({ dynamic: true }) || undefined });

    if (data.fields && Array.isArray(data.fields)) {
      embed.addFields(data.fields);
    }

    await channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('[Guard Log Hatası]:', err.message);
  }
}

/**
 * Kullanıcı veya kanalın muaf (exempt) olup olmadığını denetler
 */
function isExempt(member, channel, settings) {
  if (!member || !settings) return false;
  // Sunucu sahibi daima muaftır
  if (member.id === member.guild.ownerId) return true;
  // Botların kendisi
  if (member.user?.bot) return true;

  // Muaf Roller
  if (settings.exemptRoleIds) {
    const exemptRoles = settings.exemptRoleIds.split(',').map((id) => id.trim()).filter(Boolean);
    if (exemptRoles.some((roleId) => member.roles.cache.has(roleId))) {
      return true;
    }
  }

  // Muaf Kanallar
  if (channel && settings.exemptChannelIds) {
    const exemptChannels = settings.exemptChannelIds.split(',').map((id) => id.trim()).filter(Boolean);
    if (exemptChannels.includes(channel.id)) {
      return true;
    }
  }

  return false;
}

/**
 * Mesaj tabanlı tüm Guard kontrollerini yönetir (Tuzak, Spam, Küfür, Caps, Link)
 * @param {import('discord.js').Message} message
 * @param {import('discord.js').Client} client
 * @returns {Promise<boolean>} Mesaj silindi/engellendiyse true döner
 */
async function checkMessageGuard(message, client) {
  if (!message || !message.guild || message.author?.bot) return false;

  const guild = message.guild;
  const member = message.member || await guild.members.fetch(message.author.id).catch(() => null);
  if (!member) return false;

  let settings;
  try {
    settings = await getGuardSettings(guild.id);
  } catch (err) {
    return false;
  }

  if (!settings || !settings.enabled) return false;

  // Muafiyet kontrolü
  if (isExempt(member, message.channel, settings)) {
    return false;
  }

  const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);

  // ====================================================
  // 1. TUZAK KANALI KORUMASI (Honeypot Decoy)
  // ====================================================
  if (settings.honeypotEnabled && settings.honeypotChannelId && message.channel.id === settings.honeypotChannelId) {
    // Mesajı derhal sil
    await message.delete().catch(() => {});

    let actionText = 'İşlem uygulandı.';
    const action = settings.honeypotAction || 'JAIL';

    if (action === 'BAN' && botMember?.permissions.has(PermissionFlagsBits.BanMembers)) {
      await member.ban({ reason: '🛡️ [Anti-Raid] Tuzak kanalına izinsiz mesaj gönderildi.' }).catch(() => {});
      actionText = '🚫 Kullanıcı sunucudan yasaklandı (Ban).';
    } else if (action === 'KICK' && botMember?.permissions.has(PermissionFlagsBits.KickMembers)) {
      await member.kick('🛡️ [Anti-Raid] Tuzak kanalına izinsiz mesaj gönderildi.').catch(() => {});
      actionText = '👢 Kullanıcı sunucudan atıldı (Kick).';
    } else if (action === 'JAIL' && settings.jailRoleId && botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      // Diğer rolleri kaldırıp sadece jail rolünü ata
      try {
        await member.roles.set([settings.jailRoleId], '🛡️ [Anti-Raid] Tuzak kanalına basıldı');
        actionText = `🔒 Karantina rolü verildi (<@&${settings.jailRoleId}>).`;
      } catch (e) {
        actionText = '⚠️ Karantina rolü atanırken yetki yetersizliği yaşandı.';
      }
    }

    await sendGuardLog(guild, settings, {
      title: '🪤 Tuzak Kanalı Tetiklendi!',
      color: 0xE74C3C,
      description: `**<@${member.id}>** (\`${member.id}\`) sunucu tuzak kanalına (**<#${message.channel.id}>**) mesaj gönderdi ve derhal cezalandırıldı!`,
      fields: [
        { name: 'Kullanıcı', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
        { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
        { name: 'Uygulanan Ceza', value: actionText, inline: false },
        { name: 'Mesaj İçeriği', value: `\`\`\`${(message.content || '[Boş/Ek]').substring(0, 500)}\`\`\``, inline: false },
      ],
    });

    return true; // Engellendi
  }

  // ====================================================
  // 2. SPAM & FLOOD KORUMASI
  // ====================================================
  if (settings.antiSpamEnabled) {
    const key = `${guild.id}:${member.id}`;
    const now = Date.now();
    const timestamps = spamTracker.get(key) || [];
    const recent = timestamps.filter((t) => now - t < 3000); // 3 saniyelik pencere
    recent.push(now);
    spamTracker.set(key, recent);

    const threshold = Number(settings.spamThreshold) || 5;
    if (recent.length >= threshold) {
      spamTracker.delete(key); // Sıfırla
      await message.delete().catch(() => {});

      const spamAction = settings.spamAction || 'TIMEOUT';
      let actionText = 'Mesajı silindi ve uyarıldı.';

      if (spamAction === 'TIMEOUT' && botMember?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
        await member.timeout(5 * 60 * 1000, '🛡️ [Anti-Spam] Hızlı mesaj gönderimi (Flood)').catch(() => {});
        actionText = '⏳ 5 dakika süreyle zaman aşımına (Timeout) uğratıldı.';
      } else if (spamAction === 'JAIL' && settings.jailRoleId && botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
        await member.roles.set([settings.jailRoleId], '🛡️ [Anti-Spam] Karantina').catch(() => {});
        actionText = `🔒 Karantina rolü verildi (<@&${settings.jailRoleId}>).`;
      }

      const warnMsg = await message.channel.send(`⚠️ <@${member.id}>, lütfen çok hızlı mesaj gönderme! Spam koruması devrede.`).catch(() => null);
      if (warnMsg) setTimeout(() => warnMsg.delete().catch(() => {}), 4000);

      await sendGuardLog(guild, settings, {
        title: '🚫 Spam / Flood Koruması Tetiklendi',
        color: 0xE67E22,
        description: `**<@${member.id}>** kısa süre içinde (\`3 saniyede ${recent.length} mesaj\`) aşırı hızlı mesaj gönderdiği için sınırlandırıldı.`,
        fields: [
          { name: 'Kullanıcı', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
          { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
          { name: 'Uygulanan Ceza', value: actionText, inline: false },
        ],
      });

      return true;
    }
  }

  // ====================================================
  // 3. REKLAM & LİNK ENGELLEYİCİ
  // ====================================================
  if (settings.antiLinkEnabled && message.content) {
    const inviteRegex = /(discord\.(gg|io|me|li)|discordapp\.com\/invite|discord\.com\/invite)\/[a-zA-Z0-9]+/i;
    const linkRegex = /(https?:\/\/[^\s]+)/gi;

    let linkViolation = false;
    let reason = '';

    if (settings.blockInvites && inviteRegex.test(message.content)) {
      linkViolation = true;
      reason = 'Discord Davet Linki';
    } else if (settings.blockAllLinks && linkRegex.test(message.content)) {
      linkViolation = true;
      reason = 'Harici Web Linki';
    }

    if (linkViolation) {
      await message.delete().catch(() => {});

      const warnMsg = await message.channel.send(`⚠️ <@${member.id}>, bu sunucuda **${reason}** paylaşmak yasaktır!`).catch(() => null);
      if (warnMsg) setTimeout(() => warnMsg.delete().catch(() => {}), 4000);

      await sendGuardLog(guild, settings, {
        title: '🔗 Reklam / Link Engellendi',
        color: 0x9B59B6,
        description: `**<@${member.id}>** kanalda izinsiz link/davet paylaşımında bulundu.`,
        fields: [
          { name: 'Kullanıcı', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
          { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
          { name: 'Tür', value: reason, inline: true },
          { name: 'Silinen İçerik', value: `\`\`\`${message.content.substring(0, 300)}\`\`\``, inline: false },
        ],
      });

      return true;
    }
  }

  // ====================================================
  // 4. KÜFÜR & ARGO KORUMASI
  // ====================================================
  if (settings.antiProfanityEnabled && message.content) {
    if (checkProfanity(message.content, settings.customBlacklistWords)) {
      await message.delete().catch(() => {});

      const warnMsg = await message.channel.send(`⚠️ <@${member.id}>, mesajında uygunsuz kelime tespit edildiği için kaldırıldı!`).catch(() => null);
      if (warnMsg) setTimeout(() => warnMsg.delete().catch(() => {}), 4000);

      await sendGuardLog(guild, settings, {
        title: '🤬 Küfür / Argo Filtresi Tetiklendi',
        color: 0xED4245,
        description: `**<@${member.id}>** tarafından gönderilen mesaj küfür/argo filtresine takıldı.`,
        fields: [
          { name: 'Kullanıcı', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
          { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
          { name: 'Silinen Mesaj', value: `\`\`\`${message.content.substring(0, 300)}\`\`\``, inline: false },
        ],
      });

      return true;
    }
  }

  // ====================================================
  // 5. BÜYÜK HARF (CAPSLOCK) KORUMASI
  // ====================================================
  if (settings.antiCapsEnabled && message.content && message.content.length >= 8) {
    const letters = message.content.replace(/[^a-zA-ZğüşıöçĞÜŞİÖÇ]/g, '');
    if (letters.length >= 6) {
      let upperCount = 0;
      for (const char of letters) {
        if (char === char.toUpperCase() && char !== char.toLowerCase()) {
          upperCount++;
        }
      }
      const capsPercent = Math.round((upperCount / letters.length) * 100);
      const targetPercent = Number(settings.capsPercentage) || 70;

      if (capsPercent >= targetPercent) {
        await message.delete().catch(() => {});

        const warnMsg = await message.channel.send(`⚠️ <@${member.id}>, lütfen aşırı büyük harf (Caps Lock) kullanma! (%${capsPercent})`).catch(() => null);
        if (warnMsg) setTimeout(() => warnMsg.delete().catch(() => {}), 4000);

        await sendGuardLog(guild, settings, {
          title: '🔠 Büyük Harf (Caps Lock) Engellendi',
          color: 0xF1C40F,
          description: `**<@${member.id}>** mesajında yüksek oranda (%${capsPercent}) büyük harf kullandı.`,
          fields: [
            { name: 'Kullanıcı', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
            { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
            { name: 'Oran', value: `%${capsPercent} (Eşik: %${targetPercent})`, inline: true },
          ],
        });

        return true;
      }
    }
  }

  return false;
}

/**
 * Sunucuya yeni katılan üyeler için fake / genç hesap kalkanı
 * @param {import('discord.js').GuildMember} member
 * @param {import('discord.js').Client} client
 */
async function checkMemberJoinGuard(member, client) {
  if (!member || !member.guild || member.user?.bot) return;

  const guild = member.guild;
  let settings;
  try {
    settings = await getGuardSettings(guild.id);
  } catch (err) {
    return;
  }

  if (!settings || !settings.enabled || !settings.fakeAccountEnabled) return;

  const minDays = Number(settings.minAccountAgeDays) || 7;
  const createdTimestamp = member.user.createdTimestamp;
  const ageMs = Date.now() - createdTimestamp;
  const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));

  if (ageDays < minDays) {
    const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
    const action = settings.fakeAccountAction || 'JAIL';
    let actionResult = 'Yeni hesap kalkanı tetiklendi.';

    if (action === 'KICK' && botMember?.permissions.has(PermissionFlagsBits.KickMembers)) {
      await member.kick(`🛡️ [Fake Koruması] Hesap yaşı çok genç (${ageDays} günlük, sınır: ${minDays})`).catch(() => {});
      actionResult = `👢 Sunucudan atıldı (Kick) - Hesap ${ageDays} günlük.`;
    } else if (action === 'JAIL' && settings.jailRoleId && botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await member.roles.set([settings.jailRoleId], '🛡️ [Fake Koruması] Şüpheli genç hesap karantinası').catch(() => {});
      actionResult = `🔒 Karantina rolü verildi (<@&${settings.jailRoleId}>).`;
    }

    await sendGuardLog(guild, settings, {
      title: '👶 Şüpheli / Yeni Hesap Yakalandı',
      color: 0xE74C3C,
      description: `**<@${member.id}>** (\`${member.user.tag}\`) adlı kullanıcının hesabı çok yeni olduğu için sunucu koruması devreye girdi.`,
      fields: [
        { name: 'Hesap Oluşturulma', value: `<t:${Math.floor(createdTimestamp / 1000)}:R> (${ageDays} günlük)`, inline: true },
        { name: 'İstenen Minimum Yaş', value: `${minDays} gün`, inline: true },
        { name: 'Uygulanan Eylem', value: actionResult, inline: false },
      ],
    });
  }
}

/**
 * Yetkili eylemleri için limit koruması (Kanal silme, Rol silme, Ban)
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').User} executor
 * @param {'CHANNEL_DELETE' | 'ROLE_DELETE' | 'MEMBER_BAN'} actionType
 * @param {import('discord.js').Client} client
 */
async function checkStaffRateLimit(guild, executor, actionType, client) {
  if (!guild || !executor || executor.bot || executor.id === guild.ownerId) return;

  let settings;
  try {
    settings = await getGuardSettings(guild.id);
  } catch (err) {
    return;
  }

  if (!settings || !settings.enabled || !settings.rateLimitEnabled) return;

  const key = `${guild.id}:${executor.id}:${actionType}`;
  const now = Date.now();
  const timestamps = staffActionTracker.get(key) || [];
  const recent = timestamps.filter((t) => now - t < 600000); // 10 dakikalık pencere
  recent.push(now);
  staffActionTracker.set(key, recent);

  let limit = 3;
  let actionName = 'Kanal Silme';
  if (actionType === 'CHANNEL_DELETE') {
    limit = Number(settings.maxChannelDeletes) || 3;
    actionName = 'Kanal Silme';
  } else if (actionType === 'ROLE_DELETE') {
    limit = Number(settings.maxRoleDeletes) || 3;
    actionName = 'Rol Silme';
  } else if (actionType === 'MEMBER_BAN') {
    limit = Number(settings.maxBans) || 5;
    actionName = 'Üye Yasaklama (Ban)';
  }

  if (recent.length >= limit) {
    staffActionTracker.delete(key); // Sıfırla

    const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
    const executorMember = await guild.members.fetch(executor.id).catch(() => null);

    let roleStripResult = 'Yetkiler kontrol edildi.';

    if (executorMember && botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      // Tehlikeli yetkileri barındıran rolleri tespit et ve kaldır
      const dangerousPerms = [
        PermissionFlagsBits.Administrator,
        PermissionFlagsBits.ManageGuild,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageRoles,
        PermissionFlagsBits.BanMembers,
        PermissionFlagsBits.KickMembers,
        PermissionFlagsBits.ManageWebhooks,
      ];

      const rolesToRemove = executorMember.roles.cache.filter((r) => {
        if (r.id === guild.id) return false; // @everyone
        if (r.position >= botMember.roles.highest.position) return false;
        return dangerousPerms.some((perm) => r.permissions.has(perm));
      });

      if (rolesToRemove.size > 0) {
        try {
          await executorMember.roles.remove(rolesToRemove, '🛡️ [Limit Koruması] Güvenlik ihlali: Hızlı işlem limiti aşıldı!');
          roleStripResult = `⚠️ Kritik yönetici rolleri geri alındı (${rolesToRemove.map((r) => `@${r.name}`).join(', ')}).`;
        } catch (e) {
          roleStripResult = `❌ Rol alma yetkisi yetersiz: ${e.message}`;
        }
      }

      // Eğer jail rolü tanımlıysa ve istenirse jail rolü de eklenebilir
      if (settings.jailRoleId) {
        try {
          await executorMember.roles.add(settings.jailRoleId, '🛡️ [Limit Koruması] Karantina');
          roleStripResult += ` Karantina rolü verildi (<@&${settings.jailRoleId}>).`;
        } catch (e) {}
      }
    }

    // Acil durum alarmı! Sunucu sahibini mentionla
    await sendGuardLog(guild, settings, {
      title: '🚨 ACİL DURUM: Yetkili Limit Koruması Tetiklendi!',
      color: 0x992D22, // Koyu Kırmızı
      description: `🚨 **DİKKAT <@${guild.ownerId}>!** Yetkili **<@${executor.id}>** (\`${executor.tag}\`) 10 dakika içinde izin verilen **${actionName}** limitini (${recent.length}/${limit}) aştı! Potansiyel raid/patlatma girişimi engellendi.`,
      fields: [
        { name: 'Yetkili', value: `<@${executor.id}> (\`${executor.id}\`)`, inline: true },
        { name: 'Eylem Türü', value: actionName, inline: true },
        { name: 'Tespit Edilen Adet', value: `${recent.length} işlem / 10 dk`, inline: true },
        { name: 'Alınan Güvenlik Önlemi', value: roleStripResult, inline: false },
      ],
    });
  }
}

module.exports = {
  checkMessageGuard,
  checkMemberJoinGuard,
  checkStaffRateLimit,
  checkProfanity,
  normalizeText,
};
