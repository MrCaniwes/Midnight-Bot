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
const CHANNEL_GRANULAR_PERM_SET = new Set(CHANNEL_GRANULAR_PERM_KEYS);

const BUILDER_LIMITS = {
  MAX_ROLES: 50,
  MAX_CATEGORIES: 30,
  MAX_CHANNELS_PER_CATEGORY: 50,
  MAX_TOTAL_CHANNELS: 150,
  MAX_OVERRIDES_PER_CHANNEL: 50,
  MAX_NAME_LENGTH: 100,
  MAX_TOPIC_LENGTH: 1024,
  MAX_DESCRIPTION_LENGTH: 500,
};

function sanitizeStringArray(arr, maxLen = BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL, maxItemLen = BUILDER_LIMITS.MAX_NAME_LENGTH, label = 'Liste') {
  if (arr === undefined) return { valid: true, items: [] };
  if (!Array.isArray(arr)) {
    return { valid: false, error: `${label} alanı bir dizi olmalıdır.` };
  }
  if (arr.length > maxLen) {
    return { valid: false, error: `${label} en fazla ${maxLen} öğe içerebilir.` };
  }
  const items = [];
  for (const val of arr) {
    if (typeof val !== 'string') {
      return { valid: false, error: `${label} içindeki tüm öğeler metin olmalıdır.` };
    }
    const trimmed = val.trim();
    if (!trimmed) continue;
    if (trimmed.length > maxItemLen) {
      return { valid: false, error: `${label} içindeki bir öğe ${maxItemLen} karakteri aşamaz.` };
    }
    items.push(trimmed);
  }
  return { valid: true, items };
}

function validateGranularPermArray(arr, label) {
  if (arr === undefined) return { valid: true, items: [] };
  if (!Array.isArray(arr)) {
    return { valid: false, error: `${label} bir dizi olmalıdır.` };
  }
  const clean = [];
  for (const key of arr) {
    if (typeof key !== 'string' || !CHANNEL_GRANULAR_PERM_SET.has(key)) {
      return { valid: false, error: `${label} içinde geçersiz veya izin verilmeyen kanal izni: ${String(key)}` };
    }
    clean.push(key);
  }
  return { valid: true, items: clean };
}

/**
 * AI'dan veya kullanıcı şablonundan gelen sunucu yapısını katı kurallarla doğrular ve temizler.
 */
