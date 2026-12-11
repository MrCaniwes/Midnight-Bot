let PermissionsBitField = null;
try {
  PermissionsBitField = require('discord.js').PermissionsBitField;
} catch {}
const logger = require('./logger');

// OpenAI-compatible tool definitions for 9Router
const AI_ADMIN_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'give_role',
      description: 'Sunucudaki bir üyeye belirtilen rolü verir.',
      parameters: {
        type: 'object',
        properties: {
          targetUser: { type: 'string', description: 'Rol verilecek üyenin etiketi, IDsi veya adı' },
          roleName: { type: 'string', description: 'Verilecek rolün adı' },
        },
        required: ['targetUser', 'roleName'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'remove_role',
      description: 'Sunucudaki bir üyeden belirtilen rolü alır.',
      parameters: {
        type: 'object',
        properties: {
          targetUser: { type: 'string', description: 'Rolü alınacak üyenin etiketi, IDsi veya adı' },
          roleName: { type: 'string', description: 'Alınacak rolün adı' },
        },
        required: ['targetUser', 'roleName'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'timeout_member',
      description: 'Sunucudaki bir üyeyi belirli bir süre susturur (zamanaşımı / timeout).',
      parameters: {
        type: 'object',
        properties: {
          targetUser: { type: 'string', description: 'Susturulacak üyenin etiketi, IDsi veya adı' },
          durationMinutes: { type: 'number', description: 'Kaç dakika susturulacak (varsayılan: 5)' },
          reason: { type: 'string', description: 'Susturma sebebi' },
        },
        required: ['targetUser', 'durationMinutes'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'untimeout_member',
      description: 'Susturulmuş bir üyenin susturmasını (timeout) kaldırır.',
      parameters: {
        type: 'object',
        properties: {
          targetUser: { type: 'string', description: 'Susturması kaldırılacak üyenin etiketi, IDsi veya adı' },
        },
        required: ['targetUser'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'kick_member',
      description: 'Sunucudaki bir üyeyi sunucudan atar (kick).',
      parameters: {
        type: 'object',
        properties: {
          targetUser: { type: 'string', description: 'Atılacak üyenin etiketi, IDsi veya adı' },
          reason: { type: 'string', description: 'Atılma sebebi' },
        },
        required: ['targetUser'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ban_member',
      description: 'Sunucudaki bir üyeyi sunucudan yasaklar (banlar).',
      parameters: {
        type: 'object',
        properties: {
          targetUser: { type: 'string', description: 'Yasaklanacak üyenin etiketi, IDsi veya adı' },
          reason: { type: 'string', description: 'Yasaklanma sebebi' },
        },
        required: ['targetUser'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'purge_messages',
      description: 'Kanaldaki son mesajları topluca siler (temizler).',
      parameters: {
        type: 'object',
        properties: {
          count: { type: 'number', description: 'Silinecek mesaj sayısı (1 ile 100 arası)' },
        },
        required: ['count'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'lock_channel',
      description: 'Mevcut kanalı kilitler (üyelerin mesaj yazmasını engeller).',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string', description: 'Kilitleme sebebi' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'unlock_channel',
      description: 'Kilitlenmiş kanalın kilidini açar.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'slowmode_channel',
      description: 'Kanalda yavaş mod (slowmode) ayarlar.',
      parameters: {
        type: 'object',
        properties: {
          seconds: { type: 'number', description: 'Mesajlar arası bekleme saniyesi (0 kapatır)' },
        },
        required: ['seconds'],
      },
    },
  },
];

/**
 * Resolves a guild member from user mention, ID, or username.
 */
async function resolveGuildMember(guild, searchStr) {
  if (!guild || !searchStr) return null;
  const cleanId = searchStr.replace(/[<@!>]/g, '').trim();

  // 1. Direct ID match
  if (/^\d{17,20}$/.test(cleanId)) {
    try {
      const member = await guild.members.fetch(cleanId).catch(() => null);
      if (member) return member;
    } catch {}
  }

  // 2. Search by username or display name
  const query = searchStr.toLowerCase().replace('@', '').trim();
  const found = guild.members.cache.find(
    (m) =>
      m.user.username.toLowerCase() === query ||
      m.displayName.toLowerCase() === query ||
      m.user.username.toLowerCase().includes(query) ||
      m.displayName.toLowerCase().includes(query)
  );

  return found || null;
}

/**
 * Resolves a role by name or ID.
 */
function resolveGuildRole(guild, roleStr) {
  if (!guild || !roleStr) return null;
  const clean = roleStr.replace(/[<@&>]/g, '').trim().toLowerCase();

  return (
    guild.roles.cache.get(clean) ||
    guild.roles.cache.find((r) => r.name.toLowerCase() === clean) ||
    guild.roles.cache.find((r) => r.name.toLowerCase().includes(clean)) ||
    null
  );
}

/**
 * Executes an AI tool call with strict Discord permission checks and hierarchy checks.
 */
async function executeAiToolCall(toolCall, message) {
  const { name, arguments: rawArgs } = toolCall.function;
  let args = {};
  try {
    args = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs;
  } catch {
    args = {};
  }

  const guild = message.guild;
  const issuer = message.member;
  const botMember = guild.members.me;

  // ========================================================
  // 1. ROL VERME (give_role)
  // ========================================================
  if (name === 'give_role') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.ManageRoles) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Hop hemşerim nereye? Rol vermek için `Rolleri Yönet` yetkisine sahip olman lazım. Beni maşa yapamazsın ahaha!' };
    }
    if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
      return { success: false, reason: 'BOT_YETKI_YOK', message: 'Sunucuda rol verme yetkim (Rolleri Yönet) yok kankam, yetkimi kontrol et.' };
    }

    const targetMember = await resolveGuildMember(guild, args.targetUser);
    if (!targetMember) {
      return { success: false, reason: 'UYE_BULUNAMADI', message: `\`${args.targetUser}\` adında bir üye sunucuda bulunamadı.` };
    }

    const role = resolveGuildRole(guild, args.roleName);
    if (!role) {
      return { success: false, reason: 'ROL_BULUNAMADI', message: `Sunucuda \`${args.roleName}\` adında bir rol bulamadım kanka.` };
    }

    if (role.position >= botMember.roles.highest.position) {
      return { success: false, reason: 'HIYERARSI', message: `\`${role.name}\` rolü benim en yüksek rolümden daha yukarıda veya eşit, o yüzden bu rolü veremem.` };
    }

    try {
      await targetMember.roles.add(role, `Midnight AI Yetkili Komutu: İsteyen @${issuer.user.tag}`);
      return {
        success: true,
        message: `<@${targetMember.id}> kullanıcısına **${role.name}** rolü başarıyla verildi! Hayırlı uğurlu olsun. ✨`,
      };
    } catch (err) {
      return { success: false, error: err.message, message: `Rol verilirken bir hata oluştu: ${err.message}` };
    }
  }

  // ========================================================
  // 2. ROL ALMA (remove_role)
  // ========================================================
  if (name === 'remove_role') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.ManageRoles) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Rol almak için `Rolleri Yönet` yetkin olması lazım kankam, yetkin yetmiyor.' };
    }

    const targetMember = await resolveGuildMember(guild, args.targetUser);
    if (!targetMember) {
      return { success: false, reason: 'UYE_BULUNAMADI', message: `\`${args.targetUser}\` adlı üye bulunamadı.` };
    }

    const role = resolveGuildRole(guild, args.roleName);
    if (!role) {
      return { success: false, reason: 'ROL_BULUNAMADI', message: `\`${args.roleName}\` rolü bulunamadı.` };
    }

    if (role.position >= botMember.roles.highest.position) {
      return { success: false, reason: 'HIYERARSI', message: `\`${role.name}\` rolü benden yüksekte, müdahale edemem.` };
    }

    try {
      await targetMember.roles.remove(role, `Midnight AI: İsteyen @${issuer.user.tag}`);
      return {
        success: true,
        message: `<@${targetMember.id}> kullanıcısından **${role.name}** rolü geri alındı.`,
      };
    } catch (err) {
      return { success: false, message: `Rol alınırken hata: ${err.message}` };
    }
  }

  // ========================================================
  // 3. SUSTURMA (timeout_member)
  // ========================================================
  if (name === 'timeout_member') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.ModerateMembers) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Birini susturmak için `Üyeleri Zamanaşımına Uğrat` yetkisine sahip olmalısın dostum.' };
    }
    if (!botMember.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
      return { success: false, reason: 'BOT_YETKI_YOK', message: 'Sunucuda susturma yetkim yok kankam.' };
    }

    const targetMember = await resolveGuildMember(guild, args.targetUser);
    if (!targetMember) {
      return { success: false, reason: 'UYE_BULUNAMADI', message: `Susturulacak üye bulunamadı: \`${args.targetUser}\`` };
    }

    if (!targetMember.moderatable) {
      return { success: false, reason: 'DOKUNULMAZ', message: `<@${targetMember.id}> benden veya senden daha yetkili, ona dokunamam!` };
    }

    const minutes = Math.max(1, Math.min(10080, Number(args.durationMinutes) || 5));
    const reason = args.reason || `Midnight AI: İsteyen @${issuer.user.tag}`;

    try {
      await targetMember.timeout(minutes * 60 * 1000, reason);
      return {
        success: true,
        message: `<@${targetMember.id}> **${minutes} dakika** boyunca susturuldu! *(Sebep: ${args.reason || 'Belirtilmedi'})* Köşede biraz düşünsün bakalım. 🤫`,
      };
    } catch (err) {
      return { success: false, message: `Sustururken hata: ${err.message}` };
    }
  }

  // ========================================================
  // 4. SUSTURMA KALDIR (untimeout_member)
  // ========================================================
  if (name === 'untimeout_member') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.ModerateMembers) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Susturma kaldırmak için yetkin yetersiz.' };
    }
    const targetMember = await resolveGuildMember(guild, args.targetUser);
    if (!targetMember) return { success: false, message: 'Üye bulunamadı.' };

    try {
      await targetMember.timeout(null, `Midnight AI: Cezası kaldırıldı by @${issuer.user.tag}`);
      return {
        success: true,
        message: `<@${targetMember.id}> kullanıcısının susturması kaldırıldı, artık konuşabilir.`,
      };
    } catch (err) {
      return { success: false, message: `Hata: ${err.message}` };
    }
  }

  // ========================================================
  // 5. SUNUCUDAN ATMA (kick_member)
  // ========================================================
  if (name === 'kick_member') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.KickMembers) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Birini kicklemek için `Üyeleri At` yetkin olmalı kanka!' };
    }
    const targetMember = await resolveGuildMember(guild, args.targetUser);
    if (!targetMember) return { success: false, message: 'Atılacak üye bulunamadı.' };
    if (!targetMember.kickable) return { success: false, message: 'Bu üyeyi atamam, rolü benden yüksek.' };

    try {
      await targetMember.kick(args.reason || `Midnight AI Kick: @${issuer.user.tag}`);
      return {
        success: true,
        message: `**${targetMember.user.tag}** sunucudan tekmelendi! 👢 *(Sebep: ${args.reason || 'Belirtilmedi'})*`,
      };
    } catch (err) {
      return { success: false, message: `Atma hatası: ${err.message}` };
    }
  }

  // ========================================================
  // 6. SUNUCUDAN YASAKLAMA (ban_member)
  // ========================================================
  if (name === 'ban_member') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.BanMembers) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Ban yetkin yok kankacığım, kimi banlıyorsun sen öyle kafana göre? 😂' };
    }
    const targetMember = await resolveGuildMember(guild, args.targetUser);
    if (!targetMember) return { success: false, message: 'Yasaklanacak üye bulunamadı.' };
    if (!targetMember.bannable) return { success: false, message: 'Bu üyeyi banlayamam, rolü benden yüksek!' };

    try {
      await targetMember.ban({ reason: args.reason || `Midnight AI Ban: @${issuer.user.tag}` });
      return {
        success: true,
        message: `🔨 **${targetMember.user.tag}** sunucudan kalıcı olarak uçuruldu! *(Sebep: ${args.reason || 'Kural İhlali'})* Kapı dışarı!`,
      };
    } catch (err) {
      return { success: false, message: `Ban hatası: ${err.message}` };
    }
  }

  // ========================================================
  // 7. MESAJ TEMİZLEME (purge_messages)
  // ========================================================
  if (name === 'purge_messages') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.ManageMessages) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Mesajları silmek için `Mesajları Yönet` yetkin olmalı.' };
    }
    if (!botMember.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
      return { success: false, message: 'Mesajları silmek için kanalda yetkim yok.' };
    }

    const count = Math.max(1, Math.min(100, Number(args.count) || 10));
    try {
      const deleted = await message.channel.bulkDelete(count, true);
      const notify = await message.channel.send(`🧹 **${deleted.size}** adet mesaj süpürüldü, ortalık pırıl pırıl!`);
      setTimeout(() => notify.delete().catch(() => {}), 4000);
      return { success: true, silent: true };
    } catch (err) {
      return { success: false, message: `Mesajlar silinirken hata: ${err.message}` };
    }
  }

  // ========================================================
  // 8. KANAL KİLİTLE (lock_channel)
  // ========================================================
  if (name === 'lock_channel') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.ManageChannels) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Kanalı kilitlemek için `Kanalları Yönet` yetkin lazım.' };
    }
    try {
      await message.channel.permissionOverwrites.edit(guild.roles.everyone, {
        SendMessages: false,
      });
      return {
        success: true,
        message: `🔒 Bu kanal kilitlendi! İkinci bir duyuruya kadar üyelerin yazması durduruldu. *(Sebep: ${args.reason || 'Yönetici Talebi'})*`,
      };
    } catch (err) {
      return { success: false, message: `Kilitleme hatası: ${err.message}` };
    }
  }

  // ========================================================
  // 9. KANAL KİLİDİNİ AÇ (unlock_channel)
  // ========================================================
  if (name === 'unlock_channel') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.ManageChannels) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Kanal kilidini açmak için yetkin yetersiz.' };
    }
    try {
      await message.channel.permissionOverwrites.edit(guild.roles.everyone, {
        SendMessages: null,
      });
      return {
        success: true,
        message: `🔓 Kanal kilidi açıldı! Artık sohbet serbest kankalar, devam edebilirsiniz.`,
      };
    } catch (err) {
      return { success: false, message: `Kilit açma hatası: ${err.message}` };
    }
  }

  // ========================================================
  // 10. YAVAŞ MOD (slowmode_channel)
  // ========================================================
  if (name === 'slowmode_channel') {
    if (!issuer.permissions.has(PermissionsBitField.Flags.ManageChannels) && !issuer.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return { success: false, reason: 'YETKI_YOK', message: 'Yavaş mod ayarlamak için `Kanalları Yönet` yetkin olmalı.' };
    }
    const sec = Math.max(0, Math.min(21600, Number(args.seconds) || 0));
    try {
      await message.channel.setRateLimitPerUser(sec);
      return {
        success: true,
        message: sec === 0 ? '⚡ Kanalda yavaş mod kapatıldı!' : `🐢 Kanalda yavaş mod **${sec} saniye** olarak ayarlandı.`,
      };
    } catch (err) {
      return { success: false, message: `Yavaş mod hatası: ${err.message}` };
    }
  }

  return { success: false, message: `Bilinmeyen fonksiyon: ${name}` };
}

module.exports = {
  AI_ADMIN_TOOLS,
  executeAiToolCall,
};
