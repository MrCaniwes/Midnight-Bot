const http = require('node:http');
const crypto = require('node:crypto');
const logger = require('./logger');
const { URL } = require('node:url');
const {
  destroyQueue,
  enqueue,
  getFullQueueState,
  getAllActiveGuilds,
  pause,
  resume,
  removeTrack,
  searchMultipleTracks,
  setLoop,
  setVolume,
  shuffleQueue,
  clearQueue,
  skip,
  seek,
} = require('./music');
const {
  getAutoRoleSettings,
  saveAutoRoleSettings,
  getWelcomeSettings,
  saveWelcomeSettings,
  getAutoResponders,
  saveAutoResponders,
  getCustomSlashCommands,
  saveCustomSlashCommands,
  getCustomVar,
  setCustomVar,
  listCustomVars,
  deleteCustomVar,
  getCustomMessages,
  saveCustomMessage,
  deleteCustomMessage,
  getModLogSettings,
  saveModLogSettings,
  getRegisterSettings,
  saveRegisterSettings,
  getClanTagSettings,
  saveClanTagSettings,
  getButtonRolePanels,
  getButtonRolePanel,
  saveButtonRolePanel,
  deleteButtonRolePanel,
  getTicketSettings,
  saveTicketSettings,
  getGuardSettings,
  saveGuardSettings,
  getEconomySettings,
  saveEconomySettings,
  getEconomyLeaderboard,
  addWallet,
  updateUserEconomy,
  getScheduledMessages,
  saveScheduledMessage,
  deleteScheduledMessage,
  getLevelSettings,
  saveLevelSettings,
  getLevelLeaderboard,
  setUserLevelOrXp,
  getUserLevel,
  getAiSettings,
  saveAiSettings,
  listUserAiMemories,
  saveUserAiMemory,
  deleteUserAiMemory,
  getTempVoiceSettings,
  saveTempVoiceSettings,
  getInviteSettings,
  saveInviteSettings,
  getInviteLeaderboard,
  getUserInviteStats,
  getMediaChannels,
  saveMediaChannel,
  deleteMediaChannel,
  getGiveaways,
  deleteGiveaway,
  getStreamNotifications,
  saveStreamNotification,
  deleteStreamNotification,
  revokeSessionToken,
  isSessionTokenRevoked,
  getBirthdaySettings,
  saveBirthdaySettings,
  listGuildBirthdays,
  setUserBirthday,
  deleteUserBirthday,
  getWarningSettings,
  saveWarningSettings,
  listGuildWarnings,
  deleteUserWarning,
  clearUserWarnings,
  createServerBackup,
  listServerBackups,
  deleteServerBackup,
  createServerTemplate,
  listServerTemplates,
  getServerTemplateById,
  getServerTemplateByShareCode,
  incrementServerTemplateUses,
  toggleServerTemplateLike,
  deleteServerTemplate,
  getMiniGameSettings,
  saveMiniGameSettings,
  resetWordGame,
  resetBomGame,
  getGuildAnalytics,
  getReactionRolePanels,
  saveReactionRolePanel,
  deleteReactionRolePanel,
  getCaptchaSettings,
  saveCaptchaSettings,
} = require('./db');
const { sendOrUpdateReactionRoleMessage } = require('./reactionroles');
const { sendCaptchaPanel, completeMemberVerification } = require('./captcha');
const {
  isValidTurkishWordFormat,
  trLower,
  pickRandomTurkishLetter,
  sendWordGameAnnouncement,
  sendBomGameAnnouncement,
} = require('./minigames');
const {
  isValidCalendarDate,
  sendTestBirthdayAnnouncement,
} = require('./birthdays');
const { issueWarning } = require('./warnings');
const {
  parseDurationMs,
  createAndPostGiveaway,
  endGiveaway,
  rerollGiveaway,
} = require('./giveaways');
const { syncGuildCustomCommands, isSafeRoleForAction } = require('./customCommands');
const { sendStreamNotification } = require('./streamAlerts');
const { AVAILABLE_MODELS, testAiPrompt, AI_ASSISTANT_GLOBALLY_DISABLED, AI_DISABLED_MESSAGE } = require('./ai');
const { triggerScheduledMessage } = require('./scheduler');
const { sendOrUpdateButtonRoleMessage } = require('./buttonroles');
const { sendOrUpdateTicketPanel } = require('./tickets');
const {
  generateServerTemplate,
  applyServerStructure,
  fetchCurrentServerStructure,
  validateAndSanitizeServerStructure,
  stripDiscordIdsFromStructure,
} = require('./serverBuilder');
const {
  listGuildAssets,
  createGuildEmoji,
  renameGuildEmoji,
  deleteGuildEmoji,
  createGuildSticker,
  deleteGuildSticker,
} = require('./guildAssets');
const Discord = require('discord.js');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  PermissionFlagsBits,
} = Discord;

const BOT_API_SECRET = process.env.BOT_API_SECRET || '';
const ALLOWED_ORIGIN = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

function isWeakApiSecret(secret) {
  return !secret || typeof secret !== 'string' || secret.length < 16 || /^change_me/i.test(secret);
}

function safeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function isGuildMember(guild, userId) {
  if (!guild || !userId) return false;
  if (guild.ownerId === userId) return true;
  if (guild.members?.cache?.has(userId) || guild.voiceStates?.cache?.has(userId)) {
    return true;
  }
  const fetched = await guild.members?.fetch?.(userId).catch(() => null);
  return Boolean(fetched);
}

async function hasGuildManageAccess(guild, userId) {
  if (!guild || !userId) return false;
  if (guild.ownerId === userId) return true;
  const member =
    guild.members.cache.get(userId) ||
    (await guild.members.fetch(userId).catch(() => null));
  if (!member) return false;
  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageGuild)
  );
}

async function resolveGuildChannel(guild, channelId) {
  if (!guild || !channelId) return null;
  const channel =
    guild.channels.cache.get(channelId) ||
    (await guild.channels.fetch(channelId).catch(() => null));
  if (!channel || channel.guildId !== guild.id) return null;
  return channel;
}

async function verifyGuildActor(client, req, res, guildId) {
  const rawActor = req.headers['x-actor-id'];
  const actorId = Array.isArray(rawActor) ? rawActor[0] : rawActor;
  if (!actorId || typeof actorId !== 'string') {
    sendJson(res, 403, { error: 'İşlem aktörü (x-actor-id) doğrulanamadı.' });
    return null;
  }
  const guild =
    client.guilds.cache.get(guildId) ||
    (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) {
    sendJson(res, 404, { error: 'Sunucu bulunamadı.' });
    return null;
  }
  const allowed = await hasGuildManageAccess(guild, actorId);
  if (!allowed) {
    sendJson(res, 403, { error: 'Bu sunucu üzerinde yönetim yetkiniz bulunmuyor.' });
    return null;
  }
  return { actorId, guild };
}

function sendSafeError(res, logTag, err, userMessage = 'Sunucu hatası oluştu.', status = 500) {
  const requestId = crypto.randomBytes(4).toString('hex').toUpperCase();
  console.error(`[${requestId}] ${logTag}:`, err);
  return sendJson(res, status, { error: userMessage, requestId });
}

function buildCustomMessagePayload(data) {
  const messageType = data.messageType || 'CONTAINER';

  if (messageType === 'NORMAL') {
    return {
      content: data.normalContent || ' ',
      embeds: [],
      components: [],
    };
  }

  if (messageType === 'EMBED') {
    const embed = new EmbedBuilder();
    if (data.embedTitle) embed.setTitle(data.embedTitle);
    if (data.embedDescription) embed.setDescription(data.embedDescription);
    if (data.embedColor) embed.setColor(data.embedColor);
    if (data.embedAuthor) embed.setAuthor({ name: data.embedAuthor });
    if (data.embedFooter) embed.setFooter({ text: data.embedFooter });
    if (data.embedThumbnail && data.embedThumbnail.startsWith('http')) {
      try { embed.setThumbnail(data.embedThumbnail); } catch {}
    }
    if (data.embedImage && data.embedImage.startsWith('http')) {
      try { embed.setImage(data.embedImage); } catch {}
    }

    const payload = {
      content: null,
      embeds: [embed],
      components: [],
    };

    if (data.hasButton && (data.buttonText || data.buttonEmoji)) {
      const btn = new ButtonBuilder().setLabel(data.buttonText || 'Git');
      if (data.buttonType === 'LINK' && data.buttonUrl) {
        btn.setStyle(ButtonStyle.Link).setURL(data.buttonUrl);
      } else {
        const styleMap = {
          PRIMARY: ButtonStyle.Primary,
          SECONDARY: ButtonStyle.Secondary,
          SUCCESS: ButtonStyle.Success,
          DANGER: ButtonStyle.Danger,
        };
        btn.setStyle(styleMap[data.buttonStyle] || ButtonStyle.Primary).setCustomId(`cmsg_btn_${Date.now()}`);
      }
      if (data.buttonEmoji) {
        try { btn.setEmoji(data.buttonEmoji); } catch {}
      }
      payload.components = [new ActionRowBuilder().addComponents(btn)];
    }

    return payload;
  }

  // CONTAINER (Components V2)
  if (ContainerBuilder && TextDisplayBuilder) {
    const container = new ContainerBuilder();
    const hexColor = (data.containerColor || '#5865F2').replace('#', '');
    try {
      container.setAccentColor(parseInt(hexColor, 16));
    } catch {}

    if (data.containerTitle) {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(data.containerTitle)
      );
    }

    if (data.containerText) {
      const parts = data.containerText.split(/\n?---\n?/g);
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i].trim();
        if (part) {
          container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(part)
          );
        }
        if (i < parts.length - 1 && SeparatorBuilder) {
          container.addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
          );
        }
      }
    }

    if (data.containerSubText) {
      if (SeparatorBuilder) {
        container.addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        );
      }
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(data.containerSubText)
      );
    }

    if (data.hasButton && (data.buttonText || data.buttonEmoji)) {
      const btn = new ButtonBuilder().setLabel(data.buttonText || 'Git');
      if (data.buttonType === 'LINK' && data.buttonUrl) {
        btn.setStyle(ButtonStyle.Link).setURL(data.buttonUrl);
      } else {
        const styleMap = {
          PRIMARY: ButtonStyle.Primary,
          SECONDARY: ButtonStyle.Secondary,
          SUCCESS: ButtonStyle.Success,
          DANGER: ButtonStyle.Danger,
        };
        btn.setStyle(styleMap[data.buttonStyle] || ButtonStyle.Primary).setCustomId(`cmsg_btn_${Date.now()}`);
      }
      if (data.buttonEmoji) {
        try { btn.setEmoji(data.buttonEmoji); } catch {}
      }
      container.addActionRowComponents(
        new ActionRowBuilder().addComponents(btn)
      );
    }

    // STRICT DISCORD RULE: DO NOT INCLUDE payload.content WHEN USING MessageFlags.IS_COMPONENTS_V2
    return {
      components: [container],
      flags: MessageFlags.IS_COMPONENTS_V2 || MessageFlags.IsComponentsV2,
    };
  }

  // Fallback
  const fallbackEmbed = new EmbedBuilder()
    .setTitle(data.containerTitle || '📢 Mesaj')
    .setDescription(data.containerText || '')
    .setColor(data.containerColor || '#5865F2');
  if (data.containerSubText) fallbackEmbed.setFooter({ text: data.containerSubText });
  return { embeds: [fallbackEmbed] };
}

function sendJson(res, statusCode, data) {
  const payload = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, x-actor-id, x-actor-name',
  });
  res.end(payload);
}

function getBodyLimitForPath(rawUrl) {
  const pathOnly = String(rawUrl || '').split('?')[0];
  if (pathOnly === '/api/guild-assets') {
    return 2 * 1024 * 1024;
  }
  if (pathOnly === '/api/ai/test' || pathOnly === '/api/ai/memories') {
    return 20 * 1024;
  }
  if (
    pathOnly === '/api/server-builder/generate' ||
    pathOnly === '/api/server-builder/apply' ||
    pathOnly === '/api/server-builder/backups' ||
    pathOnly === '/api/server-builder/marketplace'
  ) {
    return 500 * 1024;
  }
  return 100 * 1024;
}

function parseBody(req, maxBytes = getBodyLimitForPath(req?.url)) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let overflowed = false;
    req.on('data', (chunk) => {
      size += Buffer.byteLength(chunk);
      if (size > maxBytes) {
        if (!overflowed) {
          overflowed = true;
          const err = new Error('Payload too large');
          err.statusCode = 413;
          reject(err);
        }
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (overflowed) return;
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', (err) => {
      if (!overflowed) reject(err);
    });
  });
}