function validateAndSanitizeServerStructure(raw, { allowAdministrator = false, stripDisallowedAdmin = false } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Sunucu şablonu geçerli bir JSON nesnesi olmalıdır.' };
  }

  let serverName = 'Yeni Discord Sunucusu';
  if (raw.serverName !== undefined) {
    if (typeof raw.serverName !== 'string') {
      return { valid: false, error: 'serverName metin olmalıdır.' };
    }
    const trimmedName = raw.serverName.trim();
    if (trimmedName.length > BUILDER_LIMITS.MAX_NAME_LENGTH) {
      return { valid: false, error: `serverName en fazla ${BUILDER_LIMITS.MAX_NAME_LENGTH} karakter olabilir.` };
    }
    if (trimmedName) serverName = trimmedName;
  }

  let description = '';
  if (raw.description !== undefined) {
    if (typeof raw.description !== 'string') {
      return { valid: false, error: 'description metin olmalıdır.' };
    }
    description = raw.description.trim().slice(0, BUILDER_LIMITS.MAX_DESCRIPTION_LENGTH);
  }

  // Roller doğrulama
  const rawRoles = raw.roles === undefined ? [] : raw.roles;
  if (!Array.isArray(rawRoles)) {
    return { valid: false, error: 'roles alanı bir dizi olmalıdır.' };
  }
  if (rawRoles.length > BUILDER_LIMITS.MAX_ROLES) {
    return { valid: false, error: `En fazla ${BUILDER_LIMITS.MAX_ROLES} rol tanımlanabilir.` };
  }

  const sanitizedRoles = [];
  for (let i = 0; i < rawRoles.length; i++) {
    const r = rawRoles[i];
    if (!r || typeof r !== 'object' || Array.isArray(r)) {
      return { valid: false, error: `roles[${i}] geçerli bir nesne olmalıdır.` };
    }
    if (typeof r.name !== 'string' || !r.name.trim()) {
      return { valid: false, error: `roles[${i}].name boş olmayan bir metin olmalıdır.` };
    }
    const roleName = r.name.trim();
    if (roleName.length > BUILDER_LIMITS.MAX_NAME_LENGTH) {
      return { valid: false, error: `Rol adı ${BUILDER_LIMITS.MAX_NAME_LENGTH} karakteri aşamaz (${roleName}).` };
    }

    let color = '#99AAB5';
    if (typeof r.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(r.color.trim())) {
      color = r.color.trim();
    }

    const perms = [];
    if (r.permissions !== undefined) {
      if (!Array.isArray(r.permissions)) {
        return { valid: false, error: `${roleName} rolünün permissions alanı dizi olmalıdır.` };
      }
      for (const permKey of r.permissions) {
        if (typeof permKey !== 'string' || !Object.prototype.hasOwnProperty.call(PERMISSION_MAP, permKey)) {
          return { valid: false, error: `${roleName} rolünde geçersiz veya bilinmeyen izin anahtarı: ${String(permKey)}` };
        }
        if (permKey === 'Administrator' && !allowAdministrator) {
          if (stripDisallowedAdmin) {
            continue;
          }
          return {
            valid: false,
            error: `Güvenlik gereği "${roleName}" rolündeki "Administrator" izni varsayılan olarak engellenmiştir. Bu izni uygulamak için açık onay (allowAdministrator: true) gereklidir.`,
          };
        }
        perms.push(permKey);
      }
    }

    const cleanRole = {
      name: roleName,
      color,
      hoist: Boolean(r.hoist),
      mentionable: Boolean(r.mentionable),
      permissions: perms,
    };
    if (typeof r.id === 'string' && r.id.trim()) {
      cleanRole.id = r.id.trim();
    }
    sanitizedRoles.push(cleanRole);
  }

  // Kategoriler & Kanallar doğrulama
  const rawCategories = raw.categories === undefined ? [] : raw.categories;
  if (!Array.isArray(rawCategories)) {
    return { valid: false, error: 'categories alanı bir dizi olmalıdır.' };
  }
  if (rawCategories.length > BUILDER_LIMITS.MAX_CATEGORIES) {
    return { valid: false, error: `En fazla ${BUILDER_LIMITS.MAX_CATEGORIES} kategori tanımlanabilir.` };
  }

  let totalChannels = 0;
  const sanitizedCategories = [];

  for (let cIdx = 0; cIdx < rawCategories.length; cIdx++) {
    const cat = rawCategories[cIdx];
    if (!cat || typeof cat !== 'object' || Array.isArray(cat)) {
      return { valid: false, error: `categories[${cIdx}] geçerli bir nesne olmalıdır.` };
    }
    if (typeof cat.name !== 'string' || !cat.name.trim()) {
      return { valid: false, error: `categories[${cIdx}].name boş olmayan bir metin olmalıdır.` };
    }
    const catName = cat.name.trim();
    if (catName.length > BUILDER_LIMITS.MAX_NAME_LENGTH) {
      return { valid: false, error: `Kategori adı ${BUILDER_LIMITS.MAX_NAME_LENGTH} karakteri aşamaz (${catName}).` };
    }

    const catAllowed = sanitizeStringArray(cat.allowedRoles, BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL, BUILDER_LIMITS.MAX_NAME_LENGTH, `${catName}.allowedRoles`);
    if (!catAllowed.valid) return catAllowed;
    const catDenied = sanitizeStringArray(cat.deniedRoles, BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL, BUILDER_LIMITS.MAX_NAME_LENGTH, `${catName}.deniedRoles`);
    if (!catDenied.valid) return catDenied;

    const rawChannels = cat.channels === undefined ? [] : cat.channels;
    if (!Array.isArray(rawChannels)) {
      return { valid: false, error: `${catName}.channels alanı bir dizi olmalıdır.` };
    }
    if (rawChannels.length > BUILDER_LIMITS.MAX_CHANNELS_PER_CATEGORY) {
      return { valid: false, error: `${catName} kategorisinde en fazla ${BUILDER_LIMITS.MAX_CHANNELS_PER_CATEGORY} kanal bulunabilir.` };
    }
    totalChannels += rawChannels.length;
    if (totalChannels > BUILDER_LIMITS.MAX_TOTAL_CHANNELS) {
      return { valid: false, error: `Toplam kanal sayısı en fazla ${BUILDER_LIMITS.MAX_TOTAL_CHANNELS} olabilir.` };
    }

    const sanitizedChannels = [];
    for (let chIdx = 0; chIdx < rawChannels.length; chIdx++) {
      const ch = rawChannels[chIdx];
      if (!ch || typeof ch !== 'object' || Array.isArray(ch)) {
        return { valid: false, error: `${catName}.channels[${chIdx}] geçerli bir nesne olmalıdır.` };
      }
      if (typeof ch.name !== 'string' || !ch.name.trim()) {
        return { valid: false, error: `${catName}.channels[${chIdx}].name boş olmayan bir metin olmalıdır.` };
      }
      const chName = ch.name.trim();
      if (chName.length > BUILDER_LIMITS.MAX_NAME_LENGTH) {
        return { valid: false, error: `Kanal adı ${BUILDER_LIMITS.MAX_NAME_LENGTH} karakteri aşamaz (${chName}).` };
      }

      let normalizedType = 'GUILD_TEXT';
      if (ch.type !== undefined) {
        if (ch.type === 'GUILD_TEXT' || ch.type === 'text' || ch.type === 0) {
          normalizedType = 'GUILD_TEXT';
        } else if (ch.type === 'GUILD_VOICE' || ch.type === 'voice' || ch.type === 2) {
          normalizedType = 'GUILD_VOICE';
        } else {
          return { valid: false, error: `${chName} kanalında geçersiz kanal tipi: ${String(ch.type)}` };
        }
      }

      let topic = '';
      if (ch.topic !== undefined) {
        if (typeof ch.topic !== 'string') {
          return { valid: false, error: `${chName}.topic metin olmalıdır.` };
        }
        topic = ch.topic.trim().slice(0, BUILDER_LIMITS.MAX_TOPIC_LENGTH);
      }

      let userLimit;
      if (ch.userLimit !== undefined) {
        const parsedLimit = Number(ch.userLimit);
        if (!Number.isFinite(parsedLimit)) {
          return { valid: false, error: `${chName}.userLimit sayı olmalıdır.` };
        }
        userLimit = Math.max(0, Math.min(99, Math.trunc(parsedLimit)));
      }

      let slowmode;
      if (ch.slowmode !== undefined) {
        const parsedSlow = Number(ch.slowmode);
        if (!Number.isFinite(parsedSlow)) {
          return { valid: false, error: `${chName}.slowmode sayı olmalıdır.` };
        }
        slowmode = Math.max(0, Math.min(21600, Math.trunc(parsedSlow)));
      }

      const chAllowed = sanitizeStringArray(ch.allowedRoles, BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL, BUILDER_LIMITS.MAX_NAME_LENGTH, `${chName}.allowedRoles`);
      if (!chAllowed.valid) return chAllowed;
      const chDenied = sanitizeStringArray(ch.deniedRoles, BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL, BUILDER_LIMITS.MAX_NAME_LENGTH, `${chName}.deniedRoles`);
      if (!chDenied.valid) return chDenied;

      const sanitizedRoleOverrides = {};
      if (ch.roleOverrides !== undefined) {
        if (!ch.roleOverrides || typeof ch.roleOverrides !== 'object' || Array.isArray(ch.roleOverrides)) {
          return { valid: false, error: `${chName}.roleOverrides geçerli bir nesne olmalıdır.` };
        }
        const entries = Object.entries(ch.roleOverrides);
        if (entries.length > BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL) {
          return { valid: false, error: `${chName} kanalında en fazla ${BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL} rol izni geçersiz kılma kuralı olabilir.` };
        }
        for (const [roleKey, permObj] of entries) {
          const cleanRoleKey = String(roleKey || '').trim();
          if (!cleanRoleKey || cleanRoleKey.length > BUILDER_LIMITS.MAX_NAME_LENGTH) {
            return { valid: false, error: `${chName}.roleOverrides içinde geçersiz rol anahtarı.` };
          }
          if (!permObj || typeof permObj !== 'object' || Array.isArray(permObj)) {
            return { valid: false, error: `${chName}.roleOverrides[${cleanRoleKey}] nesne olmalıdır.` };
          }
          const allowCheck = validateGranularPermArray(permObj.allow, `${chName}.roleOverrides[${cleanRoleKey}].allow`);
          if (!allowCheck.valid) return allowCheck;
          const denyCheck = validateGranularPermArray(permObj.deny, `${chName}.roleOverrides[${cleanRoleKey}].deny`);
          if (!denyCheck.valid) return denyCheck;

          sanitizedRoleOverrides[cleanRoleKey] = {
            allow: allowCheck.items,
            deny: denyCheck.items,
          };
        }
      }

      if (ch.permissionOverrides !== undefined) {
        if (!Array.isArray(ch.permissionOverrides)) {
          return { valid: false, error: `${chName}.permissionOverrides bir dizi olmalıdır.` };
        }
        if (ch.permissionOverrides.length > BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL) {
          return { valid: false, error: `${chName} kanalında en fazla ${BUILDER_LIMITS.MAX_OVERRIDES_PER_CHANNEL} permissionOverrides olabilir.` };
        }
        for (const ov of ch.permissionOverrides) {
          if (!ov || typeof ov !== 'object' || typeof ov.role !== 'string' || !ov.role.trim()) {
            return { valid: false, error: `${chName}.permissionOverrides öğelerinde geçerli role alanı gereklidir.` };
          }
          const allowCheck = validateGranularPermArray(ov.allow, `${chName}.permissionOverrides[${ov.role}].allow`);
          if (!allowCheck.valid) return allowCheck;
          const denyCheck = validateGranularPermArray(ov.deny, `${chName}.permissionOverrides[${ov.role}].deny`);
          if (!denyCheck.valid) return denyCheck;

          sanitizedRoleOverrides[ov.role.trim()] = {
            allow: allowCheck.items,
            deny: denyCheck.items,
          };
        }
      }

      const cleanChannel = {
        name: chName,
        type: normalizedType,
        topic,
      };
      if (typeof ch.id === 'string' && ch.id.trim()) cleanChannel.id = ch.id.trim();
      if (userLimit !== undefined) cleanChannel.userLimit = userLimit;
      if (slowmode !== undefined) cleanChannel.slowmode = slowmode;
      if (ch.isPrivate !== undefined) cleanChannel.isPrivate = Boolean(ch.isPrivate);
      if (ch.readOnly !== undefined) cleanChannel.readOnly = Boolean(ch.readOnly);
      if (ch.allowStream !== undefined) cleanChannel.allowStream = Boolean(ch.allowStream);
      if (chAllowed.items.length > 0) cleanChannel.allowedRoles = chAllowed.items;
      if (chDenied.items.length > 0) cleanChannel.deniedRoles = chDenied.items;
      if (Object.keys(sanitizedRoleOverrides).length > 0) cleanChannel.roleOverrides = sanitizedRoleOverrides;

      sanitizedChannels.push(cleanChannel);
    }

    const cleanCat = {
      name: catName,
      channels: sanitizedChannels,
    };
    if (typeof cat.id === 'string' && cat.id.trim()) cleanCat.id = cat.id.trim();
    if (catAllowed.items.length > 0) cleanCat.allowedRoles = catAllowed.items;
    if (catDenied.items.length > 0) cleanCat.deniedRoles = catDenied.items;
    sanitizedCategories.push(cleanCat);
  }

  let sanitizedBotFeatures;
  if (raw.botFeatures !== undefined) {
    if (!raw.botFeatures || typeof raw.botFeatures !== 'object' || Array.isArray(raw.botFeatures)) {
      return { valid: false, error: 'botFeatures alanı bir nesne olmalıdır.' };
    }
    sanitizedBotFeatures = {};
    for (const [rawKey, val] of Object.entries(raw.botFeatures)) {
      const key = String(rawKey || '').trim().toLowerCase();
      if (!BOT_FEATURE_KEYS.has(key)) continue;
      if (typeof val === 'boolean') {
        sanitizedBotFeatures[key] = { enabled: val };
      } else if (val && typeof val === 'object' && !Array.isArray(val)) {
        const entry = { enabled: Boolean(val.enabled) };
        if (typeof val.channel === 'string' && val.channel.trim()) {
          entry.channel = val.channel.trim().slice(0, BUILDER_LIMITS.MAX_NAME_LENGTH);
        }
        if (typeof val.role === 'string' && val.role.trim()) {
          entry.role = val.role.trim().slice(0, BUILDER_LIMITS.MAX_NAME_LENGTH);
        }
        sanitizedBotFeatures[key] = entry;
      }
    }
  }

  const outStructure = {
    serverName,
    description,
    roles: sanitizedRoles,
    categories: sanitizedCategories,
  };
  if (sanitizedBotFeatures && Object.keys(sanitizedBotFeatures).length > 0) {
    outStructure.botFeatures = sanitizedBotFeatures;
  } else if (sanitizedBotFeatures && raw.botFeatures !== undefined) {
    outStructure.botFeatures = sanitizedBotFeatures;
  }

  return {
    valid: true,
    structure: outStructure,
  };
}

