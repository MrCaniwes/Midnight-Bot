let ChannelType = { GuildText: 0, GuildVoice: 2, GuildCategory: 4 };
let PermissionsBitField = {
  Flags: {
    ManageChannels: 16n,
    ManageRoles: 268435456n,
    Administrator: 8n,
    SendMessages: 2048n,
    ViewChannel: 1024n,
    ReadMessageHistory: 65536n,
    AddReactions: 64n,
    EmbedLinks: 16384n,
    UseExternalEmojis: 262144n,
    UseExternalStickers: 137438953472n,
    CreatePublicThreads: 34359738368n,
    SendMessagesInThreads: 274877906944n,
    ManageGuild: 32n,
    KickMembers: 2n,
    BanMembers: 4n,
    ManageMessages: 8192n,
    MuteMembers: 4194304n,
    DeafenMembers: 8388608n,
    MoveMembers: 16777216n,
    MentionEveryone: 131072n,
    ManageNicknames: 134217728n,
    ViewAuditLog: 128n,
    AttachFiles: 32768n,
    Connect: 1048576n,
    Speak: 2097152n,
    Stream: 512n,
    UseVAD: 33554432n,
  },
};
try {
  const djs = require('discord.js');
  if (djs.ChannelType) ChannelType = djs.ChannelType;
  if (djs.PermissionsBitField) PermissionsBitField = djs.PermissionsBitField;
} catch {}

const PERMISSION_MAP = {
  Administrator: PermissionsBitField.Flags.Administrator,
  ManageGuild: PermissionsBitField.Flags.ManageGuild,
  ManageRoles: PermissionsBitField.Flags.ManageRoles,
  ManageChannels: PermissionsBitField.Flags.ManageChannels,
  KickMembers: PermissionsBitField.Flags.KickMembers,
  BanMembers: PermissionsBitField.Flags.BanMembers,
  ManageMessages: PermissionsBitField.Flags.ManageMessages,
  MuteMembers: PermissionsBitField.Flags.MuteMembers,
  DeafenMembers: PermissionsBitField.Flags.DeafenMembers,
  MoveMembers: PermissionsBitField.Flags.MoveMembers,
  MentionEveryone: PermissionsBitField.Flags.MentionEveryone,
  ManageNicknames: PermissionsBitField.Flags.ManageNicknames,
  ViewAuditLog: PermissionsBitField.Flags.ViewAuditLog,
  ViewChannel: PermissionsBitField.Flags.ViewChannel,
  SendMessages: PermissionsBitField.Flags.SendMessages,
  ReadMessageHistory: PermissionsBitField.Flags.ReadMessageHistory,
  AddReactions: PermissionsBitField.Flags.AddReactions,
  EmbedLinks: PermissionsBitField.Flags.EmbedLinks,
  AttachFiles: PermissionsBitField.Flags.AttachFiles,
  UseExternalEmojis: PermissionsBitField.Flags.UseExternalEmojis,
  UseExternalStickers: PermissionsBitField.Flags.UseExternalStickers,
  CreatePublicThreads: PermissionsBitField.Flags.CreatePublicThreads,
  SendMessagesInThreads: PermissionsBitField.Flags.SendMessagesInThreads,
  Connect: PermissionsBitField.Flags.Connect,
  Speak: PermissionsBitField.Flags.Speak,
  Stream: PermissionsBitField.Flags.Stream,
  UseVAD: PermissionsBitField.Flags.UseVAD,
};

const CHANNEL_GRANULAR_PERM_KEYS = [
  'ViewChannel',
  'SendMessages',
  'EmbedLinks',
  'AttachFiles',
  'AddReactions',
  'UseExternalEmojis',
  'UseExternalStickers',
  'MentionEveryone',
  'ReadMessageHistory',
  'ManageMessages',
  'CreatePublicThreads',
  'SendMessagesInThreads',
  'Connect',
  'Speak',
  'Stream',
  'UseVAD',
  'MuteMembers',
  'MoveMembers',
];
const logger = require('./logger');

const AI_BASE_URL = process.env.AI_BASE_URL || 'https://9router.mrcaniwes.store/v1';
const AI_API_KEY = process.env.AI_API_KEY || '';

/**
 * Yapay zeka ile profesyonel bir Discord sunucu mimarisi şablonu (JSON) üretir veya revize eder.
 */