function parseDurationToMs(durationStr) {
  if (!durationStr || typeof durationStr !== 'string') return 0;
  const parts = durationStr.split(':').map((p) => parseInt(p, 10));
  if (parts.some((p) => isNaN(p))) return 0;
  if (parts.length === 3) {
    return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  }
  if (parts.length === 2) {
    return (parts[0] * 60 + parts[1]) * 1000;
  }
  if (parts.length === 1) {
    return parts[0] * 1000;
  }
  return 0;
}

function getGuildState(client, guildId) {
  const guild = client.guilds.cache.get(guildId);
  const queueState = getFullQueueState(guildId);

  if (!guild) return null;

  let voiceChannelName = null;
  if (queueState?.channelId) {
    const vc = guild.channels.cache.get(queueState.channelId);
    voiceChannelName = vc?.name || null;
  }

  const playbackDuration = queueState?.playbackDuration || 0;
  const formattedTracks = (queueState?.tracks || []).map((t, index) => ({
    index: index + 1,
    title: t.title,
    uploader: t.uploader || 'YouTube',
    channel: t.uploader || 'YouTube',
    url: t.url,
    duration: t.duration || '0:00',
    durationMs: parseDurationToMs(t.duration),
    thumbnail: t.thumbnail,
    requestedBy: t.requestedBy
      ? {
          id: t.requestedBy.id,
          username: t.requestedBy.username,
          avatar: t.requestedBy.displayAvatarURL
            ? t.requestedBy.displayAvatarURL()
            : null,
        }
      : null,
  }));

  return {
    guild: {
      id: guild.id,
      name: guild.name,
      icon: guild.iconURL ? guild.iconURL() : null,
    },
    voiceChannel: {
      id: queueState?.channelId || null,
      name: voiceChannelName,
    },
    isPlaying: !!queueState?.current && !queueState?.isPaused,
    isPaused: !!queueState?.isPaused,
    volume: queueState?.volume ?? 100,
    loopMode: queueState?.loopMode || 'off',
    playbackDuration,
    current: queueState?.current
      ? {
          title: queueState.current.title,
          uploader: queueState.current.uploader || 'YouTube',
          channel: queueState.current.uploader || 'YouTube',
          url: queueState.current.url,
          duration: queueState.current.duration || '0:00',
          durationMs: parseDurationToMs(queueState.current.duration),
          thumbnail: queueState.current.thumbnail,
          requestedBy: queueState.current.requestedBy
            ? {
                id: queueState.current.requestedBy.id,
                username: queueState.current.requestedBy.username,
                avatar: queueState.current.requestedBy.displayAvatarURL
                  ? queueState.current.requestedBy.displayAvatarURL()
                  : null,
              }
            : null,
          playbackDuration,
        }
      : null,
    tracks: formattedTracks,
    queue: formattedTracks,
  };
}