const logger = require('./logger');

let db = null;
try {
  db = require('./db');
} catch {}

const BOT_FEATURE_LABELS = {
  autorole: 'Otorol (Otomatik Rol)',
  welcome: 'Hoş Geldin Mesajı',
  leave: 'Ayrılış Mesajı',
  register: 'Kayıt Sistemi',
  clantag: 'Klan Tag Sistemi',
  invites: 'Davet Takip',
  birthday: 'Doğum Günü Takvimi',
  captcha: 'Captcha Doğrulama',
  guard: 'Anti-Raid & Koruma',
  warnings: 'Uyarı & Sicil',
  modlog: 'Güvenlik & Mod-Log',
  ticket: 'Destek (Ticket) Sistemi',
  tempvoice: 'Özel Ses Odaları (JTC)',
  economy: 'Ekonomi & Mağaza',
  levels: 'Seviye & XP',
  ai: 'Yapay Zeka Asistanı',
  wordgame: 'Kelime Oyunu',
  bombgame: 'BOM Sayma Oyunu',
};
const BOT_FEATURE_KEYS = new Set(Object.keys(BOT_FEATURE_LABELS));

function normalizeLookupName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}@]+/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const AI_BASE_URL = process.env.AI_BASE_URL || 'https://9router.mrcaniwes.store/v1';
const AI_API_KEY = process.env.AI_API_KEY || '';