async function generateServerTemplate({ prompt, theme = '', currentStructure = null, revisionPrompt = null }) {
  if (!prompt && !theme && !revisionPrompt) {
    return { success: false, error: 'Lütfen bir sunucu fikri veya prompt girin.' };
  }

  const systemInstruction = `Sen profesyonel bir Discord Sunucu Mimarısın ve Topluluk Yöneticisisin.
Görevin, kullanıcının isteklerine göre modern, estetik, organize ve Türkçe emoji/simgelerle zenginleştirilmiş eksiksiz bir Discord sunucu şablonu oluşturmaktır.

ÇIKTI KURALI:
1. SADECE VE SADECE GEÇERLİ JSON FORMATINDA CEVAP VER. Markdown açıklama, selamlaşma, backtick veya fazladan hiçbir metin yazma.
2. JSON şeman şu yapıda olmalıdır:
{
  "serverName": "Örn: VALORANT TURKEY • TOPLULUK",
  "description": "Sunucunun kısa tanıtımı",
  "roles": [
    { "name": "👑 Kurucu", "color": "#F1C40F", "hoist": true, "permissions": ["Administrator"] },
    { "name": "🛡️ Yönetici", "color": "#E74C3C", "hoist": true },
    { "name": "⚔️ Moderatör", "color": "#3498DB", "hoist": true },
    { "name": "💎 VIP", "color": "#9B59B6", "hoist": true },
    { "name": "🎮 Oyuncu / Üye", "color": "#2ECC71", "hoist": false }
  ],
  "categories": [
    {
      "name": "📌・ÖNEMLİ BİLGİLER",
      "channels": [
        { "name": "kurallar", "type": "GUILD_TEXT", "topic": "Sunucu kuralları", "readOnly": true },
        { "name": "duyurular", "type": "GUILD_TEXT", "topic": "Sunucu duyuruları", "readOnly": true },
        { "name": "hoş-geldin", "type": "GUILD_TEXT", "topic": "Aramıza katılanlar", "readOnly": true }
      ]
    },
    {
      "name": "💬・SOHBET ALANI",
      "channels": [
        { "name": "sohbet", "type": "GUILD_TEXT", "topic": "Genel sohbet alanı" },
        { "name": "foto-medya", "type": "GUILD_TEXT", "topic": "Resim ve video paylaşımı" },
        { "name": "bot-komut", "type": "GUILD_TEXT", "topic": "Bot komutları" }
      ]
    },
    {
      "name": "🔊・SES ODALARI",
      "channels": [
        { "name": "Sohbet Odası 1", "type": "GUILD_VOICE", "userLimit": 0 },
        { "name": "Sohbet Odası 2", "type": "GUILD_VOICE", "userLimit": 0 },
        { "name": "Duo (2 Kişilik)", "type": "GUILD_VOICE", "userLimit": 2 },
        { "name": "Squad (5 Kişilik)", "type": "GUILD_VOICE", "userLimit": 5 },
        { "name": "AFK Odası", "type": "GUILD_VOICE", "userLimit": 0 }
      ]
    }
  ]
}

Kurallar:
- "type" sadece "GUILD_TEXT" veya "GUILD_VOICE" olabilir.
- "color" geçerli bir hex renk kodu olmalıdır (Örn: #5865F2, #E74C3C, #10B981 vb.).
- Kanal ve kategori isimlerine Discord topluluklarına uygun şık emojiler ekle (Örn: 💬・sohbet, 📢・duyuru, 🎮・valorant).
- Rol hiyerarşisi en yetkiliden en yetkisize doğru sıralı olmalıdır.
- "readOnly" true ise sadece yetkililer mesaj atabilir (@everyone salt okunur).
- "isPrivate" true ise @everyone kanalı göremez. "allowedRoles" (izinli rol adları dizisi) ve "deniedRoles" (engelli rol adları dizisi) kullanılabilir.
- Kanal bazlı detaylı izinler için her kanalda isteğe bağlı "roleOverrides" objesi kullanılabilir. Format:
  "roleOverrides": {
    "@everyone": { "allow": [], "deny": ["EmbedLinks", "AttachFiles", "AddReactions"] },
    "Rol Adı": { "allow": ["AttachFiles"], "deny": ["MentionEveryone"] }
  }
- Geçerli kanal izin anahtarları:
  Metin: ViewChannel, SendMessages, EmbedLinks (bağlantı ekle), AttachFiles (dosya/resim/video ekle), AddReactions (tepki ekle), UseExternalEmojis (harici emoji), UseExternalStickers (harici çıkartma), MentionEveryone (@everyone etiketle), ReadMessageHistory (mesaj geçmişi), CreatePublicThreads (alt başlık oluştur), SendMessagesInThreads (alt başlıklara yaz), ManageMessages (mesajları yönet).
  Ses: ViewChannel, Connect (bağlan), Speak (konuş), Stream (ekran paylaş/yayın), UseVAD (ses eylemi), MuteMembers (üyeleri sustur), MoveMembers (üyeleri taşı).
- Kullanıcı "tüm kanallarda bağlantı eklemeyi kapat", "sohbet kanalında X rolünün resim/dosya atmasını engelle" gibi isteklerde bulunduğunda ilgili kanalların "roleOverrides" alanını bu anahtarlarla eksiksiz doldur.`;

  let userMessage = '';
  if (currentStructure && revisionPrompt) {
    userMessage = `MEVCUT SUNUCU ŞABLONU:\n${JSON.stringify(currentStructure, null, 2)}\n\nYAPILACAK REVİZYON İSTEĞİ:\n${revisionPrompt}\n\nLütfen mevcut şablonu koruyarak istenen revizyonları eksiksiz yap ve GÜNCELLENMİŞ JSON'ı döndür.`;
  } else {
    userMessage = `Kullanıcı İsteği / Sunucu Konsepti: ${prompt || theme}\nTema: ${theme || 'Genel Topluluk'}\n\nBu konsept için zengin, profesyonel ve eksiksiz bir Discord sunucu şablonu üret.`;
  }

  try {
    const response = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        Authorization: `Bearer ${AI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gemini/gemini-3.5-flash-lite',
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.6,
        max_tokens: 3000,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return { success: false, error: `AI Servis Hatası: ${response.status} - ${errText}` };
    }

    const rawText = await response.text();
    let rawContent = '';

    try {
      const data = JSON.parse(rawText);
      rawContent = data?.choices?.[0]?.message?.content || '';
    } catch {
      // 9Router SSE streaming yanıtı dönerse güvenli birleştirme
      const lines = rawText.split('\n');
      let combined = '';
      for (const l of lines) {
        const trimmed = l.trim();
        if (trimmed.startsWith('data:') && !trimmed.includes('[DONE]')) {
          try {
            const jsonPart = trimmed.replace(/^data:\s*/, '');
            const chunk = JSON.parse(jsonPart);
            combined += chunk.choices?.[0]?.delta?.content || chunk.choices?.[0]?.message?.content || '';
          } catch {}
        }
      }
      rawContent = combined;
    }

    if (!rawContent || !rawContent.trim()) {
      return { success: false, error: 'Yapay zeka motorundan boş yanıt alındı. Lütfen tekrar deneyin.' };
    }

    // JSON çıkarma ve temizleme
    let jsonStr = rawContent.trim();
    const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch) {
      jsonStr = codeBlockMatch[1].trim();
    } else {
      const startIdx = jsonStr.indexOf('{');
      const endIdx = jsonStr.lastIndexOf('}');
      if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
        jsonStr = jsonStr.substring(startIdx, endIdx + 1);
      }
    }

    const structure = JSON.parse(jsonStr);

    // Temel doğrulama
    if (!structure.serverName) structure.serverName = 'Yeni Discord Sunucusu';
    if (!Array.isArray(structure.roles)) structure.roles = [];
    if (!Array.isArray(structure.categories)) structure.categories = [];

    return { success: true, structure };
  } catch (err) {
    logger.error('SERVER_BUILDER', `AI Şablon Üretim Hatası: ${err.message}`);
    return { success: false, error: 'Yapay zeka şablon oluştururken bir hata oluştu: ' + err.message };
  }
}

/**
 * Hazırlanan veya düzenlenen sunucu şemasını Discord sunucusuna canlı uygular.
 */
async function applyServerStructure({ client, guildId, structure, mode = 'APPEND' }) {
  if (!client || !guildId || !structure) {
    return { success: false, error: 'Eksik parametreler.' };
  }

  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) {
    return { success: false, error: 'Bot bu sunucuda bulunamadı.' };
  }

  const me = await guild.members.fetchMe().catch(() => guild.members.me);
  if (!me || !me.permissions.has(PermissionsBitField.Flags.ManageChannels) || !me.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
    return {
      success: false,
      error: 'Botun sunucuyu kurabilmesi için "Kanalları Yönet" ve "Rolleri Yönet" yetkilerine sahip olması gerekir.',
    };
  }

  let rolesCreated = 0;
  let rolesUpdated = 0;
  let rolesDeleted = 0;
  const rolesSkippedHigher = [];
  let categoriesCreated = 0;
  let categoriesReused = 0;
  let channelsCreated = 0;
  let channelsUpdated = 0;

  try {
    // Canlı rol ve kanal listesini çek
    let currentRoles = await guild.roles.fetch().catch(() => guild.roles.cache);
    let currentChannels = await guild.channels.fetch().catch(() => guild.channels.cache);

    // 1. CLEAN_INSTALL Modu: Eski kanalları ve rolleri sil
    if (mode === 'CLEAN_INSTALL') {
      logger.info('SERVER_BUILDER', `${guild.name} sunucusunda temiz kurulum başlatıldı. Eski kanallar ve roller siliniyor...`);
      
      // Kanalları canlı getir ve sil
      for (const [, channel] of currentChannels) {
        try {
          if (channel && channel.deletable) {
            await channel.delete('AI Sunucu Mimarı: Temiz Kurulum');
          }
        } catch (delErr) {
          // Sistem kanalları veya yetki yetmeyenler atlanır
        }
      }

      // Rolleri sil (Botun silebildiği ve botun en yüksek rolünün altındaki roller)
      const rolesArray = Array.from(currentRoles.values());
      for (const role of rolesArray) {
        if (!role || role.id === guild.id || role.managed) continue;

        // Botun en yüksek rolünden yukarıda veya aynı sırada olan roller Discord kuralı gereği bot tarafından silinemez
        if (role.position >= me.roles.highest.position) {
          rolesSkippedHigher.push(role.name);
          continue;
        }

        try {
          await role.delete('AI Sunucu Mimarı: Temiz Kurulum');
          rolesDeleted++;
        } catch (roleDelErr) {
          logger.warn('SERVER_BUILDER', `Rol silinemedi (${role.name}): ${roleDelErr.message}`);
        }
      }

      if (rolesSkippedHigher.length > 0) {
        logger.warn(
          'SERVER_BUILDER',
          `${rolesSkippedHigher.length} rol botun rolünden (${me.roles.highest.name}) daha yüksek olduğu için silinemedi: ${rolesSkippedHigher.join(', ')}`
        );
      }

      // Silme sonrası canlı listeyi tazele
      currentRoles = await guild.roles.fetch().catch(() => guild.roles.cache);
      currentChannels = await guild.channels.fetch().catch(() => guild.channels.cache);
    }

    // 2. Rolleri Oluştur veya Güncelle (Akıllı Senkronizasyon)
    const rolesList = Array.isArray(structure.roles) ? structure.roles : [];
    const createdRolesMap = new Map(); // Rol adı / ID -> Rol ID
    const newlyCreatedRoles = []; // Pozisyonlama için yeni açılan roller

    for (const r of rolesList) {
      try {
        const roleData = {
          name: r.name || 'Yeni Rol',
          color: r.color || '#99AAB5',
          hoist: Boolean(r.hoist),
          reason: 'AI Sunucu Mimarı tarafından güncellendi/oluşturuldu',
        };

        if (Array.isArray(r.permissions) && r.permissions.length > 0) {
          const bitfieldList = [];
          for (const permKey of r.permissions) {
            if (PERMISSION_MAP[permKey]) {
              // Administrator yetkisi sadece botta da Administrator varsa atanabilir
              if (permKey === 'Administrator' && !me.permissions.has(PermissionsBitField.Flags.Administrator)) {
                continue;
              }
              bitfieldList.push(PERMISSION_MAP[permKey]);
            }
          }
          if (bitfieldList.length > 0) {
            roleData.permissions = bitfieldList;
          }
        }

        // APPEND modunda var olan rolü kontrol et
        let existingRole = null;
        if (mode !== 'CLEAN_INSTALL') {
          if (r.id) {
            existingRole = currentRoles.get(r.id);
          }
          if (!existingRole && r.name) {
            const norm = r.name.trim().toLowerCase();
            existingRole = currentRoles.find(
              (ro) => !ro.managed && ro.id !== guild.id && ro.name.trim().toLowerCase() === norm
            );
          }
        }

        if (existingRole) {
          // Var olan rol bulundu: Botun yetkisi yetiyorsa düzenle
          if (existingRole.position >= me.roles.highest.position) {
            rolesSkippedHigher.push(existingRole.name);
          } else {
            try {
              await existingRole.edit(roleData);
              rolesUpdated++;
            } catch (editErr) {
              logger.warn('SERVER_BUILDER', `Rol güncellenemedi (${existingRole.name}): ${editErr.message}`);
            }
          }

          createdRolesMap.set(r.name.trim().toLowerCase(), existingRole.id);
          createdRolesMap.set(r.name.trim(), existingRole.id);
          if (r.id) createdRolesMap.set(r.id, existingRole.id);
        } else {
          // Rol sunucuda yok: Sıfırdan oluştur
          const createdRole = await guild.roles.create(roleData);
          createdRolesMap.set(r.name.trim().toLowerCase(), createdRole.id);
          createdRolesMap.set(r.name.trim(), createdRole.id);
          if (r.id) createdRolesMap.set(r.id, createdRole.id);
          newlyCreatedRoles.push(createdRole);
          rolesCreated++;
        }
      } catch (roleErr) {
        logger.warn('SERVER_BUILDER', `Rol işlemi hatası (${r.name}): ${roleErr.message}`);
      }
    }

    // Yeni Oluşturulan Roller için Hiyerarşi Pozisyonlandırması
    if (newlyCreatedRoles.length > 0) {
      try {
        const freshMe = await guild.members.fetchMe().catch(() => guild.members.me);
        const highestAllowedPos = Math.max(1, freshMe.roles.highest.position - 1);

        const rolePositions = [];
        for (let i = 0; i < newlyCreatedRoles.length; i++) {
          const roleObj = newlyCreatedRoles[i];
          const targetPos = Math.max(1, highestAllowedPos - i);
          rolePositions.push({ role: roleObj.id, position: targetPos });
        }

        if (rolePositions.length > 0) {
          await guild.roles.setPositions(rolePositions);
        }
      } catch (posErr) {
        logger.warn('SERVER_BUILDER', `Rol pozisyon ayarlama hatası: ${posErr.message}`);
      }
    }

    // 3. Kategorileri ve Kanalları Oluştur / Senkronize Et
    const categoriesList = Array.isArray(structure.categories) ? structure.categories : [];

    for (const cat of categoriesList) {
      let targetCategory = null;

      // APPEND modunda var olan kategoriyi kontrol et
      if (mode !== 'CLEAN_INSTALL') {
        if (cat.id) {
          const c = currentChannels.get(cat.id);
          if (c && (c.type === ChannelType.GuildCategory || c.type === 4)) targetCategory = c;
        }
        if (!targetCategory && cat.name) {
          const norm = cat.name.trim().toLowerCase();
          targetCategory = currentChannels.find(
            (c) => (c.type === ChannelType.GuildCategory || c.type === 4) && c.name.trim().toLowerCase() === norm
          );
        }
      }

      if (targetCategory) {
        // Var olan kategori bulundu: İsim değişmişse güncelle
        if (targetCategory.name !== cat.name) {
          try {
            await targetCategory.edit({ name: cat.name });
          } catch {}
        }
        categoriesReused++;
      } else {
        // Kategori yok: Yeni oluştur
        try {
          targetCategory = await guild.channels.create({
            name: cat.name || 'KATEGORİ',
            type: ChannelType.GuildCategory,
            reason: 'AI Sunucu Mimarı tarafından oluşturuldu',
          });
          categoriesCreated++;
        } catch (catErr) {
          logger.warn('SERVER_BUILDER', `Kategori oluşturulamadı (${cat.name}): ${catErr.message}`);
        }
      }

      const channelsList = Array.isArray(cat.channels) ? cat.channels : [];
      for (const ch of channelsList) {
        try {
          const isVoice = ch.type === 'GUILD_VOICE' || ch.type === 2;
          const channelType = isVoice ? ChannelType.GuildVoice : ChannelType.GuildText;

          // İzin Üzerine Yazmaları (Permission Overwrites) Hazırla
          const overwrites = [];

          if (ch.isPrivate) {
            // Gizli kanal: @everyone kanalı göremez
            overwrites.push({
              id: guild.id,
              deny: [PermissionsBitField.Flags.ViewChannel],
            });
          } else if (!isVoice && ch.readOnly) {
            // Salt Okunur (Duyuru/Kural Kanalı): @everyone mesaj atamaz ve tepki veremez
            overwrites.push({
              id: guild.id,
              deny: [PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AddReactions],
              allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.ReadMessageHistory],
            });
          }

          // 1. Giriş İzni Olan Roller (Allowed Roles)
          if (Array.isArray(ch.allowedRoles) && ch.allowedRoles.length > 0) {
            for (const allowedRoleName of ch.allowedRoles) {
              const cleanName = (allowedRoleName || '').trim();
              const matchedRoleId =
                createdRolesMap.get(cleanName) ||
                createdRolesMap.get(cleanName.toLowerCase()) ||
                currentRoles.find((role) => role.name.trim().toLowerCase() === cleanName.toLowerCase() || role.id === cleanName)?.id;

              if (matchedRoleId) {
                overwrites.push({
                  id: matchedRoleId,
                  allow: isVoice
                    ? [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.Speak]
                    : [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
                });
              }
            }
          }

          // 2. Giriş İzni Olmayan / Engellenen Roller (Denied Roles)
          if (Array.isArray(ch.deniedRoles) && ch.deniedRoles.length > 0) {
            for (const deniedRoleName of ch.deniedRoles) {
              const cleanName = (deniedRoleName || '').trim();
              const matchedRoleId =
                createdRolesMap.get(cleanName) ||
                createdRolesMap.get(cleanName.toLowerCase()) ||
                currentRoles.find((role) => role.name.trim().toLowerCase() === cleanName.toLowerCase() || role.id === cleanName)?.id;

              if (matchedRoleId) {
                const existingIdx = overwrites.findIndex((o) => o.id === matchedRoleId);
                const denyBits = isVoice
                  ? [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect]
                  : [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages];

                if (existingIdx !== -1) {
                  overwrites[existingIdx].deny = [
                    ...(overwrites[existingIdx].deny || []),
                    ...denyBits,
                  ];
                } else {
                  overwrites.push({
                    id: matchedRoleId,
                    deny: denyBits,
                  });
                }
              }
            }
          }

          // 3. Rol Bazlı Detaylı Kanal İzinleri (roleOverrides: @everyone ve belirli roller için allow/deny)
          if (ch.roleOverrides && typeof ch.roleOverrides === 'object') {
            for (const [roleKey, permObj] of Object.entries(ch.roleOverrides)) {
              if (!permObj || typeof permObj !== 'object') continue;
              const cleanKey = (roleKey || '').trim();
              if (!cleanKey) continue;

              let targetId = null;
              if (cleanKey === '@everyone' || cleanKey === guild.id) {
                targetId = guild.id;
              } else {
                targetId =
                  createdRolesMap.get(cleanKey) ||
                  createdRolesMap.get(cleanKey.toLowerCase()) ||
                  currentRoles.find((role) => role.name.trim().toLowerCase() === cleanKey.toLowerCase() || role.id === cleanKey)?.id;
              }

              if (!targetId) continue;

              const allowBits = (Array.isArray(permObj.allow) ? permObj.allow : [])
                .map((k) => PERMISSION_MAP[k])
                .filter(Boolean);
              const denyBits = (Array.isArray(permObj.deny) ? permObj.deny : [])
                .map((k) => PERMISSION_MAP[k])
                .filter(Boolean);

              if (allowBits.length === 0 && denyBits.length === 0) continue;

              const existingIdx = overwrites.findIndex((o) => o.id === targetId);
              if (existingIdx !== -1) {
                const prevAllow = overwrites[existingIdx].allow || [];
                const prevDeny = overwrites[existingIdx].deny || [];
                const denySet = new Set([...prevDeny, ...denyBits]);
                const allowSet = new Set([...prevAllow, ...allowBits]);
                // Yeni gelen açık deny'lar allow'dan, açık allow'lar deny'dan çıkarılır
                for (const b of denyBits) allowSet.delete(b);
                for (const b of allowBits) denySet.delete(b);
                overwrites[existingIdx].allow = Array.from(allowSet);
                overwrites[existingIdx].deny = Array.from(denySet);
              } else {
                overwrites.push({
                  id: targetId,
                  allow: allowBits,
                  deny: denyBits,
                });
              }
            }
          }

          // Ses kanalında ekran paylaşımı kısıtlaması
          if (isVoice && ch.allowStream === false) {
            const existingIdx = overwrites.findIndex((o) => o.id === guild.id);
            if (existingIdx !== -1) {
              overwrites[existingIdx].deny = Array.from(
                new Set([...(overwrites[existingIdx].deny || []), PermissionsBitField.Flags.Stream])
              );
            } else {
              overwrites.push({
                id: guild.id,
                deny: [PermissionsBitField.Flags.Stream],
              });
            }
          }

          // Botun kendisi kanal kilitlendiğinde veya overwrite olduğunda mutlaka erişebilsin
          if (overwrites.length > 0) {
            const hasBotOverwrite = overwrites.some((o) => o.id === me.id);
            if (!hasBotOverwrite) {
              overwrites.push({
                id: me.id,
                allow: isVoice
                  ? [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.Speak]
                  : [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
              });
            }
          }

          // APPEND modunda var olan kanalı kontrol et (ID veya Kategori + İsim + Tip eşleşmesi)
          let existingCh = null;
          if (mode !== 'CLEAN_INSTALL') {
            if (ch.id) {
              existingCh = currentChannels.get(ch.id);
            }
            if (!existingCh && ch.name) {
              const norm = ch.name.trim().toLowerCase();
              // Önce aynı kategori altındaki aynı isim & tipteki kanala bak
              existingCh = currentChannels.find(
                (c) =>
                  c.parentId === targetCategory?.id &&
                  c.name.trim().toLowerCase() === norm &&
                  (isVoice ? (c.type === ChannelType.GuildVoice || c.type === 2) : (c.type === ChannelType.GuildText || c.type === 0))
              );
              // Kategori altında bulunamazsa genel olarak aynı isim & tipteki kanala bak
              if (!existingCh) {
                existingCh = currentChannels.find(
                  (c) =>
                    c.name.trim().toLowerCase() === norm &&
                    (isVoice ? (c.type === ChannelType.GuildVoice || c.type === 2) : (c.type === ChannelType.GuildText || c.type === 0))
                );
              }
            }
          }

          if (existingCh) {
            // Var Olan Kanalı Güncelle (İzinler, Başlık, Slowmode, Limit)
            const updateData = {};
            if (existingCh.name !== ch.name) updateData.name = ch.name;
            if (targetCategory && existingCh.parentId !== targetCategory.id) {
              updateData.parent = targetCategory.id;
            }
            if (!isVoice && typeof ch.topic === 'string' && existingCh.topic !== ch.topic) {
              updateData.topic = ch.topic;
            }
            if (!isVoice && typeof ch.slowmode === 'number' && existingCh.rateLimitPerUser !== ch.slowmode) {
              updateData.rateLimitPerUser = ch.slowmode;
            }
            if (isVoice && typeof ch.userLimit === 'number' && existingCh.userLimit !== ch.userLimit) {
              updateData.userLimit = ch.userLimit;
            }

            if (Object.keys(updateData).length > 0) {
              await existingCh.edit(updateData);
            }

            // Kanal izinlerini yeni şablondaki ayarlarla senkronize et
            await existingCh.permissionOverwrites.set(overwrites, 'AI Sunucu Mimarı: İzin Senkronizasyonu');
            channelsUpdated++;
          } else {
            // Var Olmayan Kanalı Sıfırdan Oluştur
            const channelOptions = {
              name: ch.name || 'kanal',
              type: channelType,
              parent: targetCategory ? targetCategory.id : null,
              reason: 'AI Sunucu Mimarı tarafından oluşturuldu',
            };

            if (!isVoice && ch.topic) channelOptions.topic = ch.topic;
            if (!isVoice && typeof ch.slowmode === 'number' && ch.slowmode > 0) {
              channelOptions.rateLimitPerUser = ch.slowmode;
            }
            if (isVoice && typeof ch.userLimit === 'number') {
              channelOptions.userLimit = ch.userLimit;
            }
            if (overwrites.length > 0) {
              channelOptions.permissionOverwrites = overwrites;
            }

            await guild.channels.create(channelOptions);
            channelsCreated++;
          }
        } catch (chErr) {
          logger.warn('SERVER_BUILDER', `Kanal işlemi hatası (${ch.name}): ${chErr.message}`);
        }
      }
    }

    logger.success(
      'SERVER_BUILDER',
      `${guild.name} sunucusunda kurulum tamamlandı: ${rolesCreated} yeni rol, ${rolesUpdated} güncellenen rol, ${categoriesCreated} yeni kategori, ${channelsCreated} yeni kanal, ${channelsUpdated} güncellenen kanal.`
    );

    return {
      success: true,
      rolesCreated,
      rolesUpdated,
      rolesDeleted,
      rolesSkippedHigher,
      categoriesCreated,
      categoriesReused,
      channelsCreated,
      channelsUpdated,
    };
  } catch (err) {
    logger.error('SERVER_BUILDER', `Sunucu kurulum hatası: ${err.message}`);
    return { success: false, error: 'Kurulum sırasında hata oluştu: ' + err.message };
  }
}

/**
 * Var olan canlı Discord sunucusunun rol, kategori ve kanal yapısını şablon JSON formatında çeker.
 */
async function fetchCurrentServerStructure({ client, guildId }) {
  if (!client || !guildId) {
    return { success: false, error: 'Eksik parametreler.' };
  }

  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) {
    return { success: false, error: 'Bot bu sunucuda bulunamadı.' };
  }

  try {
    const freshRoles = await guild.roles.fetch().catch(() => guild.roles.cache);
    const freshChannels = await guild.channels.fetch().catch(() => guild.channels.cache);

    // 1. Rolleri çıkar (Hiyerarşide en üstten en alta doğru)
    const sortedRoles = Array.from(freshRoles.values())
      .filter((r) => r.id !== guild.id && !r.managed) // @everyone ve bot entegrasyon rolleri hariç
      .sort((a, b) => b.position - a.position);

    const roles = [];
    for (const r of sortedRoles) {
      const activePermissions = [];
      for (const [permKey, bit] of Object.entries(PERMISSION_MAP)) {
        if (r.permissions.has(bit)) {
          activePermissions.push(permKey);
        }
      }

      roles.push({
        id: r.id,
        name: r.name,
        color: r.hexColor !== '#000000' ? r.hexColor : '#5865F2',
        hoist: Boolean(r.hoist),
        permissions: activePermissions,
      });
    }

    // 2. Kategorileri ve Kanalları çıkar
    const categoriesList = [];
    const categoryChannels = Array.from(freshChannels.values())
      .filter((c) => c && (c.type === ChannelType.GuildCategory || c.type === 4))
      .sort((a, b) => a.position - b.position);

    const nonCategoryChannels = Array.from(freshChannels.values())
      .filter((c) => c && c.type !== ChannelType.GuildCategory && c.type !== 4);

    // Rol ID -> Rol Adı haritası
    const roleIdToName = new Map();
    for (const r of freshRoles.values()) {
      roleIdToName.set(r.id, r.name);
    }

    const parseChannelObj = (ch) => {
      const isVoice = ch.type === ChannelType.GuildVoice || ch.type === 2;
      const chData = {
        id: ch.id,
        name: ch.name,
        type: isVoice ? 'GUILD_VOICE' : 'GUILD_TEXT',
        topic: ch.topic || '',
      };

      if (isVoice) {
        chData.userLimit = ch.userLimit || 0;
      } else if (ch.rateLimitPerUser) {
        chData.slowmode = ch.rateLimitPerUser;
      }

      // Overwrites incele
      const everyoneOverwrite = ch.permissionOverwrites?.cache?.get(guild.id);
      if (everyoneOverwrite) {
        if (everyoneOverwrite.deny.has(PermissionsBitField.Flags.ViewChannel)) {
          chData.isPrivate = true;
        }
        if (
          !isVoice &&
          (everyoneOverwrite.deny.has(PermissionsBitField.Flags.SendMessages) ||
            everyoneOverwrite.deny.has(PermissionsBitField.Flags.AddReactions))
        ) {
          chData.readOnly = true;
        }
        if (isVoice && everyoneOverwrite.deny.has(PermissionsBitField.Flags.Stream)) {
          chData.allowStream = false;
        }
      }

      const allowedRoles = [];
      const deniedRoles = [];
      const roleOverrides = {};

      if (ch.permissionOverwrites?.cache) {
        for (const [targetId, overwrite] of ch.permissionOverwrites.cache) {
          const isEveryone = targetId === guild.id;
          const roleName = isEveryone ? '@everyone' : roleIdToName.get(targetId);
          if (!roleName) continue;

          if (!isEveryone) {
            if (overwrite.allow.has(PermissionsBitField.Flags.ViewChannel)) {
              allowedRoles.push(roleName);
            } else if (overwrite.deny.has(PermissionsBitField.Flags.ViewChannel)) {
              deniedRoles.push(roleName);
            }
          }

          const allowKeys = [];
          const denyKeys = [];
          for (const permKey of CHANNEL_GRANULAR_PERM_KEYS) {
            const bit = PERMISSION_MAP[permKey];
            if (!bit) continue;
            if (overwrite.allow.has(bit)) allowKeys.push(permKey);
            else if (overwrite.deny.has(bit)) denyKeys.push(permKey);
          }

          if (allowKeys.length > 0 || denyKeys.length > 0) {
            roleOverrides[roleName] = { allow: allowKeys, deny: denyKeys };
          }
        }
      }

      if (allowedRoles.length > 0) chData.allowedRoles = allowedRoles;
      if (deniedRoles.length > 0) chData.deniedRoles = deniedRoles;
      if (Object.keys(roleOverrides).length > 0) chData.roleOverrides = roleOverrides;

      return chData;
    };

    // Her kategori altındaki kanalları eşle
    for (const cat of categoryChannels) {
      const children = nonCategoryChannels
        .filter((c) => c.parentId === cat.id)
        .sort((a, b) => a.position - b.position)
        .map(parseChannelObj);

      categoriesList.push({
        id: cat.id,
        name: cat.name,
        channels: children,
      });
    }

    // Kategorisiz kanallar varsa onları da bir kategori altında topla
    const orphanChannels = nonCategoryChannels
      .filter((c) => !c.parentId)
      .sort((a, b) => a.position - b.position)
      .map(parseChannelObj);

    if (orphanChannels.length > 0) {
      categoriesList.unshift({
        name: '📌・GENEL KANALLAR',
        channels: orphanChannels,
      });
    }

    const structure = {
      serverName: guild.name,
      description: guild.description || '',
      roles,
      categories: categoriesList,
    };

    logger.info(
      'SERVER_BUILDER',
      `${guild.name} sunucusunun mevcut yapısı başarıyla dışa aktarıldı (${roles.length} rol, ${categoriesList.length} kategori).`
    );

    return {
      success: true,
      structure,
    };
  } catch (err) {
    logger.error('SERVER_BUILDER', `Mevcut sunucu yapısı alınamadı: ${err.message}`);
    return { success: false, error: 'Mevcut sunucu yapısı alınırken bir hata oluştu: ' + err.message };
  }
}

module.exports = {
  generateServerTemplate,
  applyServerStructure,
  fetchCurrentServerStructure,
};