function startApiServer(client, port = 4000) {
  if (isWeakApiSecret(BOT_API_SECRET)) {
    const msg = 'BOT_API_SECRET eksik veya güvensiz (en az 16 karakter rastgele bir değer olmalı ve change_me ile başlamamalı).';
    if (process.env.NODE_ENV === 'production') {
      logger.error('API', `KRİTİK GÜVENLİK HATASI: ${msg}`);
      throw new Error(msg);
    }
    logger.warn('API', `UYARI: ${msg} Geçerli bir BOT_API_SECRET ayarlanana kadar API istekleri reddedilecek.`);
  }

  const server = http.createServer(async (req, res) => {
    // CORS preflight
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
      });
      res.end();
      return;
    }

    if (isWeakApiSecret(BOT_API_SECRET)) {
      return sendJson(res, 503, { error: 'Dahili API anahtarı yapılandırılmamış.' });
    }
    const incomingKey = Array.isArray(req.headers['x-api-key'])
      ? req.headers['x-api-key'][0]
      : req.headers['x-api-key'] || '';
    if (!safeEqualStrings(incomingKey, BOT_API_SECRET)) {
      return sendJson(res, 401, { error: 'Yetkisiz dahili API isteği.' });
    }

    const host = req.headers.host || 'localhost';
    const parsedUrl = new URL(req.url, `http://${host}`);
    const pathname = parsedUrl.pathname;

    try {
      // 1. Health check & Bot Bilgisi
      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, {
          status: 'ok',
          bot: client.user ? { tag: client.user.tag, id: client.user.id } : null,
          uptime: process.uptime(),
        });
      }

      // 1.1. Genel Bot İstatistikleri (Ana Sayfa)
      if (req.method === 'GET' && pathname === '/api/public/stats') {
        let commandCount = client?.commands?.size || 0;
        if (!commandCount) {
          try {
            const fs = require('node:fs');
            const path = require('node:path');
            const cmdDir = path.join(__dirname, 'commands');
            commandCount = fs.readdirSync(cmdDir).filter((f) => f.endsWith('.js')).length;
          } catch {
            commandCount = 44;
          }
        }
        return sendJson(res, 200, {
          moduleCount: 23,
          commandCount,
          guildCount: client?.guilds?.cache?.size || 0,
        });
      }

      // 1.5. Dahili Yetki Doğrulama Uçları (Next.js Middleware & Sunucu Listesi)
      if (req.method === 'GET' && pathname === '/api/auth/check-guild') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const userId = parsedUrl.searchParams.get('userId');
        if (!guildId || !userId) {
          return sendJson(res, 400, { allowed: false });
        }
        const guild = client.guilds.cache.get(guildId);
        const allowed = await hasGuildManageAccess(guild, userId);
        return sendJson(res, 200, { allowed });
      }

      if (req.method === 'GET' && pathname === '/api/auth/user-guilds') {
        const userId = parsedUrl.searchParams.get('userId');
        if (!userId) {
          return sendJson(res, 400, { error: 'userId gerekli.', guilds: [] });
        }
        const activeGuildIds = getAllActiveGuilds();
        const guilds = [];
        for (const g of client.guilds.cache.values()) {
          const allowed = await hasGuildManageAccess(g, userId);
          if (allowed) {
            const queue = getFullQueueState(g.id);
            guilds.push({
              id: g.id,
              name: g.name,
              icon: g.iconURL ? g.iconURL({ size: 128 }) : null,
              memberCount: g.memberCount,
              hasActiveQueue: activeGuildIds.includes(g.id),
              currentTrack: queue?.current ? queue.current.title : null,
              isPlaying: !!(queue?.current && !queue?.isPaused),
            });
          }
        }
        return sendJson(res, 200, { guilds });
      }

      if (req.method === 'POST' && pathname === '/api/auth/revoke') {
        const body = await parseBody(req);
        const { jti, exp } = body || {};
        if (!jti || typeof jti !== 'string') {
          return sendJson(res, 400, { error: 'jti gerekli.' });
        }
        const expiresAt = typeof exp === 'number' && exp > Date.now()
          ? exp
          : Date.now() + 1000 * 60 * 60 * 24 * 7;
        await revokeSessionToken(jti, expiresAt);
        return sendJson(res, 200, { success: true });
      }

      if (req.method === 'GET' && pathname === '/api/auth/check-revoked') {
        const jti = parsedUrl.searchParams.get('jti');
        const revoked = await isSessionTokenRevoked(jti);
        return sendJson(res, 200, { revoked: Boolean(revoked) });
      }

      // 2. Aktif Sunucular ve Oynatıcı Durumu
      if (req.method === 'GET' && pathname === '/api/player/status') {
        const reqGuildId = parsedUrl.searchParams.get('guildId');
        const userId = parsedUrl.searchParams.get('userId');
        if (!userId) {
          return sendJson(res, 401, { error: 'Oturum doğrulaması gerekli.' });
        }

        const activeGuildIds = getAllActiveGuilds();
        const accessibleGuilds = [];
        for (const guild of client.guilds.cache.values()) {
          if (await isGuildMember(guild, userId)) {
            accessibleGuilds.push(guild);
          }
        }

        // Kullanıcının bulunduğu ses kanalını yalnızca erişebildiği sunucularda tespit et
        let detectedVoice = null;
        for (const guild of accessibleGuilds) {
          const voiceState = guild.voiceStates?.cache?.get(userId);
          if (voiceState && voiceState.channelId) {
            const channel = guild.channels?.cache?.get(voiceState.channelId);
            detectedVoice = {
              guildId: guild.id,
              guildName: guild.name,
              channelId: voiceState.channelId,
              channelName: channel ? channel.name : 'Ses Kanalı',
            };
            break;
          }
        }

        if (reqGuildId && !accessibleGuilds.some((g) => g.id === reqGuildId)) {
          return sendJson(res, 403, { error: 'Bu sunucunun oynatıcısına erişim yetkiniz yok.' });
        }

        const accessibleActiveGuild = accessibleGuilds.find((g) => activeGuildIds.includes(g.id));
        const targetGuildId =
          reqGuildId ||
          (detectedVoice ? detectedVoice.guildId : null) ||
          accessibleActiveGuild?.id ||
          accessibleGuilds[0]?.id ||
          null;

        if (!targetGuildId) {
          return sendJson(res, 200, {
            activeGuilds: [],
            currentGuild: null,
            state: null,
            userVoice: detectedVoice,
          });
        }

        const state = getGuildState(client, targetGuildId);
        const availableGuilds = accessibleGuilds.map((g) => {
          const queue = getFullQueueState(g.id);
          return {
            id: g.id,
            name: g.name,
            icon: g.iconURL ? g.iconURL({ size: 128 }) : null,
            memberCount: g.memberCount,
            hasActiveQueue: activeGuildIds.includes(g.id),
            currentTrack: queue?.current ? queue.current.title : null,
            isPlaying: !!(queue?.current && !queue?.isPaused),
          };
        });

        return sendJson(res, 200, {
          activeGuilds: availableGuilds,
          selectedGuildId: targetGuildId,
          userVoice: detectedVoice,
          state,
        });
      }

      // 3. Sunucu Detayları (Kanallar, Roller, Üye Sayısı - Admin Panel İçin)
      if (req.method === 'GET' && pathname === '/api/guild/details') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const guild = client.guilds.cache.get(guildId);
        if (!guild) {
          return sendJson(res, 404, { error: 'Sunucu bulunamadı.' });
        }

        const textChannels = guild.channels.cache
          .filter((c) => c.isTextBased && c.isTextBased())
          .map((c) => ({ id: c.id, name: c.name }))
          .sort((a, b) => a.name.localeCompare(b.name));

        const voiceChannels = guild.channels.cache
          .filter((c) => c.isVoiceBased && c.isVoiceBased())
          .map((c) => ({ id: c.id, name: c.name }))
          .sort((a, b) => a.name.localeCompare(b.name));

        const categories = guild.channels.cache
          .filter((c) => c.type === 4 || (Discord.ChannelType && c.type === Discord.ChannelType.GuildCategory))
          .map((c) => ({ id: c.id, name: c.name }))
          .sort((a, b) => a.name.localeCompare(b.name));

        const roles = guild.roles.cache
          .filter((r) => !r.managed && r.id !== guild.id)
          .map((r) => ({ id: r.id, name: r.name, color: r.hexColor }))
          .sort((a, b) => b.position - a.position);

        const botMember = guild.members.me;
        const botPermissions = botMember
          ? {
              administrator: botMember.permissions.has(Discord.PermissionFlagsBits.Administrator),
              manageRoles: botMember.permissions.has(Discord.PermissionFlagsBits.ManageRoles),
              manageChannels: botMember.permissions.has(Discord.PermissionFlagsBits.ManageChannels),
              manageMessages: botMember.permissions.has(Discord.PermissionFlagsBits.ManageMessages),
              moderateMembers: botMember.permissions.has(Discord.PermissionFlagsBits.ModerateMembers),
            }
          : null;

        return sendJson(res, 200, {
          guild: {
            id: guild.id,
            name: guild.name,
            icon: guild.iconURL ? guild.iconURL({ dynamic: true, size: 256 }) : null,
            memberCount: guild.memberCount,
            ownerId: guild.ownerId,
            createdAt: guild.createdAt,
            joinedAt: guild.joinedAt,
            premiumTier: guild.premiumTier,
            premiumSubscriptionCount: guild.premiumSubscriptionCount || 0,
            botPing: client.ws.ping,
            botPermissions,
          },
          textChannels,
          voiceChannels,
          categories,
          roles,
          emojisCount: guild.emojis?.cache?.size || 0,
        });
      }

      // 3.5. Otorol Ayarları GET
      if (req.method === 'GET' && pathname === '/api/autorole') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getAutoRoleSettings(guildId);
        return sendJson(res, 200, { settings });
      }

      // 3.6. Otorol Ayarları POST
      if (req.method === 'POST' && pathname === '/api/autorole') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveAutoRoleSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.7. Giriş-Çıkış (Welcome) Ayarları GET
      if (req.method === 'GET' && pathname === '/api/welcome') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getWelcomeSettings(guildId);
        return sendJson(res, 200, { settings });
      }

      // 3.8. Giriş-Çıkış (Welcome) Ayarları POST
      if (req.method === 'POST' && pathname === '/api/welcome') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveWelcomeSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.9. Oto-Cevaplayıcı (Auto-Responder) GET
      if (req.method === 'GET' && pathname === '/api/autoresponder') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const items = await getAutoResponders(guildId);
        return sendJson(res, 200, { items });
      }

      // 3.10. Oto-Cevaplayıcı (Auto-Responder) POST
      if (req.method === 'POST' && pathname === '/api/autoresponder') {
        const body = await parseBody(req);
        const { guildId, items } = body;
        if (!guildId || !Array.isArray(items)) {
          return sendJson(res, 400, { error: 'guildId ve items dizisi gerekli.' });
        }
        const saved = await saveAutoResponders(guildId, items);
        return sendJson(res, 200, { success: true, items: saved });
      }

      // 3.11. Özel Mesajlar (Custom Messages) GET
      if (req.method === 'GET' && pathname === '/api/custom-messages') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const messages = await getCustomMessages(guildId);
        return sendJson(res, 200, { messages });
      }

      // 3.12. Özel Mesaj Gönder (Send Message) POST
      if (req.method === 'POST' && pathname === '/api/custom-messages/send') {
        const body = await parseBody(req);
        const { guildId, channelId } = body;
        if (!guildId || !channelId) {
          return sendJson(res, 400, { error: 'guildId ve channelId alanları zorunludur.' });
        }

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const { guild, actorId } = actorCtx;

        const channel = await resolveGuildChannel(guild, channelId);
        if (!channel || !channel.isTextBased()) {
          return sendJson(res, 404, { error: 'Hedef metin kanalı bu sunucuda bulunamadı veya mesaj gönderilemez.' });
        }

        try {
          const payload = buildCustomMessagePayload(body);
          const sent = await channel.send(payload);
          const saved = await saveCustomMessage({
            ...body,
            messageId: sent.id,
            channelId: channel.id,
            guildId: guild.id,
          });
          logger.api(`AUDIT custom-messages/send: actor=${actorId} guild=${guild.id} channel=${channel.id}`);
          return sendJson(res, 200, { success: true, messageId: sent.id, message: saved });
        } catch (sendErr) {
          return sendSafeError(res, 'Mesaj gönderme hatası', sendErr, 'Discord mesajı gönderilemedi.', 500);
        }
      }

      // 3.13. Özel Mesaj Düzenle (Edit Message) POST
      if (req.method === 'POST' && pathname === '/api/custom-messages/edit') {
        const body = await parseBody(req);
        const { guildId, channelId, messageId } = body;
        if (!guildId || !channelId || !messageId) {
          return sendJson(res, 400, { error: 'guildId, channelId ve messageId zorunludur.' });
        }

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const { guild, actorId } = actorCtx;

        const channel = await resolveGuildChannel(guild, channelId);
        if (!channel || !channel.isTextBased()) {
          return sendJson(res, 404, { error: 'Kanal bu sunucuda bulunamadı veya botun erişimi yok.' });
        }

        let discordMsg = null;
        try {
          discordMsg = await channel.messages.fetch(messageId);
        } catch {
          return sendJson(res, 404, {
            error: 'Belirtilen mesaj Discord üzerinde bulunamadı (silinmiş olabilir).',
          });
        }

        if (discordMsg.author.id !== client.user.id) {
          return sendJson(res, 403, {
            error: 'Yalnızca bot tarafından gönderilen mesajları düzenleyebilirsiniz.',
          });
        }

        try {
          const payload = buildCustomMessagePayload(body);
          await discordMsg.edit(payload);
          const saved = await saveCustomMessage(body);
          logger.api(`AUDIT custom-messages/edit: actor=${actorId} guild=${guild.id} msg=${discordMsg.id}`);
          return sendJson(res, 200, { success: true, messageId: discordMsg.id, message: saved });
        } catch (editErr) {
          return sendSafeError(res, 'Mesaj düzenleme hatası', editErr, 'Mesaj düzenlenemedi.', 500);
        }
      }

      // 3.14. Özel Mesaj Sil (Delete Message) POST
      if (req.method === 'POST' && pathname === '/api/custom-messages/delete') {
        const body = await parseBody(req);
        const { guildId, channelId, messageId, id } = body;
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId zorunludur.' });
        }

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const { guild, actorId } = actorCtx;

        if (channelId && messageId) {
          try {
            const channel = await resolveGuildChannel(guild, channelId);
            if (channel && channel.isTextBased()) {
              const discordMsg = await channel.messages.fetch(messageId).catch(() => null);
              if (discordMsg && discordMsg.author.id === client.user.id) {
                await discordMsg.delete().catch(() => {});
              }
            }
          } catch (delErr) {
            console.warn('Mesaj silinirken Discord uyarısı:', delErr.message);
          }
        }

        await deleteCustomMessage(guildId, id || messageId);
        logger.api(`AUDIT custom-messages/delete: actor=${actorId} guild=${guild.id}`);
        return sendJson(res, 200, { success: true });
      }

      // 3.15. Mod-Log Ayarları GET
      if (req.method === 'GET' && pathname === '/api/modlog') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getModLogSettings(guildId);
        return sendJson(res, 200, { settings });
      }

      // 3.16. Mod-Log Ayarları POST
      if (req.method === 'POST' && pathname === '/api/modlog') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveModLogSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.17. Kayıt Sistemi Ayarları GET
      if (req.method === 'GET' && pathname === '/api/register') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getRegisterSettings(guildId);
        return sendJson(res, 200, { settings });
      }

      // 3.18. Kayıt Sistemi Ayarları POST
      if (req.method === 'POST' && pathname === '/api/register') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveRegisterSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.19. Klan Tag Sistemi Ayarları GET
      if (req.method === 'GET' && pathname === '/api/clantag') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getClanTagSettings(guildId);
        return sendJson(res, 200, { settings });
      }

      // 3.20. Klan Tag Sistemi Ayarları POST
      if (req.method === 'POST' && pathname === '/api/clantag') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveClanTagSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.21. Buton Rol Panelleri GET
      if (req.method === 'GET' && pathname === '/api/buttonroles') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const panels = await getButtonRolePanels(guildId);
        return sendJson(res, 200, { panels });
      }

      // 3.22. Buton Rol Paneli Kaydet POST
      if (req.method === 'POST' && pathname === '/api/buttonroles') {
        const body = await parseBody(req);
        const { guildId, panel } = body;
        if (!guildId || !panel) {
          return sendJson(res, 400, { error: 'guildId ve panel verisi gerekli.' });
        }
        const saved = await saveButtonRolePanel(guildId, panel);
        return sendJson(res, 200, { success: true, panel: saved });
      }

      // 3.23. Buton Rol Paneli Sil POST
      if (req.method === 'POST' && pathname === '/api/buttonroles/delete') {
        const body = await parseBody(req);
        const { guildId, panelId } = body;
        if (!guildId || !panelId) {
          return sendJson(res, 400, { error: 'guildId ve panelId gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const ok = await deleteButtonRolePanel(guildId, panelId);
        logger.api(`AUDIT buttonroles/delete: actor=${actorCtx.actorId} guild=${guildId} panel=${panelId}`);
        return sendJson(res, 200, { success: ok });
      }

      // 3.24. Buton Rol Paneli Kanala Gönder / Güncelle POST
      if (req.method === 'POST' && pathname === '/api/buttonroles/send') {
        const body = await parseBody(req);
        const { guildId, panelId, channelId } = body;
        if (!guildId || !panelId || !channelId) {
          return sendJson(res, 400, { error: 'guildId, panelId ve channelId gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const channel = await resolveGuildChannel(actorCtx.guild, channelId);
        if (!channel || !channel.isTextBased()) {
          return sendJson(res, 404, { error: 'Hedef kanal bu sunucuda bulunamadı.' });
        }
        const panel = await getButtonRolePanel(panelId);
        if (!panel || (panel.guildId && panel.guildId !== guildId)) {
          return sendJson(res, 404, { error: 'Panel bu sunucuda bulunamadı.' });
        }
        const result = await sendOrUpdateButtonRoleMessage(client, guildId, panel, channelId);
        if (!result.success) {
          return sendJson(res, 400, { error: result.error || 'Mesaj gönderilemedi.' });
        }
        logger.api(`AUDIT buttonroles/send: actor=${actorCtx.actorId} guild=${guildId} channel=${channelId}`);
        return sendJson(res, 200, { success: true, messageId: result.messageId, channelId: result.channelId });
      }

      // 3.25. Ticket Sistemi Ayarları GET
      if (req.method === 'GET' && pathname === '/api/tickets') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getTicketSettings(guildId);
        return sendJson(res, 200, { settings });
      }

      // 3.26. Ticket Sistemi Ayarları POST
      if (req.method === 'POST' && pathname === '/api/tickets') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveTicketSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.27. Ticket Paneli Kanala Gönder / Güncelle POST
      if (req.method === 'POST' && pathname === '/api/tickets/send') {
        const body = await parseBody(req);
        const { guildId, channelId } = body;
        if (!guildId || !channelId) {
          return sendJson(res, 400, { error: 'guildId ve channelId gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const channel = await resolveGuildChannel(actorCtx.guild, channelId);
        if (!channel || !channel.isTextBased()) {
          return sendJson(res, 404, { error: 'Hedef kanal bu sunucuda bulunamadı.' });
        }
        const result = await sendOrUpdateTicketPanel(client, guildId, channelId);
        if (!result.success) {
          return sendJson(res, 400, { error: result.error || 'Mesaj gönderilemedi.' });
        }
        logger.api(`AUDIT tickets/send: actor=${actorCtx.actorId} guild=${guildId} channel=${channelId}`);
        return sendJson(res, 200, { success: true, messageId: result.messageId, channelId: result.channelId });
      }

      // 3.28. Anti-Raid & Guard Ayarları GET
      if (req.method === 'GET' && pathname === '/api/guard') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getGuardSettings(guildId);
        return sendJson(res, 200, { settings });
      }

      // 3.29. Anti-Raid & Guard Ayarları POST
      if (req.method === 'POST' && pathname === '/api/guard') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const saved = await saveGuardSettings(guildId, settings);
        logger.api(`AUDIT guard/save: actor=${actorCtx.actorId} guild=${guildId} enabled=${Boolean(settings.enabled)}`);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.30. Ekonomi & Mağaza Ayarları GET
      if (req.method === 'GET' && pathname === '/api/economy') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getEconomySettings(guildId);
        const leaderboard = await getEconomyLeaderboard(guildId, 25, 0);
        return sendJson(res, 200, { settings, leaderboard });
      }

      // 3.31. Ekonomi & Mağaza Ayarları POST
      if (req.method === 'POST' && pathname === '/api/economy') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const saved = await saveEconomySettings(guildId, settings);
        logger.api(`AUDIT economy/save: actor=${actorCtx.actorId} guild=${guildId}`);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.32. Kullanıcı Bakiyesi Yönetici Düzenleme POST
      if (req.method === 'POST' && pathname === '/api/economy/balance') {
        const body = await parseBody(req);
        const { guildId, userId, amount, action } = body;
        if (!guildId || !userId || amount === undefined) {
          return sendJson(res, 400, { error: 'guildId, userId ve amount gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        if (action === 'SET') {
          const updated = await updateUserEconomy(guildId, userId, { wallet: Math.max(0, Number(amount)) });
          logger.api(`AUDIT economy/balance SET: actor=${actorCtx.actorId} guild=${guildId} target=${userId}`);
          return sendJson(res, 200, { success: true, user: updated });
        } else {
          const newWallet = await addWallet(guildId, userId, Number(amount));
          logger.api(`AUDIT economy/balance ADD: actor=${actorCtx.actorId} guild=${guildId} target=${userId}`);
          return sendJson(res, 200, { success: true, wallet: newWallet });
        }
      }

      // 3.32b. Seviye ve XP Sistemi GET
      if (req.method === 'GET' && pathname === '/api/levels') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getLevelSettings(guildId);
        const leaderboardRaw = await getLevelLeaderboard(guildId, 50);

        // Sunucunun rol ve kanallarını da dönelim ki dashboard dropdown doldurabilsin
        const guild = client.guilds.cache.get(guildId);

        // Cache'te olmayan üyeleri Discord API'den topluca çek
        const uniqueIds = [...new Set(leaderboardRaw.map((e) => e.userId).filter(Boolean))];
        const missingIds = uniqueIds.filter((id) =>
          guild ? !guild.members.cache.get(id) : !client.users.cache.get(id)
        );
        if (missingIds.length > 0) {
          if (guild) {
            await guild.members.fetch({ user: missingIds }).catch(() => null);
          }
          const stillMissing = missingIds.filter(
            (id) => !(guild?.members.cache.get(id) || client.users.cache.get(id))
          );
          if (stillMissing.length > 0) {
            await Promise.all(
              stillMissing.slice(0, 30).map((id) => client.users.fetch(id).catch(() => null))
            );
          }
        }

        const enrichUser = (userId) => {
          if (!guild) {
            const u = client.users.cache.get(userId);
            return {
              username: u?.username || `Üye (${userId.slice(-4)})`,
              displayName: u?.displayName || u?.username || `Üye (${userId.slice(-4)})`,
              avatar: u?.displayAvatarURL?.({ dynamic: true, size: 128 }) || null,
              isBooster: false,
            };
          }
          const m = guild.members.cache.get(userId);
          const u = m?.user || client.users.cache.get(userId);
          const boosterRoleId = guild.roles?.premiumSubscriberRole?.id;
          return {
            username: u?.username || `Üye (${userId.slice(-4)})`,
            displayName: m?.displayName || u?.displayName || u?.username || `Üye (${userId.slice(-4)})`,
            avatar: u?.displayAvatarURL?.({ dynamic: true, size: 128 }) || null,
            isBooster: Boolean(
              m?.premiumSince ||
                m?.premiumSinceTimestamp ||
                (boosterRoleId && m?.roles?.cache?.has(boosterRoleId))
            ),
          };
        };

        const leaderboard = leaderboardRaw.map((entry) => ({
          ...entry,
          ...enrichUser(entry.userId),
        }));

        const roles = guild
          ? guild.roles.cache
              .filter((r) => !r.managed && r.id !== guild.id)
              .map((r) => ({ id: r.id, name: r.name, color: r.hexColor }))
              .sort((a, b) => b.position - a.position)
          : [];

        const channels = guild
          ? guild.channels.cache
              .filter((c) => c.isTextBased && c.isTextBased())
              .map((c) => ({ id: c.id, name: c.name }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];

        return sendJson(res, 200, { settings, leaderboard, roles, channels });
      }

      // 3.32c. Seviye ve XP Sistemi POST (Ayarları Kaydet)
      if (req.method === 'POST' && pathname === '/api/levels') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveLevelSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.32d. Seviye Kullanıcı Yönetimi POST (Admin Düzenleme / Sıfırlama)
      if (req.method === 'POST' && pathname === '/api/levels/user') {
        const body = await parseBody(req);
        const { guildId, userId, level, xp, action, resetStats } = body;
        if (!guildId || !userId || !/^\d{17,20}$/.test(String(userId))) {
          return sendJson(res, 400, { error: 'Geçerli guildId ve userId gerekli.' });
        }

        let updated;
        if (action === 'reset') {
          updated = await setUserLevelOrXp(guildId, String(userId), {
            level: 0,
            xp: 0,
            resetStats: Boolean(resetStats),
          });
        } else {
          const numLevel = Number(level);
          const numXp = Number(xp);
          if (!Number.isFinite(numLevel) || numLevel < 0 || !Number.isFinite(numXp) || numXp < 0) {
            return sendJson(res, 400, { error: 'Geçerli level ve xp değerleri gerekli.' });
          }
          updated = await setUserLevelOrXp(guildId, String(userId), {
            level: numLevel,
            xp: numXp,
            resetStats: false,
          });
        }

        if (!updated) {
          return sendJson(res, 500, { error: 'Üye seviyesi güncellenemedi.' });
        }
        return sendJson(res, 200, { success: true, user: updated });
      }

      // 3.32e. Kapsamlı Liderlik Tablosu GET (Seviye, XP & Ekonomi)
      if (req.method === 'GET' && pathname === '/api/leaderboard') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }

        const guild = client.guilds.cache.get(guildId);
        const levelRaw = await getLevelLeaderboard(guildId, 100);
        const economyRaw = await getEconomyLeaderboard(guildId, 100, 0);
        const ecoSettings = await getEconomySettings(guildId);

        // Cache'te olmayan üyeleri Discord API'den topluca çek (isim ve avatarların eksiksiz görünmesi için)
        const allUserIds = [
          ...new Set([
            ...levelRaw.map((e) => e.userId),
            ...economyRaw.map((e) => e.userId),
          ].filter(Boolean)),
        ];
        const missingLeaderboardIds = allUserIds.filter((id) =>
          guild ? !guild.members.cache.get(id) : !client.users.cache.get(id)
        );
        if (missingLeaderboardIds.length > 0) {
          if (guild) {
            await guild.members.fetch({ user: missingLeaderboardIds }).catch(() => null);
          }
          const stillMissing = missingLeaderboardIds.filter(
            (id) => !(guild?.members.cache.get(id) || client.users.cache.get(id))
          );
          if (stillMissing.length > 0) {
            await Promise.all(
              stillMissing.slice(0, 30).map((id) => client.users.fetch(id).catch(() => null))
            );
          }
        }

        const enrichUser = (userId) => {
          if (!guild) {
            const u = client.users.cache.get(userId);
            return {
              username: u?.username || `Üye (${userId.slice(-4)})`,
              displayName: u?.displayName || u?.username || `Üye (${userId.slice(-4)})`,
              avatar: u?.displayAvatarURL?.({ dynamic: true, size: 128 }) || null,
              isBooster: false,
            };
          }
          const m = guild.members.cache.get(userId);
          const u = m?.user || client.users.cache.get(userId);
          const boosterRoleId = guild.roles?.premiumSubscriberRole?.id;
          return {
            username: u?.username || `Üye (${userId.slice(-4)})`,
            displayName: m?.displayName || u?.displayName || u?.username || `Üye (${userId.slice(-4)})`,
            avatar: u?.displayAvatarURL?.({ dynamic: true, size: 128 }) || null,
            isBooster: Boolean(
              m?.premiumSince ||
                m?.premiumSinceTimestamp ||
                (boosterRoleId && m?.roles?.cache?.has(boosterRoleId))
            ),
          };
        };

        const levelLeaderboard = levelRaw.map((entry) => ({
          ...entry,
          ...enrichUser(entry.userId),
        }));

        const economyLeaderboard = economyRaw.map((entry) => ({
          ...entry,
          ...enrichUser(entry.userId),
        }));

        const guildInfo = guild
          ? {
              id: guild.id,
              name: guild.name,
              icon: guild.iconURL({ dynamic: true, size: 256 }) || null,
              memberCount: guild.memberCount || 0,
              description: guild.description || null,
            }
          : { id: guildId, name: 'Discord Sunucusu', icon: null, memberCount: 0 };

        return sendJson(res, 200, {
          guild: guildInfo,
          levelLeaderboard,
          economyLeaderboard,
          currencyEmoji: ecoSettings.currencyEmoji || '🪙',
          currencyName: ecoSettings.currencyName || 'Midnight Coin',
        });
      }

      // ==========================================
      // 3.32.5. Sunucuya Özel Slash Komutlar (GET & POST)
      if (req.method === 'GET' && pathname === '/api/custom-commands') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        const commands = await getCustomSlashCommands(guildId);
        const guild = client.guilds.cache.get(guildId);
        const me = guild?.members?.me || null;
        const roles = guild
          ? guild.roles.cache
              .filter((r) => !r.managed && r.id !== guild.id)
              .sort((a, b) => b.position - a.position)
              .map((r) => ({
                id: r.id,
                name: r.name,
                color: r.hexColor,
                safeForAction: isSafeRoleForAction(r, guild, me),
              }))
          : [];
        const channels = guild
          ? guild.channels.cache
              .filter((c) => c.isTextBased && c.isTextBased() && !c.isThread?.())
              .map((c) => ({ id: c.id, name: c.name }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];
        const reservedNames = client?.commands ? Array.from(client.commands.keys()) : [];

        return sendJson(res, 200, { commands, roles, channels, reservedNames });
      }

      if (req.method === 'POST' && pathname === '/api/custom-commands') {
        const body = await parseBody(req);
        const { guildId, commands } = body;
        if (!guildId || !Array.isArray(commands)) {
          return sendJson(res, 400, { error: 'guildId ve commands dizisi gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        const saved = await saveCustomSlashCommands(guildId, commands);
        let syncResult = { synced: 0, skipped: [] };
        try {
          syncResult = await syncGuildCustomCommands(client, guildId);
        } catch (syncErr) {
          logger.warn('CUSTOM_CMD', `Discord senkronizasyon hatası (${guildId}): ${syncErr.message}`);
          return sendJson(res, 200, {
            success: true,
            commands: saved,
            synced: 0,
            skipped: [],
            syncWarning: syncErr.message,
          });
        }

        return sendJson(res, 200, {
          success: true,
          commands: saved,
          synced: syncResult.synced,
          skipped: syncResult.skipped,
        });
      }

      // 3.32.6. Özel Komut Değişken Veritabanı (CustomGuildVar GET / POST / DELETE)
      if (req.method === 'GET' && pathname === '/api/custom-commands/vars') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const vars = await listCustomVars(guildId, 150);
        return sendJson(res, 200, { vars });
      }

      if (req.method === 'POST' && pathname === '/api/custom-commands/vars') {
        const body = await parseBody(req);
        const { guildId, scope, targetId, varKey, value } = body;
        if (!guildId || !varKey) {
          return sendJson(res, 400, { error: 'guildId ve varKey gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        await setCustomVar(guildId, scope || 'SERVER', targetId || '', varKey, value ?? '0');
        const vars = await listCustomVars(guildId, 150);
        return sendJson(res, 200, { success: true, vars });
      }

      if (req.method === 'DELETE' && pathname === '/api/custom-commands/vars') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const scope = parsedUrl.searchParams.get('scope') || 'SERVER';
        const targetId = parsedUrl.searchParams.get('targetId') || '';
        const varKey = parsedUrl.searchParams.get('varKey') || '';
        if (!guildId || !varKey) {
          return sendJson(res, 400, { error: 'guildId ve varKey gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        await deleteCustomVar(guildId, scope, targetId, varKey);
        const vars = await listCustomVars(guildId, 150);
        return sendJson(res, 200, { success: true, vars });
      }

      // 3.32f. Midnight AI (Yapay Zeka) GET
      // ==========================================
      if (req.method === 'GET' && pathname === '/api/ai') {
        if (AI_ASSISTANT_GLOBALLY_DISABLED) {
          return sendJson(res, 403, { success: false, disabled: true, error: AI_DISABLED_MESSAGE });
        }
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getAiSettings(guildId);
        const guild = client.guilds.cache.get(guildId);
        const channels = guild
          ? guild.channels.cache
              .filter((c) => c.isTextBased && c.isTextBased())
              .map((c) => ({ id: c.id, name: c.name }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];

        return sendJson(res, 200, {
          settings,
          channels,
          models: AVAILABLE_MODELS,
        });
      }

      // 3.32g. Midnight AI POST (Ayarları Kaydet)
      if (req.method === 'POST' && pathname === '/api/ai') {
        if (AI_ASSISTANT_GLOBALLY_DISABLED) {
          return sendJson(res, 403, { success: false, disabled: true, error: AI_DISABLED_MESSAGE });
        }
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveAiSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.32h. Midnight AI POST (Canlı Test Playground)
      if (req.method === 'POST' && pathname === '/api/ai/test') {
        if (AI_ASSISTANT_GLOBALLY_DISABLED) {
          return sendJson(res, 403, { success: false, disabled: true, error: AI_DISABLED_MESSAGE });
        }
        const body = await parseBody(req);
        const { guildId, model, systemPrompt, prompt, maxTokens } = body;
        if (guildId) {
          const actorCtx = await verifyGuildActor(client, req, res, guildId);
          if (!actorCtx) return;
        } else if (!req.headers['x-actor-id']) {
          return sendJson(res, 403, { error: 'İşlem aktörü (x-actor-id) doğrulanamadı.' });
        }
        const testResult = await testAiPrompt({
          model,
          systemPrompt,
          prompt,
          maxTokens,
        });
        return sendJson(res, 200, testResult);
      }

      // 3.32i. Midnight AI Memories GET (Kullanıcı Hafızaları Listesi)
      if (req.method === 'GET' && pathname === '/api/ai/memories') {
        if (AI_ASSISTANT_GLOBALLY_DISABLED) {
          return sendJson(res, 403, { success: false, disabled: true, error: AI_DISABLED_MESSAGE });
        }
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const memories = await listUserAiMemories(guildId, 100);
        return sendJson(res, 200, { success: true, memories });
      }

      // 3.32j. Midnight AI Memories POST (Kullanıcı Hafızası Düzenle / Ekle)
      if (req.method === 'POST' && pathname === '/api/ai/memories') {
        if (AI_ASSISTANT_GLOBALLY_DISABLED) {
          return sendJson(res, 403, { success: false, disabled: true, error: AI_DISABLED_MESSAGE });
        }
        const body = await parseBody(req);
        const { guildId, userId, data } = body;
        if (!guildId || !userId) {
          return sendJson(res, 400, { error: 'guildId ve userId gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const saved = await saveUserAiMemory(guildId, userId, data || {});
        return sendJson(res, 200, { success: true, memory: saved });
      }

      // 3.32k. Midnight AI Memories DELETE (Kullanıcı Hafızasını Sıfırla)
      if (req.method === 'DELETE' && pathname === '/api/ai/memories') {
        if (AI_ASSISTANT_GLOBALLY_DISABLED) {
          return sendJson(res, 403, { success: false, disabled: true, error: AI_DISABLED_MESSAGE });
        }
        const guildId = parsedUrl.searchParams.get('guildId');
        const userId = parsedUrl.searchParams.get('userId');
        if (!guildId || !userId) {
          return sendJson(res, 400, { error: 'guildId ve userId gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const ok = await deleteUserAiMemory(guildId, userId);
        return sendJson(res, 200, { success: ok });
      }

      // 3.32l. Temp Voice (Geçici Ses Odası) GET
      if (req.method === 'GET' && pathname === '/api/tempvoice') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getTempVoiceSettings(guildId);
        const guild = client.guilds.cache.get(guildId);
        const voiceChannels = guild
          ? guild.channels.cache
              .filter((c) => c.type === 2) // ChannelType.GuildVoice = 2
              .map((c) => ({ id: c.id, name: c.name, parentId: c.parentId }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];
        const categories = guild
          ? guild.channels.cache
              .filter((c) => c.type === 4) // ChannelType.GuildCategory = 4
              .map((c) => ({ id: c.id, name: c.name }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];

        return sendJson(res, 200, {
          settings,
          voiceChannels,
          categories,
        });
      }

      // 3.32m. Temp Voice POST (Ayarları Kaydet)
      if (req.method === 'POST' && pathname === '/api/tempvoice') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveTempVoiceSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.32n. Davet Takip Sistemi (Invites) GET
      if (req.method === 'GET' && pathname === '/api/invites') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const settings = await getInviteSettings(guildId);
        const leaderboard = await getInviteLeaderboard(guildId, 10);
        const guild = client.guilds.cache.get(guildId);

        const textChannels = guild
          ? guild.channels.cache
              .filter((c) => c.type === 0) // ChannelType.GuildText
              .map((c) => ({ id: c.id, name: c.name }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];

        const roles = guild
          ? guild.roles.cache
              .filter((r) => r.id !== guild.id) // @everyone hariç
              .map((r) => ({ id: r.id, name: r.name, color: r.hexColor }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];

        return sendJson(res, 200, {
          settings,
          leaderboard,
          textChannels,
          roles,
        });
      }

      // 3.32o. Davet Takip Sistemi (Invites) POST
      if (req.method === 'POST' && pathname === '/api/invites') {
        const body = await parseBody(req);
        const { guildId, settings } = body;
        if (!guildId || !settings) {
          return sendJson(res, 400, { error: 'guildId ve settings gerekli.' });
        }
        const saved = await saveInviteSettings(guildId, settings);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.32p. Medya Kanalları GET
      if (req.method === 'GET' && pathname === '/api/media-channels') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const items = await getMediaChannels(guildId);
        const guild = client.guilds.cache.get(guildId);

        const textChannels = guild
          ? guild.channels.cache
              .filter((c) => c.type === 0) // ChannelType.GuildText
              .map((c) => ({ id: c.id, name: c.name }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];

        const roles = guild
          ? guild.roles.cache
              .filter((r) => r.id !== guild.id)
              .map((r) => ({ id: r.id, name: r.name, color: r.hexColor }))
              .sort((a, b) => a.name.localeCompare(b.name))
          : [];

        return sendJson(res, 200, {
          items,
          textChannels,
          roles,
        });
      }

      // 3.32q. Medya Kanalı Ekle / Güncelle POST
      if (req.method === 'POST' && pathname === '/api/media-channels') {
        const body = await parseBody(req);
        const { guildId, channel } = body;
        if (!guildId || !channel || !channel.channelId) {
          return sendJson(res, 400, { error: 'guildId ve channel (channelId içeren) gerekli.' });
        }
        const saved = await saveMediaChannel(guildId, channel);
        return sendJson(res, 200, { success: true, item: saved });
      }

      // 3.32r. Medya Kanalı Sil DELETE
      if (req.method === 'DELETE' && pathname === '/api/media-channels') {
        const body = (await parseBody(req).catch(() => ({}))) || {};
        const guildId = parsedUrl.searchParams.get('guildId') || body.guildId;
        const channelId = parsedUrl.searchParams.get('channelId') || body.channelId;
        if (!guildId || !channelId) {
          return sendJson(res, 400, { error: 'guildId ve channelId gerekli.' });
        }
        const ok = await deleteMediaChannel(guildId, channelId);
        return sendJson(res, 200, { success: ok });
      }

      // 3.32s. AI Sunucu Mimarı Şablon Üretimi / Revizyonu POST
      if (req.method === 'POST' && pathname === '/api/server-builder/generate') {
        const body = await parseBody(req);
        const { guildId, prompt, theme, currentStructure, revisionPrompt } = body;
        if (guildId) {
          const actorCtx = await verifyGuildActor(client, req, res, guildId);
          if (!actorCtx) return;
        } else if (!req.headers['x-actor-id']) {
          return sendJson(res, 403, { error: 'İşlem aktörü (x-actor-id) doğrulanamadı.' });
        }
        const result = await generateServerTemplate({ prompt, theme, currentStructure, revisionPrompt });
        if (!result.success) {
          return sendJson(res, 400, result);
        }
        return sendJson(res, 200, result);
      }

      // 3.32t. AI Sunucu Mimarı Şablonunu Sunucuya Canlı Kurulum POST
      if (req.method === 'POST' && pathname === '/api/server-builder/apply') {
        const body = await parseBody(req);
        const { guildId, structure, mode, allowAdministrator, confirmCleanInstall, confirmGuildId, deleteMissingChannels } = body;
        if (!guildId || !structure) {
          return sendJson(res, 400, { error: 'guildId ve structure gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        const targetMode = mode || 'APPEND';
        if (targetMode === 'CLEAN_INSTALL' && (confirmCleanInstall !== true || confirmGuildId !== guildId)) {
          return sendJson(res, 400, {
            error: 'CLEAN_INSTALL için iki aşamalı onay (confirmCleanInstall ve confirmGuildId) gereklidir.',
          });
        }

        logger.api(`AUDIT server-builder/apply: actor=${actorCtx.actorId} guild=${guildId} mode=${targetMode}`);
        const result = await applyServerStructure({
          client,
          guildId,
          structure,
          mode: targetMode,
          allowAdministrator: Boolean(allowAdministrator),
          deleteMissingChannels: Boolean(deleteMissingChannels),
        });
        if (!result.success) {
          return sendJson(res, 400, result);
        }
        return sendJson(res, 200, result);
      }

      // 3.32u. Canlı Discord Sunucu Yapısını Çekme GET & POST
      if ((req.method === 'GET' || req.method === 'POST') && pathname === '/api/server-builder/current') {
        let targetGuildId = parsedUrl.searchParams.get('guildId');
        if (!targetGuildId && req.method === 'POST') {
          const body = await parseBody(req);
          targetGuildId = body.guildId;
        }
        if (!targetGuildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, targetGuildId);
        if (!actorCtx) return;
        const result = await fetchCurrentServerStructure({ client, guildId: targetGuildId });
        if (!result.success) {
          return sendJson(res, 400, result);
        }
        return sendJson(res, 200, result);
      }

      // 3.33. Zamanlanmış Mesajlar GET
      if (req.method === 'GET' && pathname === '/api/schedules') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const schedules = await getScheduledMessages(guildId);
        return sendJson(res, 200, { schedules });
      }

      // 3.34. Zamanlanmış Mesaj Ekle / Güncelle POST
      if (req.method === 'POST' && pathname === '/api/schedules') {
        const body = await parseBody(req);
        const { guildId, schedule } = body;
        if (!guildId || !schedule) {
          return sendJson(res, 400, { error: 'guildId ve schedule gerekli.' });
        }
        const saved = await saveScheduledMessage(guildId, schedule);
        return sendJson(res, 200, { success: true, schedule: saved });
      }

      // 3.35. Zamanlanmış Mesaj Sil DELETE
      if (req.method === 'DELETE' && pathname === '/api/schedules') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const id = parsedUrl.searchParams.get('id');
        if (!guildId || !id) {
          return sendJson(res, 400, { error: 'guildId ve id gerekli.' });
        }
        await deleteScheduledMessage(guildId, id);
        return sendJson(res, 200, { success: true });
      }

      // 3.36. Zamanlanmış Mesaj Şimdi Test Et POST
      if (req.method === 'POST' && pathname === '/api/schedules/test') {
        const body = await parseBody(req);
        const { schedule } = body;
        if (!schedule) {
          return sendJson(res, 400, { error: 'schedule objesi gerekli.' });
        }
        try {
          const result = await triggerScheduledMessage(client, schedule, true);
          return sendJson(res, 200, { success: true, channelName: result.channelName });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      // 3.37. Sunucuya Özel Bot Profili GET
      if (req.method === 'GET' && pathname === '/api/bot-profile') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
        if (!guild) {
          return sendJson(res, 404, { error: 'Sunucu bulunamadı.' });
        }
        const me = guild.members.me || await guild.members.fetchMe().catch(() => null);

        return sendJson(res, 200, {
          success: true,
          bot: {
            id: client.user.id,
            tag: client.user.tag,
            globalUsername: client.user.username,
            globalAvatar: client.user.displayAvatarURL({ extension: 'png', size: 256 }),
            nickname: me?.nickname || '',
            serverAvatar: me?.avatar ? me.avatarURL({ extension: 'png', size: 256 }) : null,
            effectiveName: me?.displayName || client.user.username,
            effectiveAvatar: me ? me.displayAvatarURL({ extension: 'png', size: 256 }) : client.user.displayAvatarURL({ extension: 'png', size: 256 }),
            canChangeNickname: me ? me.permissions.has(Discord.PermissionFlagsBits.ChangeNickname) : false,
          },
        });
      }

      // 3.38. Sunucuya Özel Bot Profili Güncelle POST
      if (req.method === 'POST' && pathname === '/api/bot-profile') {
        const body = await parseBody(req);
        const { guildId, nickname, avatar, resetNickname, resetAvatar } = body;
        if (!guildId) {
          return sendJson(res, 400, { error: 'guildId gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const { guild, actorId } = actorCtx;
        const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
        if (!me) {
          return sendJson(res, 404, { error: 'Bot sunucu üyesi bulunamadı.' });
        }

        try {
          const editPayload = {};

          if (resetNickname) {
            editPayload.nick = null;
          } else if (nickname !== undefined) {
            editPayload.nick = nickname.trim() ? nickname.trim().slice(0, 32) : null;
          }

          if (resetAvatar) {
            editPayload.avatar = null;
          } else if (avatar !== undefined) {
            editPayload.avatar = avatar ? avatar.trim() : null;
          }

          if (Object.keys(editPayload).length > 0) {
            await guild.members.editMe(editPayload, 'Dashboard üzerinden bot profili güncellendi.');
            logger.api(`AUDIT bot-profile/update: actor=${actorId} guild=${guildId}`);
          }

          const updatedMe = await guild.members.fetchMe({ force: true }).catch(() => me);

          return sendJson(res, 200, {
            success: true,
            bot: {
              id: client.user.id,
              tag: client.user.tag,
              globalUsername: client.user.username,
              globalAvatar: client.user.displayAvatarURL({ extension: 'png', size: 256 }),
              nickname: updatedMe?.nickname || '',
              serverAvatar: updatedMe?.avatar ? updatedMe.avatarURL({ extension: 'png', size: 256 }) : null,
              effectiveName: updatedMe?.displayName || client.user.username,
              effectiveAvatar: updatedMe ? updatedMe.displayAvatarURL({ extension: 'png', size: 256 }) : client.user.displayAvatarURL({ extension: 'png', size: 256 }),
            },
          });
        } catch (err) {
          logger.error('BOT_PROFILE', `Profil güncellenemedi: ${err.message}`);
          let msg = err.message || 'Profil güncellenirken bir hata oluştu.';
          if (msg.includes('Missing Permissions')) {
            msg = 'Botun sunucuda "Kullanıcı Adını Değiştir" (Change Nickname) yetkisi bulunmuyor.';
          }
          return sendJson(res, 400, { error: msg });
        }
      }

      // 4. YouTube Arama
      if (req.method === 'GET' && pathname === '/api/player/search') {
        const query = parsedUrl.searchParams.get('q');
        if (!query) {
          return sendJson(res, 400, { error: 'Arama terimi girilmedi (q).' });
        }
        const results = await searchMultipleTracks(query, 5);
        return sendJson(res, 200, { results });
      }

      // 4. Oynatıcı Aksiyonları (Play / Pause / Skip / Volume / Loop / Shuffle / Clear)
      if (req.method === 'POST' && pathname === '/api/player/action') {
        const body = await parseBody(req);
        const { action, guildId, userId } = body || {};

        if (!userId) {
          return sendJson(res, 401, { error: 'Kullanıcı doğrulaması gerekli.' });
        }

        let targetGuildId = guildId || null;
        if (!targetGuildId) {
          for (const g of client.guilds.cache.values()) {
            const vs = g.voiceStates?.cache?.get(userId);
            if (vs && vs.channelId) {
              targetGuildId = g.id;
              break;
            }
          }
        }

        if (!targetGuildId) {
          return sendJson(res, 400, { error: 'Hedef sunucu belirtilmedi veya aktif bir ses kanalında değilsiniz.' });
        }

        const guild = client.guilds.cache.get(targetGuildId);
        if (!guild) {
          return sendJson(res, 404, { error: 'Sunucu bulunamadı.' });
        }

        if (!(await isGuildMember(guild, userId))) {
          return sendJson(res, 403, { error: 'Bu sunucuya erişim yetkiniz yok.' });
        }

        const isAdmin = await hasGuildManageAccess(guild, userId);
        const userVoiceChannelId = guild.voiceStates?.cache?.get(userId)?.channelId || null;
        const botVoiceChannelId =
          guild.members?.me?.voice?.channelId || getFullQueueState(targetGuildId)?.channelId || null;

        if (!isAdmin) {
          if (!userVoiceChannelId) {
            return sendJson(res, 403, { error: 'Müzik oynatıcısını kontrol etmek için bir ses kanalında olmalısınız.' });
          }
          if (botVoiceChannelId && userVoiceChannelId !== botVoiceChannelId) {
            return sendJson(res, 403, {
              error: 'Bot başka bir ses kanalında aktif. Kontrol için botla aynı ses kanalında olmalısınız.',
            });
          }
          if (action === 'play' && body.voiceChannelId && body.voiceChannelId !== userVoiceChannelId) {
            return sendJson(res, 403, { error: 'Yalnızca bulunduğunuz ses kanalında müzik başlatabilirsiniz.' });
          }
        }

        switch (action) {
          case 'pause':
            pause(targetGuildId);
            break;
          case 'resume':
            resume(targetGuildId);
            break;
          case 'skip':
            skip(targetGuildId);
            break;
          case 'seek':
            if (typeof body.seconds === 'number') {
              seek(targetGuildId, body.seconds);
            }
            break;
          case 'volume':
            if (typeof body.volume === 'number') {
              setVolume(targetGuildId, body.volume);
            }
            break;
          case 'loop':
            if (['off', 'track', 'queue'].includes(body.mode)) {
              setLoop(targetGuildId, body.mode);
            }
            break;
          case 'shuffle':
            shuffleQueue(targetGuildId);
            break;
          case 'clear':
            clearQueue(targetGuildId);
            break;
          case 'remove':
            if (typeof body.index === 'number') {
              removeTrack(targetGuildId, body.index);
            }
            break;
          case 'stop':
            destroyQueue(targetGuildId);
            break;
          case 'play': {
            const { query, voiceChannelId } = body;
            if (!query) {
              return sendJson(res, 400, { error: 'Şarkı adı veya linki girilmedi.' });
            }

            let voiceChannel = null;
            if (!isAdmin) {
              voiceChannel = guild.channels.cache.get(userVoiceChannelId);
            } else {
              voiceChannel = voiceChannelId ? guild.channels.cache.get(voiceChannelId) : null;
              if (!voiceChannel) {
                const fullState = getFullQueueState(targetGuildId);
                if (fullState?.channelId) {
                  voiceChannel = guild.channels.cache.get(fullState.channelId);
                }
              }
              if (!voiceChannel && userVoiceChannelId) {
                voiceChannel = guild.channels.cache.get(userVoiceChannelId);
              }
              if (!voiceChannel) {
                voiceChannel = guild.members.me?.voice?.channel;
              }
            }

            if (!voiceChannel) {
              return sendJson(res, 400, {
                error: 'Botun bağlanacağı aktif bir ses kanalı bulunamadı. Lütfen önce Discord ses kanalına katılın veya kanal seçin.',
              });
            }

            const playResult = await enqueue(
              voiceChannel,
              query,
              { username: 'Web Player', id: client.user.id },
              null
            );

            return sendJson(res, 200, {
              success: true,
              result: playResult,
              state: getGuildState(client, targetGuildId),
            });
          }
          default:
            return sendJson(res, 400, { error: 'Geçersiz aksiyon.' });
        }

        return sendJson(res, 200, {
          success: true,
          action,
          state: getGuildState(client, targetGuildId),
        });
      }

      // 3.35. Çekiliş (Giveaway) Sistemi Endpoints
      if (req.method === 'GET' && pathname === '/api/giveaways') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const giveaways = await getGiveaways(guildId);
        return sendJson(res, 200, { giveaways });
      }

      if (req.method === 'POST' && pathname === '/api/giveaways') {
        const body = await parseBody(req);
        const { action, guildId, id } = body;
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        if (action === 'end') {
          const result = await endGiveaway(client, id);
          if (!result.success) return sendJson(res, 400, { error: result.error });
          return sendJson(res, 200, result);
        }

        if (action === 'reroll') {
          const result = await rerollGiveaway(client, id);
          if (!result.success) return sendJson(res, 400, { error: result.error });
          return sendJson(res, 200, result);
        }

        // Default / 'create'
        const durationMs = body.durationMs
          ? Number(body.durationMs)
          : parseDurationMs(body.duration || '1h');
        if (!durationMs) {
          return sendJson(res, 400, { error: 'Geçersiz süre formatı.' });
        }

        const giveaway = await createAndPostGiveaway(client, {
          guildId,
          channelId: body.channelId,
          prize: body.prize,
          description: body.description || '',
          winnerCount: Number(body.winnerCount) || 1,
          durationMs,
          hostUserId: body.hostUserId || null,
          requiredRoleId: body.requiredRoleId || null,
          minLevel: Number(body.minLevel) || 0,
          entryCost: Number(body.entryCost) || 0,
        });
        return sendJson(res, 200, { success: true, giveaway });
      }

      if (req.method === 'DELETE' && pathname === '/api/giveaways') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const id = parsedUrl.searchParams.get('id');
        if (!guildId || !id) {
          return sendJson(res, 400, { error: 'guildId ve id gerekli.' });
        }
        await deleteGiveaway(guildId, id);
        return sendJson(res, 200, { success: true });
      }

      // 3.36. Canlı Yayın & Video Bildirimleri Endpoints
      if (req.method === 'GET' && pathname === '/api/streams') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const items = await getStreamNotifications(guildId);
        return sendJson(res, 200, { items });
      }

      if (req.method === 'POST' && pathname === '/api/streams') {
        const body = await parseBody(req);
        const { action, guildId, item } = body;
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        if (action === 'test') {
          await sendStreamNotification(client, { ...item, guildId }, {}, true);
          return sendJson(res, 200, { success: true });
        }

        const saved = await saveStreamNotification({ ...item, guildId });
        return sendJson(res, 200, { success: true, item: saved });
      }

      if (req.method === 'DELETE' && pathname === '/api/streams') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const id = parsedUrl.searchParams.get('id');
        if (!guildId || !id) {
          return sendJson(res, 400, { error: 'guildId ve id gerekli.' });
        }
        await deleteStreamNotification(guildId, id);
        return sendJson(res, 200, { success: true });
      }

      // 3.37. Doğum Günü & Özel Gün Takvimi Endpoints
      if (req.method === 'GET' && pathname === '/api/birthdays') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const settings = await getBirthdaySettings(guildId);
        const entries = await listGuildBirthdays(guildId);
        const guild = client.guilds.cache.get(guildId);
        const textChannels = guild
          ? guild.channels.cache
              .filter((c) => c.type === 0 || c.type === Discord.ChannelType.GuildText)
              .map((c) => ({ id: c.id, name: c.name }))
          : [];
        const roles = guild
          ? guild.roles.cache
              .filter((r) => r.id !== guild.id && !r.managed)
              .sort((a, b) => b.position - a.position)
              .map((r) => ({ id: r.id, name: r.name, color: r.hexColor }))
          : [];
        return sendJson(res, 200, { settings, entries, textChannels, roles });
      }

      if (req.method === 'POST' && pathname === '/api/birthdays') {
        const body = await parseBody(req);
        const { action = 'save-settings', guildId } = body || {};
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        if (action === 'test') {
          const channelId = body.channelId || body.settings?.channelId;
          const ch = await resolveGuildChannel(actorCtx.guild, channelId);
          if (!ch || !ch.isTextBased()) {
            return sendJson(res, 404, { error: 'Hedef metin kanalı bu sunucuda bulunamadı.' });
          }
          const testRes = await sendTestBirthdayAnnouncement(client, guildId, ch.id, body.settings || null);
          if (!testRes.success) return sendJson(res, 400, testRes);
          logger.api(`AUDIT birthdays/test: actor=${actorCtx.actorId} guild=${guildId} channel=${ch.id}`);
          return sendJson(res, 200, testRes);
        }

        if (action === 'set-user') {
          const { userId, day, month, year } = body;
          if (!userId || !isValidCalendarDate(day, month, year)) {
            return sendJson(res, 400, { error: 'Geçerli bir kullanıcı ID ve takvim tarihi gerekli.' });
          }
          const member = await actorCtx.guild.members.fetch(userId).catch(() => null);
          if (!member) {
            return sendJson(res, 404, { error: 'Belirtilen üye bu sunucuda bulunamadı.' });
          }
          const entry = await setUserBirthday(guildId, userId, {
            username: member.user?.username || '',
            day,
            month,
            year: year || null,
          });
          logger.api(`AUDIT birthdays/set-user: actor=${actorCtx.actorId} guild=${guildId} target=${userId}`);
          return sendJson(res, 200, { success: true, entry });
        }

        const saved = await saveBirthdaySettings(guildId, body.settings || body);
        logger.api(`AUDIT birthdays/save-settings: actor=${actorCtx.actorId} guild=${guildId}`);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      if (req.method === 'DELETE' && pathname === '/api/birthdays') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const userId = parsedUrl.searchParams.get('userId');
        if (!guildId || !userId) {
          return sendJson(res, 400, { error: 'guildId ve userId gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;
        const ok = await deleteUserBirthday(guildId, userId);
        logger.api(`AUDIT birthdays/delete: actor=${actorCtx.actorId} guild=${guildId} target=${userId}`);
        return sendJson(res, 200, { success: ok });
      }

      // 3.38. Uyarı & Sicil Sistemi Endpoints
      if (req.method === 'GET' && pathname === '/api/warnings') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const settings = await getWarningSettings(guildId);
        const warnings = await listGuildWarnings(guildId, 150);
        const guild = client.guilds.cache.get(guildId);
        const textChannels = guild
          ? guild.channels.cache
              .filter((c) => c.type === 0 || c.type === Discord.ChannelType.GuildText)
              .map((c) => ({ id: c.id, name: c.name }))
          : [];
        const roles = guild
          ? guild.roles.cache
              .filter((r) => r.id !== guild.id && !r.managed)
              .sort((a, b) => b.position - a.position)
              .map((r) => ({ id: r.id, name: r.name, color: r.hexColor }))
          : [];
        return sendJson(res, 200, { settings, warnings, textChannels, roles });
      }

      if (req.method === 'POST' && pathname === '/api/warnings') {
        const body = await parseBody(req);
        const { action = 'save-settings', guildId } = body || {};
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        if (action === 'warn') {
          const { userId, reason } = body;
          if (!userId || !reason) {
            return sendJson(res, 400, { error: 'userId ve reason gerekli.' });
          }
          if (userId === actorCtx.actorId || userId === actorCtx.guild.ownerId) {
            return sendJson(res, 400, { error: 'Kendinize veya sunucu sahibine uyarı veremezsiniz.' });
          }
          const targetMember = await actorCtx.guild.members.fetch(userId).catch(() => null);
          if (!targetMember) {
            return sendJson(res, 404, { error: 'Üye bu sunucuda bulunamadı.' });
          }
          if (targetMember.user?.bot) {
            return sendJson(res, 400, { error: 'Botlara uyarı verilemez.' });
          }
          const moderatorMember = await actorCtx.guild.members.fetch(actorCtx.actorId).catch(() => null);
          const result = await issueWarning({
            client,
            guild: actorCtx.guild,
            targetMember,
            moderatorUser: moderatorMember?.user || { id: actorCtx.actorId, username: 'Panel Yetkilisi' },
            reason,
          });
          logger.api(`AUDIT warnings/warn: actor=${actorCtx.actorId} guild=${guildId} target=${userId}`);
          return sendJson(res, 200, { success: true, ...result });
        }

        const saved = await saveWarningSettings(guildId, body.settings || body);
        logger.api(`AUDIT warnings/save-settings: actor=${actorCtx.actorId} guild=${guildId}`);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      if (req.method === 'DELETE' && pathname === '/api/warnings') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const id = parsedUrl.searchParams.get('id');
        const userId = parsedUrl.searchParams.get('userId');
        const clearAll = parsedUrl.searchParams.get('clearAll') === '1';

        if (!guildId || (!id && !(clearAll && userId))) {
          return sendJson(res, 400, { error: 'guildId ve id (veya clearAll + userId) gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        if (clearAll && userId) {
          const cleared = await clearUserWarnings(guildId, userId);
          logger.api(`AUDIT warnings/clear-user: actor=${actorCtx.actorId} guild=${guildId} target=${userId}`);
          return sendJson(res, 200, { success: true, cleared });
        }

        const ok = await deleteUserWarning(guildId, id);
        logger.api(`AUDIT warnings/delete: actor=${actorCtx.actorId} guild=${guildId} id=${id}`);
        return sendJson(res, 200, { success: ok });
      }

      // 3.38b. Sohbet Oyunları (Kelime Oyunu & BOM) Endpoints
      if (req.method === 'GET' && pathname === '/api/minigames') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const settings = await getMiniGameSettings(guildId);
        const guild = client.guilds.cache.get(guildId);
        const textChannels = guild
          ? guild.channels.cache
              .filter((c) => c.type === 0 || c.type === Discord.ChannelType.GuildText)
              .map((c) => ({ id: c.id, name: c.name }))
          : [];
        return sendJson(res, 200, { settings, textChannels });
      }

      if (req.method === 'POST' && pathname === '/api/minigames') {
        const body = await parseBody(req);
        const { action = 'save-settings', guildId } = body || {};
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        if (action === 'reset-word') {
          const rawStart = trLower(String(body.startWord || '').trim());
          if (rawStart && (!isValidTurkishWordFormat(rawStart) || rawStart.endsWith('ğ'))) {
            return sendJson(res, 400, {
              error: 'Başlangıç kelimesi yalnızca Türkçe harflerden oluşan, en az 2 harfli ve Ğ ile bitmeyen tek bir kelime olmalıdır.',
            });
          }
          const nextLetter = rawStart ? '' : pickRandomTurkishLetter();
          const updated = await resetWordGame(guildId, rawStart, nextLetter);
          if (updated.wordEnabled && updated.wordChannelId) {
            await sendWordGameAnnouncement(client, guildId, updated);
          }
          logger.api(`AUDIT minigames/reset-word: actor=${actorCtx.actorId} guild=${guildId}`);
          return sendJson(res, 200, { success: true, settings: updated });
        }

        if (action === 'reset-bom') {
          const updated = await resetBomGame(guildId);
          if (updated.bomEnabled && updated.bomChannelId) {
            await sendBomGameAnnouncement(client, guildId, updated);
          }
          logger.api(`AUDIT minigames/reset-bom: actor=${actorCtx.actorId} guild=${guildId}`);
          return sendJson(res, 200, { success: true, settings: updated });
        }

        const prev = await getMiniGameSettings(guildId);
        const incoming = body.settings || body || {};
        const nextWordChannelId = String(incoming.wordChannelId || '').trim();
        const nextBomChannelId = String(incoming.bomChannelId || '').trim();
        const nextWordEnabled = Boolean(incoming.wordEnabled);
        const nextBomEnabled = Boolean(incoming.bomEnabled);

        if (nextWordChannelId) {
          const wCh = await resolveGuildChannel(actorCtx.guild, nextWordChannelId);
          if (!wCh || !wCh.isTextBased()) {
            return sendJson(res, 404, { error: 'Seçilen Kelime Oyunu kanalı bu sunucuda bulunamadı.' });
          }
        }
        if (nextBomChannelId) {
          const bCh = await resolveGuildChannel(actorCtx.guild, nextBomChannelId);
          if (!bCh || !bCh.isTextBased()) {
            return sendJson(res, 404, { error: 'Seçilen BOM Oyunu kanalı bu sunucuda bulunamadı.' });
          }
        }
        if (
          nextWordEnabled &&
          nextBomEnabled &&
          nextWordChannelId &&
          nextBomChannelId &&
          nextWordChannelId === nextBomChannelId
        ) {
          return sendJson(res, 400, {
            error: 'Kelime Oyunu ve BOM Oyunu aynı metin kanalında aktif edilemez. Farklı kanallar seçin.',
          });
        }

        const wordChannelChanged = prev.wordChannelId !== nextWordChannelId;
        const wordJustActivated =
          nextWordEnabled &&
          Boolean(nextWordChannelId) &&
          (!prev.wordEnabled || wordChannelChanged);
        const bomJustActivated =
          nextBomEnabled &&
          Boolean(nextBomChannelId) &&
          (!prev.bomEnabled || prev.bomChannelId !== nextBomChannelId);

        const savePayload = {
          wordEnabled: nextWordEnabled,
          wordChannelId: nextWordChannelId,
          wordAllowSelfPlay: Boolean(incoming.wordAllowSelfPlay),
          wordTdkCheck: incoming.wordTdkCheck !== undefined ? Boolean(incoming.wordTdkCheck) : true,
          wordResetOnMistake: Boolean(incoming.wordResetOnMistake),
          wordRewardCoins: incoming.wordRewardCoins,
          bomEnabled: nextBomEnabled,
          bomChannelId: nextBomChannelId,
          bomNumber: incoming.bomNumber,
          bomIncludeDigit: Boolean(incoming.bomIncludeDigit),
          bomAllowSelfPlay: Boolean(incoming.bomAllowSelfPlay),
          bomResetOnMistake:
            incoming.bomResetOnMistake !== undefined ? Boolean(incoming.bomResetOnMistake) : true,
          bomRewardCoins: incoming.bomRewardCoins,
        };

        if (wordChannelChanged) {
          savePayload.wordCurrentWord = '';
          savePayload.wordStreak = 0;
          savePayload.wordLastUserId = '';
          savePayload.wordUsedWords = [];
        }

        if (
          nextWordEnabled &&
          nextWordChannelId &&
          ((!prev.wordCurrentLetter || wordJustActivated) && (!prev.wordCurrentWord || wordChannelChanged))
        ) {
          savePayload.wordCurrentLetter = pickRandomTurkishLetter();
        }

        const saved = await saveMiniGameSettings(guildId, savePayload);

        if (wordJustActivated) {
          await sendWordGameAnnouncement(client, guildId, saved);
        }
        if (bomJustActivated) {
          await sendBomGameAnnouncement(client, guildId, saved);
        }

        logger.api(`AUDIT minigames/save-settings: actor=${actorCtx.actorId} guild=${guildId}`);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      // 3.38c. Günlük Aktivite & Büyüme Analitiği
      if (req.method === 'GET' && pathname === '/api/analytics') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const days = parsedUrl.searchParams.get('days') || '14';
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const analytics = await getGuildAnalytics(guildId, Number(days) || 14);
        return sendJson(res, 200, analytics);
      }

      // 3.38d. Emoji & Sticker Yönetimi Endpoints
      if (req.method === 'GET' && pathname === '/api/guild-assets') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        const data = await listGuildAssets(actorCtx.guild);
        return sendJson(res, 200, { success: true, ...data });
      }

      if (req.method === 'POST' && pathname === '/api/guild-assets') {
        const body = await parseBody(req);
        const { guildId, action } = body || {};
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        if (action === 'create-emoji') {
          const result = await createGuildEmoji(actorCtx.guild, {
            name: body.name,
            dataUri: body.dataUri,
            url: body.url,
            emojiCode: body.emojiCode,
            reason: `Panel yetkili: ${actorCtx.actorId}`,
          });
          if (!result.ok) return sendJson(res, 400, { error: result.error });
          logger.api(`AUDIT guild-assets/create-emoji: actor=${actorCtx.actorId} guild=${guildId} name=${result.emoji.name}`);
          return sendJson(res, 200, { success: true, emoji: result.emoji });
        }

        if (action === 'rename-emoji') {
          const result = await renameGuildEmoji(actorCtx.guild, body.emojiId, body.name);
          if (!result.ok) return sendJson(res, 400, { error: result.error });
          logger.api(`AUDIT guild-assets/rename-emoji: actor=${actorCtx.actorId} guild=${guildId} id=${body.emojiId}`);
          return sendJson(res, 200, { success: true, emoji: result.emoji });
        }

        if (action === 'create-sticker') {
          const result = await createGuildSticker(actorCtx.guild, {
            name: body.name,
            tags: body.tags,
            description: body.description,
            dataUri: body.dataUri,
            url: body.url,
            reason: `Panel yetkili: ${actorCtx.actorId}`,
          });
          if (!result.ok) return sendJson(res, 400, { error: result.error });
          logger.api(`AUDIT guild-assets/create-sticker: actor=${actorCtx.actorId} guild=${guildId} name=${result.sticker.name}`);
          return sendJson(res, 200, { success: true, sticker: result.sticker });
        }

        return sendJson(res, 400, { error: 'Geçersiz işlem.' });
      }

      if (req.method === 'DELETE' && pathname === '/api/guild-assets') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const type = parsedUrl.searchParams.get('type');
        const id = parsedUrl.searchParams.get('id');
        if (!guildId || !type || !id) {
          return sendJson(res, 400, { error: 'guildId, type ve id gerekli.' });
        }

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        if (type === 'emoji') {
          const result = await deleteGuildEmoji(actorCtx.guild, id);
          if (!result.ok) return sendJson(res, 400, { error: result.error });
          logger.api(`AUDIT guild-assets/delete-emoji: actor=${actorCtx.actorId} guild=${guildId} id=${id}`);
          return sendJson(res, 200, { success: true });
        }

        if (type === 'sticker') {
          const result = await deleteGuildSticker(actorCtx.guild, id);
          if (!result.ok) return sendJson(res, 400, { error: result.error });
          logger.api(`AUDIT guild-assets/delete-sticker: actor=${actorCtx.actorId} guild=${guildId} id=${id}`);
          return sendJson(res, 200, { success: true });
        }

        return sendJson(res, 400, { error: 'Geçersiz tür (emoji veya sticker).' });
      }

      // 3.38e. Emoji Rol Panelleri (Reaction Roles)
      if (req.method === 'GET' && pathname === '/api/reactionroles') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const panels = await getReactionRolePanels(guildId);
        return sendJson(res, 200, { success: true, panels });
      }

      if (req.method === 'POST' && pathname === '/api/reactionroles') {
        const body = await parseBody(req);
        const { guildId, action = 'save', panel } = body || {};
        if (!guildId || !panel) return sendJson(res, 400, { error: 'guildId ve panel gerekli.' });

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        if (panel.channelId) {
          const ch = await resolveGuildChannel(actorCtx.guild, panel.channelId);
          if (!ch || !ch.isTextBased()) {
            return sendJson(res, 404, { error: 'Seçilen metin kanalı bu sunucuda bulunamadı.' });
          }
        }

        const saved = await saveReactionRolePanel(guildId, panel);
        if (action === 'publish') {
          const pubRes = await sendOrUpdateReactionRoleMessage(client, guildId, saved.id);
          if (!pubRes.success) return sendJson(res, 400, { error: pubRes.error });
          logger.api(`AUDIT reactionroles/publish: actor=${actorCtx.actorId} guild=${guildId} panel=${saved.id}`);
          return sendJson(res, 200, { success: true, panel: pubRes.panel, messageId: pubRes.messageId });
        }

        logger.api(`AUDIT reactionroles/save: actor=${actorCtx.actorId} guild=${guildId} panel=${saved.id}`);
        return sendJson(res, 200, { success: true, panel: saved });
      }

      if (req.method === 'DELETE' && pathname === '/api/reactionroles') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const panelId = parsedUrl.searchParams.get('panelId');
        if (!guildId || !panelId) return sendJson(res, 400, { error: 'guildId ve panelId gerekli.' });

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        const ok = await deleteReactionRolePanel(guildId, panelId);
        logger.api(`AUDIT reactionroles/delete: actor=${actorCtx.actorId} guild=${guildId} panel=${panelId}`);
        return sendJson(res, 200, { success: ok });
      }

      // 3.38f. Captcha Doğrulama Sistemi Endpoints
      if (req.method === 'GET' && pathname === '/api/captcha') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const settings = await getCaptchaSettings(guildId);
        const guild = client.guilds.cache.get(guildId);
        const textChannels = guild
          ? guild.channels.cache
              .filter((c) => c.type === 0 || c.type === Discord.ChannelType.GuildText)
              .map((c) => ({ id: c.id, name: c.name }))
          : [];
        const roles = guild
          ? guild.roles.cache
              .filter((r) => r.id !== guild.id && !r.managed)
              .sort((a, b) => b.position - a.position)
              .map((r) => ({ id: r.id, name: r.name, color: r.hexColor }))
          : [];
        return sendJson(res, 200, { settings, textChannels, roles });
      }

      if (req.method === 'POST' && pathname === '/api/captcha') {
        const body = await parseBody(req);
        const { guildId, action = 'save-settings' } = body || {};
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        const incoming = body.settings || body || {};
        if (incoming.verifyChannelId) {
          const vCh = await resolveGuildChannel(actorCtx.guild, incoming.verifyChannelId);
          if (!vCh || !vCh.isTextBased()) {
            return sendJson(res, 404, { error: 'Seçilen doğrulama kanalı bu sunucuda bulunamadı.' });
          }
        }
        if (incoming.logChannelId) {
          const lCh = await resolveGuildChannel(actorCtx.guild, incoming.logChannelId);
          if (!lCh || !lCh.isTextBased()) {
            return sendJson(res, 404, { error: 'Seçilen log kanalı bu sunucuda bulunamadı.' });
          }
        }

        const saved = await saveCaptchaSettings(guildId, incoming);
        if (action === 'send-panel') {
          const panelRes = await sendCaptchaPanel(client, guildId);
          if (!panelRes.success) return sendJson(res, 400, { error: panelRes.error });
          logger.api(`AUDIT captcha/send-panel: actor=${actorCtx.actorId} guild=${guildId}`);
          return sendJson(res, 200, { success: true, settings: panelRes.settings, messageId: panelRes.messageId });
        }

        logger.api(`AUDIT captcha/save-settings: actor=${actorCtx.actorId} guild=${guildId}`);
        return sendJson(res, 200, { success: true, settings: saved });
      }

      if (req.method === 'GET' && pathname === '/api/captcha/public-info') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const userId = parsedUrl.searchParams.get('userId') || '';
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
        if (!guild) return sendJson(res, 404, { error: 'Sunucu bulunamadı.' });

        const settings = await getCaptchaSettings(guildId);
        let isMember = false;
        let alreadyVerified = false;
        if (userId) {
          const member = guild.members.cache.get(userId) || (await guild.members.fetch(userId).catch(() => null));
          if (member) {
            isMember = true;
            if (settings.verifiedRoleId && member.roles.cache.has(settings.verifiedRoleId)) {
              alreadyVerified = true;
            }
          }
        }

        return sendJson(res, 200, {
          guildName: guild.name,
          guildIcon: guild.iconURL ? guild.iconURL({ size: 128 }) : null,
          enabled: Boolean(settings.enabled),
          mode: settings.mode,
          verifiedRoleConfigured: Boolean(settings.verifiedRoleId),
          isMember,
          alreadyVerified,
        });
      }

      if (req.method === 'POST' && pathname === '/api/captcha/complete-web') {
        const body = await parseBody(req);
        const { guildId, userId } = body || {};
        if (!guildId || !userId) return sendJson(res, 400, { error: 'guildId ve userId gerekli.' });

        const resComplete = await completeMemberVerification(client, guildId, userId, 'Web Cloudflare Turnstile');
        if (!resComplete.success) {
          return sendJson(res, 400, { error: resComplete.error });
        }
        logger.api(`AUDIT captcha/complete-web: user=${userId} guild=${guildId}`);
        return sendJson(res, 200, { success: true });
      }

      // 3.39. AI Sunucu Mimarı — Sunucu Yedekleme (Backups)
      if (req.method === 'GET' && pathname === '/api/server-builder/backups') {
        const guildId = parsedUrl.searchParams.get('guildId');
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        const backups = await listServerBackups(guildId);
        return sendJson(res, 200, { success: true, backups });
      }

      if (req.method === 'POST' && pathname === '/api/server-builder/backups') {
        const body = await parseBody(req);
        const { guildId, action = 'save-draft', name, description, structure } = body || {};
        if (!guildId) return sendJson(res, 400, { error: 'guildId gerekli.' });

        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        const rawActorName = Array.isArray(req.headers['x-actor-name'])
          ? req.headers['x-actor-name'][0]
          : req.headers['x-actor-name'] || '';
        let actorName = '';
        try {
          actorName = rawActorName ? decodeURIComponent(rawActorName) : '';
        } catch {
          actorName = rawActorName;
        }

        let targetStructure = null;
        if (action === 'snapshot-live') {
          const snapRes = await fetchCurrentServerStructure({ client, guildId });
          if (!snapRes.success) {
            return sendJson(res, 400, snapRes);
          }
          targetStructure = snapRes.structure;
        } else {
          const validation = validateAndSanitizeServerStructure(structure, { allowAdministrator: true });
          if (!validation.valid) {
            return sendJson(res, 400, { error: `Geçersiz yedek şeması: ${validation.error}` });
          }
          targetStructure = validation.structure;
        }

        const backup = await createServerBackup(guildId, {
          name: name || `${targetStructure.serverName || actorCtx.guild.name} Yedeği`,
          description: description || (action === 'snapshot-live' ? 'Canlı sunucu anlık yedeği' : 'Editör taslak yedeği'),
          createdById: actorCtx.actorId,
          createdByName: actorName || 'Yetkili',
          structure: targetStructure,
        });

        logger.api(`AUDIT server-builder/backup-create: actor=${actorCtx.actorId} guild=${guildId} id=${backup.id}`);
        return sendJson(res, 200, { success: true, backup });
      }

      if (req.method === 'DELETE' && pathname === '/api/server-builder/backups') {
        const guildId = parsedUrl.searchParams.get('guildId');
        const id = parsedUrl.searchParams.get('id');
        if (!guildId || !id) {
          return sendJson(res, 400, { error: 'guildId ve id gerekli.' });
        }
        const actorCtx = await verifyGuildActor(client, req, res, guildId);
        if (!actorCtx) return;

        const deleted = await deleteServerBackup(guildId, id);
        if (!deleted) {
          return sendJson(res, 404, { error: 'Yedek bulunamadı.' });
        }
        logger.api(`AUDIT server-builder/backup-delete: actor=${actorCtx.actorId} guild=${guildId} id=${id}`);
        return sendJson(res, 200, { success: true });
      }

      // 3.40. AI Sunucu Mimarı — Şablon Marketplace & Paylaşım
      const formatPublicTemplate = (tpl, actorId) => ({
        id: tpl.id,
        shareCode: tpl.shareCode,
        authorName: tpl.authorName || 'Topluluk Mimarı',
        isOwner: tpl.authorId === actorId,
        name: tpl.name,
        description: tpl.description || '',
        category: tpl.category || 'Topluluk',
        tags: Array.isArray(tpl.tags) ? tpl.tags : [],
        isPublic: Boolean(tpl.isPublic),
        roleCount: tpl.roleCount || 0,
        categoryCount: tpl.categoryCount || 0,
        channelCount: tpl.channelCount || 0,
        usesCount: tpl.usesCount || 0,
        likesCount: tpl.likesCount || 0,
        likedByMe: Array.isArray(tpl.likedBy) && tpl.likedBy.includes(actorId),
        structure: tpl.structure,
        createdAt: tpl.createdAt,
      });

      if (req.method === 'GET' && pathname === '/api/server-builder/marketplace') {
        const rawActor = req.headers['x-actor-id'];
        const actorId = Array.isArray(rawActor) ? rawActor[0] : rawActor;
        if (!actorId || typeof actorId !== 'string') {
          return sendJson(res, 403, { error: 'İşlem aktörü (x-actor-id) doğrulanamadı.' });
        }

        const shareCode = parsedUrl.searchParams.get('shareCode');
        if (shareCode) {
          const tpl = await getServerTemplateByShareCode(shareCode);
          if (!tpl) {
            return sendJson(res, 404, { error: 'Bu paylaşım koduna ait bir şablon bulunamadı.' });
          }
          return sendJson(res, 200, { success: true, template: formatPublicTemplate(tpl, actorId) });
        }

        const mine = parsedUrl.searchParams.get('mine') === '1';
        const category = parsedUrl.searchParams.get('category') || '';
        const search = parsedUrl.searchParams.get('search') || '';
        const sort = parsedUrl.searchParams.get('sort') || 'popular';

        const list = await listServerTemplates({
          category,
          search,
          sort,
          authorId: mine ? actorId : '',
          publicOnly: !mine,
        });

        return sendJson(res, 200, {
          success: true,
          templates: list.map((t) => formatPublicTemplate(t, actorId)),
        });
      }

      if (req.method === 'POST' && pathname === '/api/server-builder/marketplace') {
        const rawActor = req.headers['x-actor-id'];
        const actorId = Array.isArray(rawActor) ? rawActor[0] : rawActor;
        if (!actorId || typeof actorId !== 'string') {
          return sendJson(res, 403, { error: 'İşlem aktörü (x-actor-id) doğrulanamadı.' });
        }

        const body = await parseBody(req);
        const { action = 'publish' } = body || {};

        if (action === 'like') {
          if (!body.templateId) return sendJson(res, 400, { error: 'templateId gerekli.' });
          const likeRes = await toggleServerTemplateLike(body.templateId, actorId);
          if (likeRes.notFound) return sendJson(res, 404, { error: 'Şablon bulunamadı.' });
          return sendJson(res, 200, likeRes);
        }

        if (action === 'import') {
          let tpl = null;
          if (body.templateId) tpl = await getServerTemplateById(body.templateId);
          else if (body.shareCode) tpl = await getServerTemplateByShareCode(body.shareCode);
          if (!tpl) return sendJson(res, 404, { error: 'Şablon bulunamadı.' });
          const updated = await incrementServerTemplateUses(tpl.id);
          return sendJson(res, 200, {
            success: true,
            template: formatPublicTemplate(updated || tpl, actorId),
          });
        }

        if (action === 'publish') {
          const { guildId, name, description, category, tags, isPublic = true, structure } = body;
          if (guildId) {
            const actorCtx = await verifyGuildActor(client, req, res, guildId);
            if (!actorCtx) return;
          }

          const validation = validateAndSanitizeServerStructure(structure, {
            allowAdministrator: false,
            stripDisallowedAdmin: true,
          });
          if (!validation.valid) {
            return sendJson(res, 400, { error: `Şablon yayınlanamadı: ${validation.error}` });
          }

          const portable = stripDiscordIdsFromStructure(validation.structure);

          const rawActorName = Array.isArray(req.headers['x-actor-name'])
            ? req.headers['x-actor-name'][0]
            : req.headers['x-actor-name'] || '';
          let actorName = '';
          try {
            actorName = rawActorName ? decodeURIComponent(rawActorName) : '';
          } catch {
            actorName = rawActorName;
          }

          const created = await createServerTemplate({
            guildId: guildId || null,
            authorId: actorId,
            authorName: actorName || 'Topluluk Mimarı',
            name: name || portable.structure.serverName,
            description: description || portable.structure.description || '',
            category: category || 'Topluluk',
            tags: Array.isArray(tags) ? tags : [],
            isPublic: Boolean(isPublic),
            structure: portable.structure,
          });

          logger.api(`AUDIT server-builder/marketplace-publish: actor=${actorId} code=${created.shareCode}`);
          return sendJson(res, 200, {
            success: true,
            template: formatPublicTemplate(created, actorId),
          });
        }

        return sendJson(res, 400, { error: 'Geçersiz marketplace aksiyonu.' });
      }

      if (req.method === 'DELETE' && pathname === '/api/server-builder/marketplace') {
        const rawActor = req.headers['x-actor-id'];
        const actorId = Array.isArray(rawActor) ? rawActor[0] : rawActor;
        if (!actorId || typeof actorId !== 'string') {
          return sendJson(res, 403, { error: 'İşlem aktörü (x-actor-id) doğrulanamadı.' });
        }

        const id = parsedUrl.searchParams.get('id');
        if (!id) return sendJson(res, 400, { error: 'id gerekli.' });

        const delRes = await deleteServerTemplate(id, actorId);
        if (delRes.notFound) return sendJson(res, 404, { error: 'Şablon bulunamadı.' });
        if (delRes.forbidden) return sendJson(res, 403, { error: 'Yalnızca kendi yayınladığınız şablonu silebilirsiniz.' });

        logger.api(`AUDIT server-builder/marketplace-delete: actor=${actorId} id=${id}`);
        return sendJson(res, 200, { success: true });
      }

      return sendJson(res, 404, { error: 'Endpoint bulunamadı.' });
    } catch (err) {
      if (err && err.statusCode === 413) {
        return sendJson(res, 413, { error: 'İstek gövdesi izin verilen boyutu aşıyor.' });
      }
      return sendSafeError(res, 'API Hatası', err, 'Sunucu hatası oluştu.', 500);
    }
  });

  server.listen(port, () => {
    logger.api(`Dashboard REST API sunucusu http://0.0.0.0:${port} adresinde aktif.`);
  });

  return server;
}

module.exports = {
  startApiServer,
};