/**
 * AI yanıtından JSON bloğunu ayıklar; ilk parse başarısız olursa string içi ham satır sonları,
 * string dışı tek satır yorumlar, görünmez karakterler ve trailing comma sorunlarını temizleyip yeniden dener.
 */
function extractAndParseAiJson(rawContent) {
  let jsonStr = String(rawContent || '').trim();
  if (!jsonStr) {
    return { ok: false, error: 'Boş AI yanıtı.', jsonStr: '' };
  }

  const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1].trim();
  } else {
    const startIdx = jsonStr.indexOf('{');
    const endIdx = jsonStr.lastIndexOf('}');
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      jsonStr = jsonStr.substring(startIdx, endIdx + 1);
    }
  }

  try {
    return { ok: true, data: JSON.parse(jsonStr) };
  } catch (firstErr) {
    // Deterministik JSON temizliği: BOM/sıfır genişlikli karakterler, string dışı // yorumlar,
    // string içi ham \r/\n/\t karakterleri ve trailing comma'lar.
    const sanitized = jsonStr.replace(/[\uFEFF\u200B-\u200D]/g, '');
    let out = '';
    let inString = false;
    let escaped = false;

    for (let i = 0; i < sanitized.length; i++) {
      const ch = sanitized[i];
      const next = sanitized[i + 1];

      if (inString) {
        if (escaped) {
          out += ch;
          escaped = false;
        } else if (ch === '\\') {
          out += ch;
          escaped = true;
        } else if (ch === '"') {
          out += ch;
          inString = false;
        } else if (ch === '\n') {
          out += '\\n';
        } else if (ch === '\r') {
          out += '\\r';
        } else if (ch === '\t') {
          out += '\\t';
        } else {
          out += ch;
        }
      } else {
        if (ch === '/' && next === '/') {
          while (i < sanitized.length && sanitized[i] !== '\n') {
            i++;
          }
          out += '\n';
        } else {
          if (ch === '"') inString = true;
          out += ch;
        }
      }
    }

    out = out.replace(/,\s*([}\]])/g, '$1');

    try {
      return { ok: true, data: JSON.parse(out) };
    } catch {
      return { ok: false, error: firstErr.message, jsonStr };
    }
  }
}

async function callServerBuilderAi({ systemInstruction, userMessage, temperature = 0.3, maxTokens = 8192 }) {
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
      temperature,
      max_tokens: maxTokens,
      stream: false,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    return { ok: false, error: `AI Servis Hatası: ${response.status} - ${errText}` };
  }

  const rawText = await response.text();
  let rawContent = '';
  let finishReason = null;

  try {
    const data = JSON.parse(rawText);
    rawContent = data?.choices?.[0]?.message?.content || '';
    finishReason = data?.choices?.[0]?.finish_reason || null;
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
          if (chunk.choices?.[0]?.finish_reason) {
            finishReason = chunk.choices[0].finish_reason;
          }
        } catch {}
      }
    }
    rawContent = combined;
  }

  return { ok: true, rawContent, finishReason };
}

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
1. SADECE VE SADECE GEÇERLİ VE COMPACT (TEK SATIR VEYA MİNİMAL) JSON FORMATINDA CEVAP VER. Markdown açıklama, yorum satırı (//), trailing comma (son virgül), backtick veya fazladan hiçbir metin yazma.
2. JSON şeman şu yapıda olmalıdır:
{
  "serverName": "Örn: VALORANT TURKEY • TOPLULUK",
  "description": "Sunucunun kısa tanıtımı",
  "roles": [
    { "name": "👑 Kurucu", "color": "#F1C40F", "hoist": true, "permissions": ["ManageGuild", "ManageRoles", "ManageChannels"] },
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
  ],
  "botFeatures": {
    "modlog": { "enabled": true, "channel": "mod-log" },
    "autorole": { "enabled": true, "role": "🎮 Oyuncu / Üye" },
    "economy": { "enabled": false }
  }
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
- Kullanıcı "tüm kanallarda bağlantı eklemeyi kapat", "sohbet kanalında X rolünün resim/dosya atmasını engelle" gibi isteklerde bulunduğunda ilgili kanalların "roleOverrides" alanını bu anahtarlarla eksiksiz doldur.
- "botFeatures" alanı ile Midnight Bot'un modüllerini açıp kapatabilirsin. Geçerli anahtarlar:
  autorole, welcome, leave, register, clantag, invites, birthday, captcha, guard, warnings, modlog, ticket, tempvoice, economy, levels, ai, wordgame, bombgame.
  Kullanıcı "ekonomiyi kapat, koruma ve mod-log'u aç, kelime oyunu ve bom ekle, captcha aç" gibi isteklerde bulunduğunda ilgili anahtarları "botFeatures" içine { "enabled": true/false } olarak yaz; isteğe bağlı "channel" veya "role" alanına şablondaki kanal/rol adını yaz (kurulumda otomatik bağlanır). Revizyon yaparken mevcut "botFeatures" ayarlarını koru, sadece istenenleri güncelle.`;

  let userMessage = '';
  if (currentStructure && revisionPrompt) {
    userMessage = `MEVCUT SUNUCU ŞABLONU:\n${JSON.stringify(currentStructure)}\n\nYAPILACAK REVİZYON İSTEĞİ:\n${revisionPrompt}\n\nLütfen mevcut şablonu koruyarak istenen revizyonları eksiksiz yap ve GÜNCELLENMİŞ, strictly valid, girintisiz COMPACT JSON'ı döndür (yorum veya son virgül ekleme).`;
  } else {
    userMessage = `Kullanıcı İsteği / Sunucu Konsepti: ${prompt || theme}\nTema: ${theme || 'Genel Topluluk'}\n\nBu konsept için zengin, profesyonel ve eksiksiz bir Discord sunucu şablonu üret. Yalnızca strictly valid, girintisiz COMPACT JSON döndür.`;
  }

  try {
    const firstCall = await callServerBuilderAi({
      systemInstruction,
      userMessage,
      temperature: 0.3,
      maxTokens: 8192,
    });

    if (!firstCall.ok) {
      return { success: false, error: firstCall.error };
    }

    if (!firstCall.rawContent || !firstCall.rawContent.trim()) {
      return { success: false, error: 'Yapay zeka motorundan boş yanıt alındı. Lütfen tekrar deneyin.' };
    }

    let parsed = extractAndParseAiJson(firstCall.rawContent);

    // İlk parse başarısız olursa (ör. kesilme veya sözdizimi hatası), tek seferlik onarım/yeniden üretim dene
    if (!parsed.ok) {
      logger.warn('SERVER_BUILDER', `AI JSON ilk ayrıştırma başarısız (${parsed.error}), finishReason=${firstCall.finishReason}. Tekrar deneniyor...`);

      const retryMessage =
        firstCall.finishReason === 'length'
          ? `${userMessage}\n\nÖNEMLİ: Önceki yanıt token sınırında kesildi. Çıktıyı tamamen boşluksuz, girintisiz tek satır (minified) JSON olarak ver ve gereksiz uzun açıklamaları kısalt.`
          : `Aşağıdaki JSON çıktısında sözdizimi hatası oluştu (${parsed.error}). Lütfen bu JSON'ı düzelterek yalnızca eksiksiz, geçerli ve tek satır (compact) JSON olarak döndür:\n\n${(parsed.jsonStr || firstCall.rawContent).slice(0, 12000)}`;

      const retryCall = await callServerBuilderAi({
        systemInstruction,
        userMessage: retryMessage,
        temperature: firstCall.finishReason === 'length' ? 0.2 : 0.1,
        maxTokens: 8192,
      });

      if (retryCall.ok && retryCall.rawContent && retryCall.rawContent.trim()) {
        parsed = extractAndParseAiJson(retryCall.rawContent);
      }
    }

    if (!parsed.ok) {
      logger.error('SERVER_BUILDER', `AI JSON ayrıştırma kurtarılamadı: ${parsed.error}`);
      return {
        success: false,
        error: 'Yapay zeka geçerli bir JSON şablonu üretemedi. Lütfen isteğinizi biraz daha sadeleştirip tekrar deneyin.',
      };
    }

    const validation = validateAndSanitizeServerStructure(parsed.data, {
      allowAdministrator: false,
      stripDisallowedAdmin: true,
    });
    if (!validation.valid) {
      return { success: false, error: `Şablon şema doğrulamasından geçemedi: ${validation.error}` };
    }

    return { success: true, structure: validation.structure };
  } catch (err) {
    logger.error('SERVER_BUILDER', `AI Şablon Üretim Hatası: ${err.message}`);
    return { success: false, error: 'Yapay zeka şablon oluştururken bir hata oluştu.' };
  }
}

/**
 * Sunucunun mevcut bot modül durumlarını çeker.
 */
async function fetchCurrentBotFeatures(guildId, channelIdToName, roleIdToName) {
  if (!db || !guildId) return {};
  const safeGet = async (fnName) => {
    try {
      if (typeof db[fnName] !== 'function') return null;
      return await db[fnName](guildId);
    } catch {
      return null;
    }
  };

  const [
    autorole,
    welcome,
    register,
    clantag,
    invites,
    birthday,
    captcha,
    guard,
    warnings,
    modlog,
    ticket,
    tempvoice,
    economy,
    levels,
    ai,
    minigames,
  ] = await Promise.all([
    safeGet('getAutoRoleSettings'),
    safeGet('getWelcomeSettings'),
    safeGet('getRegisterSettings'),
    safeGet('getClanTagSettings'),
    safeGet('getInviteSettings'),
    safeGet('getBirthdaySettings'),
    safeGet('getCaptchaSettings'),
    safeGet('getGuardSettings'),
    safeGet('getWarningSettings'),
    safeGet('getModLogSettings'),
    safeGet('getTicketSettings'),
    safeGet('getTempVoiceSettings'),
    safeGet('getEconomySettings'),
    safeGet('getLevelSettings'),
    safeGet('getAiSettings'),
    safeGet('getMiniGameSettings'),
  ]);

  const toFeature = (enabled, chId, rId) => {
    const out = { enabled: Boolean(enabled) };
    if (chId && channelIdToName.has(chId)) out.channel = channelIdToName.get(chId);
    if (rId && roleIdToName.has(rId)) out.role = roleIdToName.get(rId);
    return out;
  };

  return {
    autorole: toFeature(autorole?.enabled, autorole?.channelId, autorole?.roleId),
    welcome: toFeature(welcome?.welcomeEnabled, welcome?.welcomeChannelId, null),
    leave: toFeature(welcome?.leaveEnabled, welcome?.leaveChannelId, null),
    register: toFeature(register?.enabled, register?.registerChannelId, register?.registeredRoleId),
    clantag: toFeature(clantag?.enabled, clantag?.logChannelId, clantag?.roleId),
    invites: toFeature(invites?.enabled, invites?.channelId, null),
    birthday: toFeature(birthday?.enabled, birthday?.channelId, birthday?.roleId),
    captcha: toFeature(captcha?.enabled, captcha?.verifyChannelId, captcha?.verifiedRoleId),
    guard: toFeature(guard?.enabled, guard?.logChannelId, guard?.jailRoleId),
    warnings: toFeature(warnings?.enabled, warnings?.logChannelId, warnings?.jailRoleId),
    modlog: toFeature(modlog?.enabled, modlog?.channelId, null),
    ticket: toFeature(ticket?.enabled, ticket?.panelChannelId, ticket?.defaultStaffRoleId),
    tempvoice: toFeature(tempvoice?.enabled, tempvoice?.creatorChannelId, null),
    economy: toFeature(economy ? economy.enabled !== false : true, null, null),
    levels: toFeature(levels ? levels.enabled !== false : true, levels?.logChannelId, null),
    ai: toFeature(ai?.enabled, ai?.channelId, null),
    wordgame: toFeature(minigames?.wordEnabled, minigames?.wordChannelId, null),
    bombgame: toFeature(minigames?.bomEnabled, minigames?.bomChannelId, null),
  };
}

/**
 * Şablondaki botFeatures ayarlarını veritabanındaki modül ayarlarına güvenle uygular.
 */
async function applyBotFeatures({ guildId, botFeatures, resolveChannelId, resolveRoleId }) {
  if (!db || !guildId || !botFeatures || typeof botFeatures !== 'object') {
    return { featuresUpdated: 0, featuresChanged: [] };
  }

  let featuresUpdated = 0;
  const featuresChanged = [];

  const recordChange = (key, enabled) => {
    featuresUpdated++;
    featuresChanged.push({ key, label: BOT_FEATURE_LABELS[key] || key, enabled: Boolean(enabled) });
  };

  const applySingle = async ({ key, getFn, saveFn, channelField, roleField }) => {
    const cfg = botFeatures[key];
    if (!cfg || typeof db[getFn] !== 'function' || typeof db[saveFn] !== 'function') return;
    try {
      const current = (await db[getFn](guildId)) || {};
      const next = { ...current, enabled: Boolean(cfg.enabled) };
      if (channelField && cfg.channel) {
        const chId = resolveChannelId(cfg.channel);
        if (chId) next[channelField] = chId;
      }
      if (roleField && cfg.role) {
        const rId = resolveRoleId(cfg.role);
        if (rId) next[roleField] = rId;
      }
      await db[saveFn](guildId, next);
      recordChange(key, cfg.enabled);
    } catch (err) {
      logger.warn('SERVER_BUILDER', `Bot özelliği güncellenemedi (${key}): ${err.message}`);
    }
  };

  await applySingle({ key: 'autorole', getFn: 'getAutoRoleSettings', saveFn: 'saveAutoRoleSettings', channelField: 'channelId', roleField: 'roleId' });
  await applySingle({ key: 'register', getFn: 'getRegisterSettings', saveFn: 'saveRegisterSettings', channelField: 'registerChannelId', roleField: 'registeredRoleId' });
  await applySingle({ key: 'clantag', getFn: 'getClanTagSettings', saveFn: 'saveClanTagSettings', channelField: 'logChannelId', roleField: 'roleId' });
  await applySingle({ key: 'invites', getFn: 'getInviteSettings', saveFn: 'saveInviteSettings', channelField: 'channelId' });
  await applySingle({ key: 'birthday', getFn: 'getBirthdaySettings', saveFn: 'saveBirthdaySettings', channelField: 'channelId', roleField: 'roleId' });
  await applySingle({ key: 'captcha', getFn: 'getCaptchaSettings', saveFn: 'saveCaptchaSettings', channelField: 'verifyChannelId', roleField: 'verifiedRoleId' });
  await applySingle({ key: 'guard', getFn: 'getGuardSettings', saveFn: 'saveGuardSettings', channelField: 'logChannelId', roleField: 'jailRoleId' });
  await applySingle({ key: 'warnings', getFn: 'getWarningSettings', saveFn: 'saveWarningSettings', channelField: 'logChannelId', roleField: 'jailRoleId' });
  await applySingle({ key: 'modlog', getFn: 'getModLogSettings', saveFn: 'saveModLogSettings', channelField: 'channelId' });
  await applySingle({ key: 'ticket', getFn: 'getTicketSettings', saveFn: 'saveTicketSettings', channelField: 'panelChannelId', roleField: 'defaultStaffRoleId' });
  await applySingle({ key: 'tempvoice', getFn: 'getTempVoiceSettings', saveFn: 'saveTempVoiceSettings', channelField: 'creatorChannelId' });
  await applySingle({ key: 'economy', getFn: 'getEconomySettings', saveFn: 'saveEconomySettings' });
  await applySingle({ key: 'levels', getFn: 'getLevelSettings', saveFn: 'saveLevelSettings', channelField: 'logChannelId' });
  await applySingle({ key: 'ai', getFn: 'getAiSettings', saveFn: 'saveAiSettings', channelField: 'channelId' });

  // Welcome & Leave aynı WelcomeSettings tablosunda tutulur — tek seferde birleştir
  if ((botFeatures.welcome || botFeatures.leave) && typeof db.getWelcomeSettings === 'function' && typeof db.saveWelcomeSettings === 'function') {
    try {
      const current = (await db.getWelcomeSettings(guildId)) || {};
      const next = { ...current };
      if (botFeatures.welcome) {
        next.welcomeEnabled = Boolean(botFeatures.welcome.enabled);
        if (botFeatures.welcome.channel) {
          const chId = resolveChannelId(botFeatures.welcome.channel);
          if (chId) next.welcomeChannelId = chId;
        }
        recordChange('welcome', next.welcomeEnabled);
      }
      if (botFeatures.leave) {
        next.leaveEnabled = Boolean(botFeatures.leave.enabled);
        if (botFeatures.leave.channel) {
          const chId = resolveChannelId(botFeatures.leave.channel);
          if (chId) next.leaveChannelId = chId;
        }
        recordChange('leave', next.leaveEnabled);
      }
      await db.saveWelcomeSettings(guildId, next);
    } catch (err) {
      logger.warn('SERVER_BUILDER', `Giriş/Çıkış modülü güncellenemedi: ${err.message}`);
    }
  }

  // Kelime Oyunu & BOM aynı MiniGameSettings tablosunda tutulur — tek seferde birleştir
  if ((botFeatures.wordgame || botFeatures.bombgame) && typeof db.getMiniGameSettings === 'function' && typeof db.saveMiniGameSettings === 'function') {
    try {
      const current = (await db.getMiniGameSettings(guildId)) || {};
      const next = { ...current };
      if (botFeatures.wordgame) {
        next.wordEnabled = Boolean(botFeatures.wordgame.enabled);
        if (botFeatures.wordgame.channel) {
          const chId = resolveChannelId(botFeatures.wordgame.channel);
          if (chId) next.wordChannelId = chId;
        }
        recordChange('wordgame', next.wordEnabled);
      }
      if (botFeatures.bombgame) {
        next.bomEnabled = Boolean(botFeatures.bombgame.enabled);
        if (botFeatures.bombgame.channel) {
          const chId = resolveChannelId(botFeatures.bombgame.channel);
          if (chId) next.bomChannelId = chId;
        }
        recordChange('bombgame', next.bomEnabled);
      }
      await db.saveMiniGameSettings(guildId, next);
    } catch (err) {
      logger.warn('SERVER_BUILDER', `Oyun modülleri güncellenemedi: ${err.message}`);
    }
  }

  return { featuresUpdated, featuresChanged };
}

/**
 * Hazırlanan veya düzenlenen sunucu şemasını Discord sunucusuna canlı uygular.
 */
async function applyServerStructure({ client, guildId, structure, mode = 'APPEND', allowAdministrator = false, deleteMissingChannels = false }) {
  if (!client || !guildId || !structure) {
    return { success: false, error: 'Eksik parametreler.' };
  }

  const validation = validateAndSanitizeServerStructure(structure, {
    allowAdministrator: Boolean(allowAdministrator),
    stripDisallowedAdmin: false,
  });
  if (!validation.valid) {
    return { success: false, error: `Geçersiz sunucu şeması: ${validation.error}` };
  }
  structure = validation.structure;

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
              // Administrator yetkisi sadece açık onay ve botta Administrator varsa atanabilir
              if (
                permKey === 'Administrator' &&
                (!allowAdministrator || !me.permissions.has(PermissionsBitField.Flags.Administrator))
              ) {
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
    const keptChannelIds = new Set();
    const createdChannelsMap = new Map();
    const registerChannelLookup = (name, id) => {
      if (!name || !id) return;
      const trimmed = String(name).trim();
      const lower = trimmed.toLowerCase();
      const normalized = normalizeLookupName(trimmed);
      if (trimmed) createdChannelsMap.set(trimmed, id);
      if (lower) createdChannelsMap.set(lower, id);
      if (normalized) createdChannelsMap.set(normalized, id);
    };
    let channelsDeleted = 0;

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

      if (targetCategory?.id) {
        keptChannelIds.add(targetCategory.id);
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
            keptChannelIds.add(existingCh.id);
            registerChannelLookup(existingCh.name, existingCh.id);
            registerChannelLookup(ch.name, existingCh.id);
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

            const createdCh = await guild.channels.create(channelOptions);
            if (createdCh?.id) {
              keptChannelIds.add(createdCh.id);
              registerChannelLookup(createdCh.name, createdCh.id);
              registerChannelLookup(ch.name, createdCh.id);
            }
            channelsCreated++;
          }
        } catch (chErr) {
          logger.warn('SERVER_BUILDER', `Kanal işlemi hatası (${ch.name}): ${chErr.message}`);
        }
      }
    }

    // 4. İsteğe bağlı: Şablondan çıkarılan / şablonda olmayan kanalları ve kategorileri sil
    if (mode !== 'CLEAN_INSTALL' && deleteMissingChannels === true) {
      const latestChannels = await guild.channels.fetch().catch(() => guild.channels.cache);
      const allList = Array.from(latestChannels.values()).filter(
        (c) => c && !c.isThread?.() && !keptChannelIds.has(c.id) && c.deletable !== false
      );
      const nonCategories = allList.filter(
        (c) => c.type !== ChannelType.GuildCategory && c.type !== 4
      );
      const categoriesToDelete = allList.filter(
        (c) => c.type === ChannelType.GuildCategory || c.type === 4
      );

      for (const ch of [...nonCategories, ...categoriesToDelete]) {
        try {
          await ch.delete('AI Sunucu Mimarı: Şablondan çıkarılan kanal temizlendi');
          channelsDeleted++;
        } catch (delErr) {
          logger.warn('SERVER_BUILDER', `Fazla kanal silinemedi (${ch.name}): ${delErr.message}`);
        }
      }
    }

    // 5. İsteğe bağlı: Şablondaki bot özelliklerini (modüllerini) aç/kapat ve kanal/rol eşleştir
    let featuresUpdated = 0;
    let featuresChanged = [];
    if (db && structure.botFeatures && Object.keys(structure.botFeatures).length > 0) {
      const latestChannelsForBot = await guild.channels.fetch().catch(() => guild.channels.cache);
      const latestRolesForBot = await guild.roles.fetch().catch(() => guild.roles.cache);

      const resolveChannelId = (targetName) => {
        const clean = String(targetName || '').trim();
        if (!clean) return null;
        const lower = clean.toLowerCase();
        const norm = normalizeLookupName(clean);
        if (createdChannelsMap.has(clean)) return createdChannelsMap.get(clean);
        if (createdChannelsMap.has(lower)) return createdChannelsMap.get(lower);
        if (norm && createdChannelsMap.has(norm)) return createdChannelsMap.get(norm);
        const match = latestChannelsForBot.find((c) => {
          if (!c || c.type === ChannelType.GuildCategory || c.type === 4) return false;
          const cLower = String(c.name || '').trim().toLowerCase();
          return c.id === clean || cLower === lower || (norm && normalizeLookupName(c.name) === norm);
        });
        return match?.id || null;
      };

      const resolveRoleId = (targetName) => {
        const clean = String(targetName || '').trim();
        if (!clean) return null;
        const lower = clean.toLowerCase();
        const norm = normalizeLookupName(clean);
        if (createdRolesMap.has(clean)) return createdRolesMap.get(clean);
        if (createdRolesMap.has(lower)) return createdRolesMap.get(lower);
        for (const [k, v] of createdRolesMap.entries()) {
          if (norm && normalizeLookupName(k) === norm) return v;
        }
        const match = latestRolesForBot.find((r) => {
          if (!r || r.id === guild.id) return false;
          const rLower = String(r.name || '').trim().toLowerCase();
          return r.id === clean || rLower === lower || (norm && normalizeLookupName(r.name) === norm);
        });
        return match?.id || null;
      };

      const botRes = await applyBotFeatures({
        guildId,
        botFeatures: structure.botFeatures,
        resolveChannelId,
        resolveRoleId,
      });
      featuresUpdated = botRes.featuresUpdated;
      featuresChanged = botRes.featuresChanged;
    }

    logger.success(
      'SERVER_BUILDER',
      `${guild.name} sunucusunda kurulum tamamlandı: ${rolesCreated} yeni rol, ${rolesUpdated} güncellenen rol, ${categoriesCreated} yeni kategori, ${channelsCreated} yeni kanal, ${channelsUpdated} güncellenen kanal, ${channelsDeleted} silinen kanal, ${featuresUpdated} bot özelliği güncellendi.`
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
      channelsDeleted,
      featuresUpdated,
      featuresChanged,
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

    // Rol ID -> Rol Adı haritası ve Kanal ID -> Kanal Adı haritası
    const roleIdToName = new Map();
    for (const r of freshRoles.values()) {
      roleIdToName.set(r.id, r.name);
    }
    const channelIdToName = new Map();
    for (const c of freshChannels.values()) {
      if (c?.id && c?.name) channelIdToName.set(c.id, c.name);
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

    const botFeatures = await fetchCurrentBotFeatures(guildId, channelIdToName, roleIdToName);

    const structure = {
      serverName: guild.name,
      description: guild.description || '',
      roles,
      categories: categoriesList,
      ...(Object.keys(botFeatures).length > 0 ? { botFeatures } : {}),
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

/**
 * Paylaşım veya taşınabilir şablonlar için canlı sunucu ID'lerini temizler.
 */
function stripDiscordIdsFromStructure(structure) {
  const roles = (Array.isArray(structure?.roles) ? structure.roles : []).map((r) => {
    const cleanRole = {
      name: r.name,
      color: r.color || '#99AAB5',
      hoist: Boolean(r.hoist),
      mentionable: Boolean(r.mentionable),
      permissions: Array.isArray(r.permissions) ? [...r.permissions] : [],
    };
    return cleanRole;
  });

  let channelCount = 0;
  const categories = (Array.isArray(structure?.categories) ? structure.categories : []).map((cat) => {
    const channels = (Array.isArray(cat?.channels) ? cat.channels : []).map((ch) => {
      channelCount++;
      const cleanCh = {
        name: ch.name,
        type: ch.type || 'GUILD_TEXT',
        topic: ch.topic || '',
      };
      if (ch.userLimit !== undefined) cleanCh.userLimit = ch.userLimit;
      if (ch.slowmode !== undefined) cleanCh.slowmode = ch.slowmode;
      if (ch.isPrivate !== undefined) cleanCh.isPrivate = Boolean(ch.isPrivate);
      if (ch.readOnly !== undefined) cleanCh.readOnly = Boolean(ch.readOnly);
      if (ch.allowStream !== undefined) cleanCh.allowStream = Boolean(ch.allowStream);
      if (Array.isArray(ch.allowedRoles) && ch.allowedRoles.length > 0) cleanCh.allowedRoles = [...ch.allowedRoles];
      if (Array.isArray(ch.deniedRoles) && ch.deniedRoles.length > 0) cleanCh.deniedRoles = [...ch.deniedRoles];
      if (ch.roleOverrides && typeof ch.roleOverrides === 'object') {
        cleanCh.roleOverrides = JSON.parse(JSON.stringify(ch.roleOverrides));
      }
      return cleanCh;
    });

    const cleanCat = {
      name: cat.name,
      channels,
    };
    if (Array.isArray(cat.allowedRoles) && cat.allowedRoles.length > 0) cleanCat.allowedRoles = [...cat.allowedRoles];
    if (Array.isArray(cat.deniedRoles) && cat.deniedRoles.length > 0) cleanCat.deniedRoles = [...cat.deniedRoles];
    return cleanCat;
  });

  let cleanBotFeatures;
  if (structure?.botFeatures && typeof structure.botFeatures === 'object' && !Array.isArray(structure.botFeatures)) {
    cleanBotFeatures = {};
    for (const [k, v] of Object.entries(structure.botFeatures)) {
      const key = String(k || '').trim().toLowerCase();
      if (!BOT_FEATURE_KEYS.has(key)) continue;
      if (typeof v === 'boolean') {
        cleanBotFeatures[key] = { enabled: v };
      } else if (v && typeof v === 'object') {
        const entry = { enabled: Boolean(v.enabled) };
        if (typeof v.channel === 'string' && v.channel.trim()) entry.channel = v.channel.trim();
        if (typeof v.role === 'string' && v.role.trim()) entry.role = v.role.trim();
        cleanBotFeatures[key] = entry;
      }
    }
  }

  return {
    structure: {
      serverName: structure?.serverName || 'Sunucu Şablonu',
      description: structure?.description || '',
      roles,
      categories,
      ...(cleanBotFeatures && Object.keys(cleanBotFeatures).length > 0 ? { botFeatures: cleanBotFeatures } : {}),
    },
    roleCount: roles.length,
    categoryCount: categories.length,
    channelCount,
  };
}

module.exports = {
  generateServerTemplate,
  applyServerStructure,
  fetchCurrentServerStructure,
  validateAndSanitizeServerStructure,
  stripDiscordIdsFromStructure,
  extractAndParseAiJson,
};
