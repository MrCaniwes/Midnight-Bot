const crypto = require('node:crypto');
const logger = require('./logger');
const {
  DEFAULT_WELCOME_IMAGE_CONFIG,
  DEFAULT_LEAVE_IMAGE_CONFIG,
  normalizeImageConfig,
} = require('./welcomeCard');
let Pool = null;
try {
  Pool = require('pg').Pool;
} catch {
  // pg modülü yüklü değilse bellek içi fallback çalışır
}

let pool = null;
const memoryCache = new Map();
const welcomeMemoryCache = new Map();
const autoResponderMemoryCache = new Map();
const customSlashCommandMemoryCache = new Map();
const customMessageMemoryCache = new Map();
const modLogMemoryCache = new Map();
const registerMemoryCache = new Map();
const registerStaffMemoryCache = new Map();
const aiMemoryCache = new Map();
const userAiMemoryCache = new Map();
const tempVoiceSettingsCache = new Map();
const activeTempChannelsCache = new Map();
const inviteSettingsCache = new Map();
const inviteMembersCache = new Map();
const inviteStatsCache = new Map();
const mediaChannelsCache = new Map();
let tableInitPromise = null;

// ==========================================
// YÜKSEK TRAFİK / HOT-PATH TTL ÖNBELLEK KATMANI
// ==========================================
const HOT_CACHE_TTL_MS = Math.max(5000, Number(process.env.DB_HOT_CACHE_TTL_MS) || 60000);
const HOT_CACHE_MAX_ENTRIES = 5000;
const hotCache = new Map();

function getHotCache(key) {
  const entry = hotCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    hotCache.delete(key);
    return undefined;
  }
  return entry.value;
}

function setHotCache(key, value, ttlMs = HOT_CACHE_TTL_MS) {
  if (hotCache.size >= HOT_CACHE_MAX_ENTRIES && !hotCache.has(key)) {
    const oldestKey = hotCache.keys().next().value;
    if (oldestKey !== undefined) hotCache.delete(oldestKey);
  }
  hotCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function invalidateHotCache(key) {
  hotCache.delete(key);
}

function getPool() {
  if (pool) return pool;
  if (!Pool) return null;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.warn('⚠️ DATABASE_URL ortam değişkeni bulunamadı. Yerel bellek kullanılacak.');
    return null;
  }

  try {
    const maxConnections = Math.max(5, Math.min(100, Number(process.env.DB_POOL_MAX) || 25));
    pool = new Pool({
      connectionString,
      max: maxConnections,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      statement_timeout: 15000,
      query_timeout: 18000,
      lock_timeout: 5000,
      idle_in_transaction_session_timeout: 10000,
    });

    pool.on('error', (err) => {
      console.warn('⚠️ PostgreSQL havuz uyarısı:', err.message);
    });

    return pool;
  } catch (err) {
    console.warn('⚠️ PostgreSQL pool başlatılamadı:', err.message);
    return null;
  }
}

async function ensureTable(db) {
  if (!db) return;
  if (!tableInitPromise) {
    tableInitPromise = (async () => {
      try {
        await db.query(`
          CREATE TABLE IF NOT EXISTS "AutoRole" (
            "id" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "roleId" TEXT,
            "channelId" TEXT,
            "sendMessage" BOOLEAN NOT NULL DEFAULT false,
            "messageType" TEXT NOT NULL DEFAULT 'EMBED',
            "normalContent" TEXT,
            "embedTitle" TEXT,
            "embedDescription" TEXT,
            "embedColor" TEXT DEFAULT '#5865F2',
            "embedFooter" TEXT,
            "containerTitle" TEXT,
            "containerText" TEXT,
            "containerSubText" TEXT,
            "outsideText" TEXT,
            "hasButton" BOOLEAN NOT NULL DEFAULT true,
            "buttonType" TEXT NOT NULL DEFAULT 'ACTION',
            "buttonText" TEXT DEFAULT 'Aramıza Hoş Geldin!',
            "buttonEmoji" TEXT DEFAULT '👋',
            "buttonStyle" TEXT DEFAULT 'PRIMARY',
            "buttonUrl" TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // Eksik kolonlar varsa ekle
        const alterQueries = [
          'ALTER TABLE "AutoRole" ADD COLUMN IF NOT EXISTS "containerTitle" TEXT;',
          'ALTER TABLE "AutoRole" ADD COLUMN IF NOT EXISTS "containerText" TEXT;',
          'ALTER TABLE "AutoRole" ADD COLUMN IF NOT EXISTS "containerSubText" TEXT;',
          'ALTER TABLE "AutoRole" ADD COLUMN IF NOT EXISTS "outsideText" TEXT;',
          'ALTER TABLE "AutoRole" ADD COLUMN IF NOT EXISTS "hasButton" BOOLEAN NOT NULL DEFAULT true;',
          'ALTER TABLE "AutoRole" ADD COLUMN IF NOT EXISTS "buttonType" TEXT NOT NULL DEFAULT \'ACTION\';',
          'ALTER TABLE "AutoRole" ADD COLUMN IF NOT EXISTS "buttonUrl" TEXT;',
        ];

        for (const q of alterQueries) {
          await db.query(q).catch(() => {});
        }

        // WelcomeSettings tablosunu oluştur
        await db.query(`
          CREATE TABLE IF NOT EXISTS "WelcomeSettings" (
            "id" TEXT PRIMARY KEY,
            "welcomeEnabled" BOOLEAN NOT NULL DEFAULT false,
            "welcomeChannelId" TEXT,
            "welcomeMessageType" TEXT NOT NULL DEFAULT 'CONTAINER',
            "welcomeNormalContent" TEXT,
            "welcomeEmbedTitle" TEXT,
            "welcomeEmbedDescription" TEXT,
            "welcomeEmbedColor" TEXT DEFAULT '#10B981',
            "welcomeEmbedFooter" TEXT,
            "welcomeContainerTitle" TEXT,
            "welcomeContainerText" TEXT,
            "welcomeContainerSubText" TEXT,
            "welcomeOutsideText" TEXT,
            "welcomeHasButton" BOOLEAN NOT NULL DEFAULT true,
            "welcomeButtonType" TEXT NOT NULL DEFAULT 'ACTION',
            "welcomeButtonText" TEXT DEFAULT 'Aramıza Hoş Geldin!',
            "welcomeButtonEmoji" TEXT DEFAULT '👋',
            "welcomeButtonStyle" TEXT DEFAULT 'SUCCESS',
            "welcomeButtonUrl" TEXT,

            "leaveEnabled" BOOLEAN NOT NULL DEFAULT false,
            "leaveChannelId" TEXT,
            "leaveMessageType" TEXT NOT NULL DEFAULT 'CONTAINER',
            "leaveNormalContent" TEXT,
            "leaveEmbedTitle" TEXT,
            "leaveEmbedDescription" TEXT,
            "leaveEmbedColor" TEXT DEFAULT '#EF4444',
            "leaveEmbedFooter" TEXT,
            "leaveContainerTitle" TEXT,
            "leaveContainerText" TEXT,
            "leaveContainerSubText" TEXT,
            "leaveOutsideText" TEXT,
            "leaveHasButton" BOOLEAN NOT NULL DEFAULT false,
            "leaveButtonType" TEXT NOT NULL DEFAULT 'ACTION',
            "leaveButtonText" TEXT DEFAULT 'Görüşmek Üzere',
            "leaveButtonEmoji" TEXT DEFAULT '👋',
            "leaveButtonStyle" TEXT DEFAULT 'SECONDARY',
            "leaveButtonUrl" TEXT,
            "welcomeImageConfig" JSONB,
            "leaveImageConfig" JSONB,

            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          ALTER TABLE "WelcomeSettings" ADD COLUMN IF NOT EXISTS "welcomeImageConfig" JSONB;
          ALTER TABLE "WelcomeSettings" ADD COLUMN IF NOT EXISTS "leaveImageConfig" JSONB;
        `);

        // CustomSlashCommand tablosunu oluştur
        await db.query(`
          CREATE TABLE IF NOT EXISTS "CustomSlashCommand" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "name" TEXT NOT NULL,
            "description" TEXT NOT NULL DEFAULT 'Özel sunucu komutu',
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "ephemeral" BOOLEAN NOT NULL DEFAULT false,
            "messageType" TEXT NOT NULL DEFAULT 'EMBED',
            "normalContent" TEXT DEFAULT '',
            "embedTitle" TEXT DEFAULT '',
            "embedDescription" TEXT DEFAULT '',
            "embedColor" TEXT DEFAULT '#5865F2',
            "embedFooter" TEXT DEFAULT '',
            "containerTitle" TEXT DEFAULT '',
            "containerText" TEXT DEFAULT '',
            "containerSubText" TEXT DEFAULT '',
            "allowedRoleIds" TEXT DEFAULT '',
            "cooldownSeconds" INTEGER NOT NULL DEFAULT 0,
            "options" JSONB NOT NULL DEFAULT '[]'::jsonb,
            "allowedChannelIds" TEXT DEFAULT '',
            "embedImage" TEXT DEFAULT '',
            "embedThumbnail" TEXT DEFAULT '',
            "buttonLabel" TEXT DEFAULT '',
            "buttonUrl" TEXT DEFAULT '',
            "autoReactions" TEXT DEFAULT '',
            "actionType" TEXT NOT NULL DEFAULT 'NONE',
            "actionRoleId" TEXT DEFAULT '',
            "sendDm" BOOLEAN NOT NULL DEFAULT false,
            "randomReplies" BOOLEAN NOT NULL DEFAULT false,
            "scriptCode" TEXT DEFAULT '',
            "triggerType" TEXT NOT NULL DEFAULT 'SLASH',
            "triggerValue" TEXT DEFAULT '',
            "targetChannelId" TEXT DEFAULT '',
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // CustomGuildVar tablosunu oluştur (Özel Komut / BDFD Değişken Veritabanı)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "CustomGuildVar" (
            "guildId" TEXT NOT NULL,
            "scope" TEXT NOT NULL DEFAULT 'USER',
            "targetId" TEXT NOT NULL DEFAULT '',
            "varKey" TEXT NOT NULL,
            "value" TEXT NOT NULL DEFAULT '0',
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY ("guildId", "scope", "targetId", "varKey")
          );
        `);

        const customCmdAlterQueries = [
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "options" JSONB NOT NULL DEFAULT \'[]\'::jsonb;',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "allowedChannelIds" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "embedImage" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "embedThumbnail" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "buttonLabel" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "buttonUrl" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "autoReactions" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "actionType" TEXT NOT NULL DEFAULT \'NONE\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "actionRoleId" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "sendDm" BOOLEAN NOT NULL DEFAULT false;',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "randomReplies" BOOLEAN NOT NULL DEFAULT false;',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "scriptCode" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "triggerType" TEXT NOT NULL DEFAULT \'SLASH\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "triggerValue" TEXT DEFAULT \'\';',
          'ALTER TABLE "CustomSlashCommand" ADD COLUMN IF NOT EXISTS "targetChannelId" TEXT DEFAULT \'\';',
        ];
        for (const q of customCmdAlterQueries) {
          await db.query(q).catch(() => {});
        }

        // AutoResponder tablosunu oluştur
        await db.query(`
          CREATE TABLE IF NOT EXISTS "AutoResponder" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "trigger" TEXT NOT NULL,
            "matchType" TEXT NOT NULL DEFAULT 'EXACT',
            "caseSensitive" BOOLEAN NOT NULL DEFAULT false,
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "channelScope" TEXT NOT NULL DEFAULT 'ALL',
            "channelIds" TEXT DEFAULT '',
            "replyType" TEXT NOT NULL DEFAULT 'REPLY',
            "messageType" TEXT NOT NULL DEFAULT 'NORMAL',
            "normalContent" TEXT,
            "embedTitle" TEXT,
            "embedDescription" TEXT,
            "embedColor" TEXT DEFAULT '#5865F2',
            "embedFooter" TEXT,
            "containerTitle" TEXT,
            "containerText" TEXT,
            "containerSubText" TEXT,
            "hasButton" BOOLEAN NOT NULL DEFAULT false,
            "buttonType" TEXT NOT NULL DEFAULT 'ACTION',
            "buttonText" TEXT DEFAULT 'Bilgi',
            "buttonEmoji" TEXT DEFAULT 'ℹ️',
            "buttonStyle" TEXT DEFAULT 'PRIMARY',
            "buttonUrl" TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // CustomMessage tablosunu oluştur
        await db.query(`
          CREATE TABLE IF NOT EXISTS "CustomMessage" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "channelId" TEXT NOT NULL,
            "messageId" TEXT NOT NULL,
            "name" TEXT DEFAULT 'Yeni Mesaj',
            "messageType" TEXT NOT NULL DEFAULT 'CONTAINER',
            "normalContent" TEXT,
            "embedTitle" TEXT,
            "embedDescription" TEXT,
            "embedColor" TEXT DEFAULT '#5865F2',
            "embedAuthor" TEXT,
            "embedFooter" TEXT,
            "embedImage" TEXT,
            "embedThumbnail" TEXT,
            "containerTitle" TEXT,
            "containerText" TEXT,
            "containerSubText" TEXT,
            "containerColor" TEXT DEFAULT '#5865F2',
            "hasButton" BOOLEAN NOT NULL DEFAULT false,
            "buttonType" TEXT NOT NULL DEFAULT 'LINK',
            "buttonText" TEXT DEFAULT 'Bağlantı',
            "buttonEmoji" TEXT DEFAULT '🔗',
            "buttonStyle" TEXT DEFAULT 'PRIMARY',
            "buttonUrl" TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // ModLogSettings tablosunu oluştur
        await db.query(`
          CREATE TABLE IF NOT EXISTS "ModLogSettings" (
            "id" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "channelId" TEXT,
            "messageType" TEXT NOT NULL DEFAULT 'CONTAINER',
            "logMessageDelete" BOOLEAN NOT NULL DEFAULT true,
            "logMessageEdit" BOOLEAN NOT NULL DEFAULT true,
            "logMemberJoin" BOOLEAN NOT NULL DEFAULT true,
            "logMemberLeave" BOOLEAN NOT NULL DEFAULT true,
            "logMemberUpdate" BOOLEAN NOT NULL DEFAULT true,
            "logRoleEvents" BOOLEAN NOT NULL DEFAULT true,
            "logChannelEvents" BOOLEAN NOT NULL DEFAULT true,
            "logVoiceEvents" BOOLEAN NOT NULL DEFAULT true,
            "logModEvents" BOOLEAN NOT NULL DEFAULT true,
            "logEmojiEvents" BOOLEAN NOT NULL DEFAULT false,
            "ignoredChannels" TEXT DEFAULT '',
            "ignoreBots" BOOLEAN NOT NULL DEFAULT true,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // RegisterSettings ve RegisterStaffStat tabloları
        await db.query(`
          CREATE TABLE IF NOT EXISTS "RegisterSettings" (
            "id" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "registerChannelId" TEXT,
            "chatChannelId" TEXT,
            "staffRoleId" TEXT,
            "unregisteredRoleId" TEXT,
            "genderMode" BOOLEAN NOT NULL DEFAULT true,
            "maleRoleId" TEXT,
            "femaleRoleId" TEXT,
            "registeredRoleId" TEXT,
            "autoRename" BOOLEAN NOT NULL DEFAULT true,
            "nameFormat" TEXT NOT NULL DEFAULT '{isim} | {yaş}',
            "ageRequired" BOOLEAN NOT NULL DEFAULT false,
            "welcomePingText" TEXT DEFAULT '{yetkilirol}, {kullanıcı} sunucuya giriş yaptı.',
            "welcomeTitle" TEXT DEFAULT '👋 Yeni Bir Kullanıcı Katıldı, {kullanıcıadı}!',
            "welcomeSubtitle" TEXT DEFAULT '{sunucuadı}',
            "welcomeDescription" TEXT DEFAULT '{sunucuadı} sunucumuza hoş geldin **{kullanıcıadı}**!\nSeninle birlikte **{üyesayısı}** kişiyiz. Kayıt olmak için {yetkilirol} rolündeki yetkililerimizi beklemen yeterlidir.',
            "welcomeColor" TEXT DEFAULT '#3B82F6',
            "welcomeFooter" TEXT DEFAULT 'Midnight Kayıt Sistemi',
            "successTitle" TEXT DEFAULT 'Kayıt Yapıldı!',
            "successColor" TEXT DEFAULT '#10B981',
            "chatWelcomeTitle" TEXT DEFAULT 'Kayıt Yapıldı!',
            "chatWelcomeText" TEXT DEFAULT '{kullanıcı} aramıza {roller} rolleriyle katıldı.\n\n• **Kaydı Gerçekleştiren Yetkili:** {yetkili}\n• **Aramıza Hoş Geldin:** {kullanıcı}',
            "chatWelcomeColor" TEXT DEFAULT '#8B5CF6',
            "chatWelcomeFooter" TEXT DEFAULT 'Midnight Kayıt Sistemi',
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        await db.query(`
          CREATE TABLE IF NOT EXISTS "RegisterStaffStat" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "staffId" TEXT NOT NULL,
            "maleCount" INTEGER NOT NULL DEFAULT 0,
            "femaleCount" INTEGER NOT NULL DEFAULT 0,
            "normalCount" INTEGER NOT NULL DEFAULT 0,
            "totalCount" INTEGER NOT NULL DEFAULT 0,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "RegisterStaffStat_unique" UNIQUE ("guildId", "staffId")
          );
        `);

        // ClanTagSettings tablosu
        await db.query(`
          CREATE TABLE IF NOT EXISTS "ClanTagSettings" (
            "id" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "roleId" TEXT,
            "logChannelId" TEXT,
            "tagText" TEXT DEFAULT '',
            "checkClanTag" BOOLEAN NOT NULL DEFAULT true,
            "checkNameTag" BOOLEAN NOT NULL DEFAULT false,
            "messageType" TEXT DEFAULT 'CONTAINER',
            "addMessageTitle" TEXT DEFAULT '🎗️ Sunucu Etiketi Alındı!',
            "addMessageDesc" TEXT DEFAULT '<kullanıcı> sunucu etiketimizi profiline eklediği için yetkilendirildi.',
            "removeMessageTitle" TEXT DEFAULT '🎗️ Sunucu Etiketi Çıkarıldı',
            "removeMessageDesc" TEXT DEFAULT '<kullanıcı> sunucu etiketini profilinden çıkardığı için yetkileri alındı.',
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // ButtonRolePanel tablosu (Normal Toggle & Modallı Özel Rol)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "ButtonRolePanel" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "name" TEXT NOT NULL DEFAULT 'Rol Alma Paneli',
            "title" TEXT NOT NULL DEFAULT 'Rol Alma Paneli',
            "description" TEXT DEFAULT 'Aşağıdaki butonları kullanarak rol alabilirsiniz.',
            "mode" TEXT NOT NULL DEFAULT 'TOGGLE',
            "messageType" TEXT NOT NULL DEFAULT 'CONTAINER',
            "accentColor" TEXT DEFAULT '#5865F2',
            "channelId" TEXT,
            "messageId" TEXT,
            "buttons" JSONB DEFAULT '[]',
            "buttonLabel" TEXT DEFAULT '🏆 Özel Rolünü Ayarla',
            "buttonEmoji" TEXT DEFAULT '🏆',
            "buttonStyle" TEXT DEFAULT 'SUCCESS',
            "modalTitle" TEXT DEFAULT 'Özel Rol Ayarları',
            "requiredRoleId" TEXT,
            "baseRoleId" TEXT,
            "allowGradient" BOOLEAN NOT NULL DEFAULT true,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // UserCustomRole tablosu (Kullanıcıların modal ile oluşturduğu özel roller)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "UserCustomRole" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "panelId" TEXT NOT NULL,
            "roleId" TEXT NOT NULL,
            "roleName" TEXT,
            "primaryColor" TEXT,
            "secondaryColor" TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "UserCustomRole_guild_user_panel_key" UNIQUE ("guildId", "userId", "panelId")
          );
        `);

        // TicketSettings tablosu
        await db.query(`
          CREATE TABLE IF NOT EXISTS "TicketSettings" (
            "id" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "panelChannelId" TEXT,
            "panelMessageId" TEXT,
            "logChannelId" TEXT,
            "defaultStaffRoleId" TEXT,
            "defaultCategoryId" TEXT,
            "panelTitle" TEXT DEFAULT '🎫 Destek & Talep Sistemi',
            "panelDescription" TEXT DEFAULT 'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.\nYetkili ekibimiz en kısa sürede size yardımcı olacaktır.',
            "panelColor" TEXT DEFAULT '#5865F2',
            "messageType" TEXT DEFAULT 'CONTAINER',
            "menuPlaceholder" TEXT DEFAULT '📂 Bir destek kategorisi seçin...',
            "maxOpenTickets" INTEGER NOT NULL DEFAULT 1,
            "ticketCounter" INTEGER NOT NULL DEFAULT 0,
            "categories" JSONB DEFAULT '[]',
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // TicketCase tablosu
        await db.query(`
          CREATE TABLE IF NOT EXISTS "TicketCase" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "channelId" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "categoryId" TEXT,
            "categoryName" TEXT,
            "ticketNumber" INTEGER NOT NULL,
            "status" TEXT NOT NULL DEFAULT 'OPEN',
            "closedBy" TEXT,
            "closedAt" TIMESTAMP(3),
            "transcriptUrl" TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // GuardSettings tablosu (Anti-Raid & Koruma)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "GuardSettings" (
            "id" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "logChannelId" TEXT,
            "jailRoleId" TEXT,
            "exemptRoleIds" TEXT DEFAULT '',
            "exemptChannelIds" TEXT DEFAULT '',
            "honeypotEnabled" BOOLEAN NOT NULL DEFAULT false,
            "honeypotChannelId" TEXT,
            "honeypotAction" TEXT DEFAULT 'JAIL',
            "antiSpamEnabled" BOOLEAN NOT NULL DEFAULT false,
            "spamThreshold" INTEGER DEFAULT 5,
            "spamAction" TEXT DEFAULT 'TIMEOUT',
            "antiProfanityEnabled" BOOLEAN NOT NULL DEFAULT false,
            "customBlacklistWords" TEXT DEFAULT '',
            "antiCapsEnabled" BOOLEAN NOT NULL DEFAULT false,
            "capsPercentage" INTEGER DEFAULT 70,
            "fakeAccountEnabled" BOOLEAN NOT NULL DEFAULT false,
            "minAccountAgeDays" INTEGER DEFAULT 7,
            "fakeAccountAction" TEXT DEFAULT 'JAIL',
            "rateLimitEnabled" BOOLEAN NOT NULL DEFAULT false,
            "maxChannelDeletes" INTEGER DEFAULT 3,
            "maxRoleDeletes" INTEGER DEFAULT 3,
            "maxBans" INTEGER DEFAULT 5,
            "rateLimitAction" TEXT DEFAULT 'STRIP_ROLES',
            "antiLinkEnabled" BOOLEAN NOT NULL DEFAULT false,
            "blockInvites" BOOLEAN NOT NULL DEFAULT true,
            "blockAllLinks" BOOLEAN NOT NULL DEFAULT false,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        
        // EconomySettings tablosu
        await db.query(`
          CREATE TABLE IF NOT EXISTS "EconomySettings" (
            "id" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "currencyName" TEXT NOT NULL DEFAULT 'Midnight Coin',
            "currencyEmoji" TEXT NOT NULL DEFAULT '🪙',
            "startBalance" INTEGER NOT NULL DEFAULT 1000,
            "dailyAmount" INTEGER NOT NULL DEFAULT 1000,
            "dailyCooldownHours" INTEGER NOT NULL DEFAULT 24,
            "workCooldownMinutes" INTEGER NOT NULL DEFAULT 10,
            "workMin" INTEGER NOT NULL DEFAULT 250,
            "workMax" INTEGER NOT NULL DEFAULT 750,
            "maxGambleBet" INTEGER NOT NULL DEFAULT 100000,
            "jobs" JSONB DEFAULT '[]'::jsonb,
            "rings" JSONB DEFAULT '[]'::jsonb,
            "investments" JSONB DEFAULT '[]'::jsonb,
            "roles" JSONB DEFAULT '[]'::jsonb,
            "charms" JSONB DEFAULT '[]'::jsonb,
            "games" JSONB DEFAULT '[]'::jsonb,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);
        await db.query(`ALTER TABLE "EconomySettings" ADD COLUMN IF NOT EXISTS "games" JSONB DEFAULT '[]'::jsonb;`);

        // UserEconomy tablosu
        await db.query(`
          CREATE TABLE IF NOT EXISTS "UserEconomy" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "wallet" BIGINT NOT NULL DEFAULT 1000,
            "bank" BIGINT NOT NULL DEFAULT 0,
            "jobId" TEXT DEFAULT 'issiz',
            "inventory" JSONB DEFAULT '[]'::jsonb,
            "marriedTo" TEXT,
            "ringId" TEXT,
            "marriageDate" TIMESTAMP(3),
            "lastDaily" TIMESTAMP(3),
            "lastWork" TIMESTAMP(3),
            "lastPassiveCollect" TIMESTAMP(3),
            "kaderPoints" INTEGER DEFAULT 0,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "UserEconomy_guild_user_unique" UNIQUE ("guildId", "userId")
          );
          CREATE INDEX IF NOT EXISTS "UserEconomy_guild_wallet_idx" ON "UserEconomy" ("guildId", "wallet" DESC);
        `);

        // ScheduledMessage tablosu
        await db.query(`
          CREATE TABLE IF NOT EXISTS "ScheduledMessage" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "name" TEXT NOT NULL,
            "channelId" TEXT NOT NULL,
            "mode" TEXT NOT NULL DEFAULT 'INTERVAL',
            "intervalMinutes" INTEGER NOT NULL DEFAULT 120,
            "dailyTime" TEXT DEFAULT '20:00',
            "content" TEXT DEFAULT '',
            "pool" JSONB DEFAULT '[]'::jsonb,
            "lastPoolIndex" INTEGER NOT NULL DEFAULT -1,
            "isEmbed" BOOLEAN NOT NULL DEFAULT false,
            "embedTitle" TEXT DEFAULT '',
            "embedColor" TEXT DEFAULT '#5865F2',
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "lastSentAt" TIMESTAMP(3),
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "ScheduledMessage_guildId_idx" ON "ScheduledMessage" ("guildId");
        `);

        // LevelSettings tablosu
        await db.query(`
          CREATE TABLE IF NOT EXISTS "LevelSettings" (
            "guildId" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "minXp" INTEGER NOT NULL DEFAULT 15,
            "maxXp" INTEGER NOT NULL DEFAULT 25,
            "cooldownSeconds" INTEGER NOT NULL DEFAULT 60,
            "voiceXpEnabled" BOOLEAN NOT NULL DEFAULT true,
            "voiceXpPerMinute" INTEGER NOT NULL DEFAULT 10,
            "channelType" TEXT NOT NULL DEFAULT 'CURRENT',
            "logChannelId" TEXT,
            "messageType" TEXT NOT NULL DEFAULT 'CONTAINER',
            "levelUpMessage" TEXT NOT NULL DEFAULT 'Tebrikler <kullanıcı>! Seviye atladın ve Seviye **<seviye>** oldun! 🎉',
            "rewards" JSONB DEFAULT '[]'::jsonb,
            "ignoredChannelIds" JSONB DEFAULT '[]'::jsonb,
            "ignoredRoleIds" JSONB DEFAULT '[]'::jsonb,
            "boosterMultiplier" NUMERIC NOT NULL DEFAULT 1.5,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // UserLevel tablosu
        await db.query(`
          CREATE TABLE IF NOT EXISTS "UserLevel" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "xp" BIGINT NOT NULL DEFAULT 0,
            "level" INTEGER NOT NULL DEFAULT 0,
            "totalMessages" INTEGER NOT NULL DEFAULT 0,
            "voiceMinutes" INTEGER NOT NULL DEFAULT 0,
            "lastMessageAt" TIMESTAMP(3),
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "UserLevel_guild_user_unique" UNIQUE ("guildId", "userId")
          );
          CREATE INDEX IF NOT EXISTS "UserLevel_guild_xp_idx" ON "UserLevel" ("guildId", "xp" DESC);
        `);

        // AiSettings tablosu (Midnight AI)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "AiSettings" (
            "guildId" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "channelId" TEXT,
            "mentionEnabled" BOOLEAN NOT NULL DEFAULT true,
            "replyEnabled" BOOLEAN NOT NULL DEFAULT true,
            "model" TEXT NOT NULL DEFAULT 'gemini/gemini-3.5-flash-lite',
            "systemPrompt" TEXT NOT NULL DEFAULT 'Sen Midnight Bot''sun; samimi, hafif esprili, gece kuşu ve zeki bir Discord asistanısın. Cevapların kısa, öz, doğrudan ve Discord markdown biçimlendirmesine uygun olsun. Gereksiz uzun açıklamalardan kaçın.',
            "maxTokens" INTEGER NOT NULL DEFAULT 300,
            "cooldownSeconds" INTEGER NOT NULL DEFAULT 3,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // RevokedSession tablosu (Kalıcı Oturum İptali)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "RevokedSession" (
            "jti" TEXT PRIMARY KEY,
            "expiresAt" TIMESTAMP(3) NOT NULL,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "RevokedSession_expiresAt_idx" ON "RevokedSession" ("expiresAt");
        `);

        // UserAiMemory tablosu (Kişiye Özel Hafıza & Karakter Notları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "UserAiMemory" (
            "guildId" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "username" TEXT NOT NULL DEFAULT '',
            "relationship" TEXT NOT NULL DEFAULT 'neutral',
            "personalityNotes" TEXT NOT NULL DEFAULT '',
            "interactionCount" INTEGER NOT NULL DEFAULT 1,
            "lastMessageSnippet" TEXT,
            "lastSpokenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY ("guildId", "userId")
          );
          CREATE INDEX IF NOT EXISTS "idx_user_ai_memory_guild" ON "UserAiMemory" ("guildId");
        `);

        // TempVoiceSettings (Geçici Ses Odası Ayarları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "TempVoiceSettings" (
            "guildId" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "creatorChannelId" TEXT,
            "categoryId" TEXT,
            "defaultName" TEXT NOT NULL DEFAULT '{user} Odası',
            "defaultUserLimit" INTEGER NOT NULL DEFAULT 0,
            "panelEnabled" BOOLEAN NOT NULL DEFAULT true,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // ActiveTempChannel (Şu an aktif olan geçici ses odaları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "ActiveTempChannel" (
            "channelId" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "ownerId" TEXT NOT NULL,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_active_temp_guild" ON "ActiveTempChannel" ("guildId");
        `);

        // InviteSettings (Davet Takip Sistemi Ayarları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "InviteSettings" (
            "guildId" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "channelId" TEXT,
            "leaveChannelId" TEXT,
            "fakeThresholdDays" INTEGER NOT NULL DEFAULT 7,
            "messageType" TEXT NOT NULL DEFAULT 'EMBED',
            "welcomeMessage" TEXT NOT NULL DEFAULT '🎉 {user} sunucuya katıldı! Davet eden: {inviter} (**{total}** davet)',
            "leaveMessage" TEXT NOT NULL DEFAULT '📤 {user} aramızdan ayrıldı. Davet eden: {inviter} (Kalan: **{total}** davet)',
            "vanityMessage" TEXT NOT NULL DEFAULT '🎉 {user} sunucuya **Özel URL (Vanity)** ile katıldı!',
            "directMessage" TEXT NOT NULL DEFAULT '🎉 {user} sunucuya doğrudan veya bot ile katıldı!',
            "embedTitle" TEXT NOT NULL DEFAULT '📥 Yeni Üye Katıldı!',
            "embedColor" TEXT NOT NULL DEFAULT '#5865F2',
            "rewards" JSONB DEFAULT '[]'::jsonb,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // InviteMember (Hangi üyeyi kimin davet ettiği)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "InviteMember" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "memberId" TEXT NOT NULL,
            "inviterId" TEXT,
            "code" TEXT,
            "isFake" BOOLEAN NOT NULL DEFAULT false,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_invite_member_guild" ON "InviteMember" ("guildId");
          CREATE INDEX IF NOT EXISTS "idx_invite_member_inviter" ON "InviteMember" ("guildId", "inviterId");
        `);

        // InviteStats (Kullanıcı davet istatistikleri)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "InviteStats" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "regular" INTEGER NOT NULL DEFAULT 0,
            "fake" INTEGER NOT NULL DEFAULT 0,
            "left" INTEGER NOT NULL DEFAULT 0,
            "bonus" INTEGER NOT NULL DEFAULT 0,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_invite_stats_guild" ON "InviteStats" ("guildId");
        `);

        // MediaChannel (Sadece Medya / Video Kanalları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "MediaChannel" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "channelId" TEXT NOT NULL,
            "allowedType" TEXT NOT NULL DEFAULT 'ALL_MEDIA',
            "allowLinks" BOOLEAN NOT NULL DEFAULT true,
            "deleteWarningSeconds" INTEGER NOT NULL DEFAULT 5,
            "autoThread" BOOLEAN NOT NULL DEFAULT false,
            "autoReactions" TEXT DEFAULT '👍,❤️',
            "exemptRoleIds" TEXT DEFAULT '',
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_media_channel_guild" ON "MediaChannel" ("guildId");
        `);

        // Giveaway (Çekiliş Sistemi)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "Giveaway" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "channelId" TEXT NOT NULL,
            "messageId" TEXT,
            "prize" TEXT NOT NULL,
            "description" TEXT DEFAULT '',
            "winnerCount" INTEGER NOT NULL DEFAULT 1,
            "endAt" TIMESTAMP(3) NOT NULL,
            "status" TEXT NOT NULL DEFAULT 'ACTIVE',
            "hostUserId" TEXT,
            "requiredRoleId" TEXT,
            "minLevel" INTEGER NOT NULL DEFAULT 0,
            "entryCost" INTEGER NOT NULL DEFAULT 0,
            "entries" JSONB DEFAULT '[]'::jsonb,
            "winners" JSONB DEFAULT '[]'::jsonb,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_giveaway_guild" ON "Giveaway" ("guildId");
          CREATE INDEX IF NOT EXISTS "idx_giveaway_status_end" ON "Giveaway" ("status", "endAt");
        `);

        // StreamNotification (Canlı Yayın & Video Bildirimleri)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "StreamNotification" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "channelId" TEXT NOT NULL,
            "platform" TEXT NOT NULL,
            "username" TEXT NOT NULL,
            "displayName" TEXT DEFAULT '',
            "mentionRoleId" TEXT DEFAULT '',
            "customMessage" TEXT DEFAULT '🔴 **{yayinci}** şu an **{platform}** üzerinde yayında! Kaçırma!',
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "isLive" BOOLEAN NOT NULL DEFAULT false,
            "lastNotifiedId" TEXT,
            "lastCheckedAt" TIMESTAMP(3),
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_stream_notif_guild" ON "StreamNotification" ("guildId");
          CREATE INDEX IF NOT EXISTS "idx_stream_notif_enabled" ON "StreamNotification" ("enabled");
        `);

        // BirthdaySettings (Doğum Günü Sistemi Ayarları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "BirthdaySettings" (
            "guildId" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "channelId" TEXT DEFAULT '',
            "roleId" TEXT DEFAULT '',
            "announceHour" INTEGER NOT NULL DEFAULT 9,
            "rewardCoins" INTEGER NOT NULL DEFAULT 500,
            "embedColor" TEXT NOT NULL DEFAULT '#EC4899',
            "messageTemplate" TEXT NOT NULL DEFAULT '🎂 Mutlu yıllar {user}! Bugün senin günün, iyi ki aramızdasın! 🎉',
            "mentionEveryone" BOOLEAN NOT NULL DEFAULT false,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // UserBirthday (Üye Doğum Günleri)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "UserBirthday" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "username" TEXT DEFAULT '',
            "day" INTEGER NOT NULL,
            "month" INTEGER NOT NULL,
            "year" INTEGER,
            "lastCelebratedYear" INTEGER NOT NULL DEFAULT 0,
            "roleAssignedAt" TIMESTAMP(3),
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "UserBirthday_guild_user_unique" UNIQUE ("guildId", "userId")
          );
          CREATE INDEX IF NOT EXISTS "idx_user_birthday_guild_date" ON "UserBirthday" ("guildId", "month", "day");
        `);

        // WarningSettings (Uyarı & Sicil Sistemi Ayarları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "WarningSettings" (
            "guildId" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT true,
            "logChannelId" TEXT DEFAULT '',
            "jailRoleId" TEXT DEFAULT '',
            "dmNotify" BOOLEAN NOT NULL DEFAULT true,
            "rules" JSONB DEFAULT '[{"threshold":3,"action":"TIMEOUT","durationMinutes":60},{"threshold":5,"action":"JAIL","durationMinutes":0}]'::jsonb,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // UserWarning (Üye Uyarı & Sicil Kayıtları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "UserWarning" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "userId" TEXT NOT NULL,
            "username" TEXT DEFAULT '',
            "moderatorId" TEXT NOT NULL,
            "moderatorName" TEXT DEFAULT '',
            "reason" TEXT NOT NULL,
            "active" BOOLEAN NOT NULL DEFAULT true,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_user_warning_guild_user" ON "UserWarning" ("guildId", "userId");
          CREATE INDEX IF NOT EXISTS "idx_user_warning_guild_created" ON "UserWarning" ("guildId", "createdAt" DESC);
        `);

        // ServerBackup (Sunucu Mimarisi Yedekleri)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "ServerBackup" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "name" TEXT NOT NULL,
            "description" TEXT DEFAULT '',
            "createdById" TEXT NOT NULL,
            "createdByName" TEXT DEFAULT '',
            "roleCount" INTEGER NOT NULL DEFAULT 0,
            "categoryCount" INTEGER NOT NULL DEFAULT 0,
            "channelCount" INTEGER NOT NULL DEFAULT 0,
            "structure" JSONB NOT NULL,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_server_backup_guild_created" ON "ServerBackup" ("guildId", "createdAt" DESC);
        `);

        // ServerTemplate (Paylaşılan Şablon Marketplace)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "ServerTemplate" (
            "id" TEXT PRIMARY KEY,
            "shareCode" TEXT NOT NULL UNIQUE,
            "guildId" TEXT,
            "authorId" TEXT NOT NULL,
            "authorName" TEXT DEFAULT '',
            "name" TEXT NOT NULL,
            "description" TEXT DEFAULT '',
            "category" TEXT NOT NULL DEFAULT 'Topluluk',
            "tags" JSONB DEFAULT '[]'::jsonb,
            "isPublic" BOOLEAN NOT NULL DEFAULT true,
            "roleCount" INTEGER NOT NULL DEFAULT 0,
            "categoryCount" INTEGER NOT NULL DEFAULT 0,
            "channelCount" INTEGER NOT NULL DEFAULT 0,
            "usesCount" INTEGER NOT NULL DEFAULT 0,
            "likesCount" INTEGER NOT NULL DEFAULT 0,
            "likedBy" JSONB DEFAULT '[]'::jsonb,
            "structure" JSONB NOT NULL,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_server_template_public" ON "ServerTemplate" ("isPublic", "usesCount" DESC);
          CREATE INDEX IF NOT EXISTS "idx_server_template_category" ON "ServerTemplate" ("category");
          CREATE INDEX IF NOT EXISTS "idx_server_template_author" ON "ServerTemplate" ("authorId");
        `);

        // MiniGameSettings (Kelime Oyunu & BOM Oyunu Ayarları)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "MiniGameSettings" (
            "guildId" TEXT PRIMARY KEY,
            "wordEnabled" BOOLEAN NOT NULL DEFAULT false,
            "wordChannelId" TEXT DEFAULT '',
            "wordAllowSelfPlay" BOOLEAN NOT NULL DEFAULT false,
            "wordTdkCheck" BOOLEAN NOT NULL DEFAULT true,
            "wordResetOnMistake" BOOLEAN NOT NULL DEFAULT false,
            "wordRewardCoins" INTEGER NOT NULL DEFAULT 0,
            "wordCurrentWord" TEXT DEFAULT '',
            "wordCurrentLetter" TEXT DEFAULT '',
            "wordLastUserId" TEXT DEFAULT '',
            "wordStreak" INTEGER NOT NULL DEFAULT 0,
            "wordHighScore" INTEGER NOT NULL DEFAULT 0,
            "wordUsedWords" JSONB DEFAULT '[]'::jsonb,
            "bomEnabled" BOOLEAN NOT NULL DEFAULT false,
            "bomChannelId" TEXT DEFAULT '',
            "bomNumber" INTEGER NOT NULL DEFAULT 5,
            "bomIncludeDigit" BOOLEAN NOT NULL DEFAULT false,
            "bomAllowSelfPlay" BOOLEAN NOT NULL DEFAULT false,
            "bomResetOnMistake" BOOLEAN NOT NULL DEFAULT true,
            "bomRewardCoins" INTEGER NOT NULL DEFAULT 0,
            "bomCurrentNumber" INTEGER NOT NULL DEFAULT 0,
            "bomLastUserId" TEXT DEFAULT '',
            "bomHighScore" INTEGER NOT NULL DEFAULT 0,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // GuildDailyStat (Günlük Aktivite & Büyüme Analitiği)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "GuildDailyStat" (
            "guildId" TEXT NOT NULL,
            "date" TEXT NOT NULL,
            "messages" INTEGER NOT NULL DEFAULT 0,
            "voiceMinutes" INTEGER NOT NULL DEFAULT 0,
            "joins" INTEGER NOT NULL DEFAULT 0,
            "leaves" INTEGER NOT NULL DEFAULT 0,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY ("guildId", "date")
          );
          CREATE INDEX IF NOT EXISTS "idx_guild_daily_stat_guild_date" ON "GuildDailyStat" ("guildId", "date" DESC);
        `);

        // ReactionRolePanel (Emoji Rol Panelleri)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "ReactionRolePanel" (
            "id" TEXT PRIMARY KEY,
            "guildId" TEXT NOT NULL,
            "name" TEXT NOT NULL DEFAULT 'Emoji Rol Paneli',
            "title" TEXT NOT NULL DEFAULT 'Emoji Rol Paneli',
            "description" TEXT DEFAULT 'Aşağıdaki tepkilere tıklayarak rol alabilirsiniz.',
            "messageType" TEXT NOT NULL DEFAULT 'EMBED',
            "accentColor" TEXT DEFAULT '#5865F2',
            "channelId" TEXT DEFAULT '',
            "messageId" TEXT DEFAULT '',
            "existingMessage" BOOLEAN NOT NULL DEFAULT false,
            "uniqueMode" BOOLEAN NOT NULL DEFAULT false,
            "reactions" JSONB DEFAULT '[]'::jsonb,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "idx_reaction_role_guild" ON "ReactionRolePanel" ("guildId");
        `);

        // CaptchaSettings (Çift Modlu Captcha & Web Turnstile Doğrulama)
        await db.query(`
          CREATE TABLE IF NOT EXISTS "CaptchaSettings" (
            "guildId" TEXT PRIMARY KEY,
            "enabled" BOOLEAN NOT NULL DEFAULT false,
            "mode" TEXT NOT NULL DEFAULT 'IMAGE_CHANNEL',
            "verifyChannelId" TEXT DEFAULT '',
            "logChannelId" TEXT DEFAULT '',
            "verifiedRoleId" TEXT DEFAULT '',
            "unverifiedRoleId" TEXT DEFAULT '',
            "timeoutSeconds" INTEGER NOT NULL DEFAULT 120,
            "maxAttempts" INTEGER NOT NULL DEFAULT 3,
            "kickOnFail" BOOLEAN NOT NULL DEFAULT false,
            "notifyDeleteSeconds" INTEGER NOT NULL DEFAULT 10,
            "panelTitle" TEXT DEFAULT '🛡️ Sunucu Doğrulama',
            "panelDescription" TEXT DEFAULT 'Sunucuya erişmek için aşağıdaki butona tıklayarak robot olmadığınızı doğrulayın.',
            "panelButtonLabel" TEXT DEFAULT 'Ben Robot Değilim',
            "panelMessageId" TEXT DEFAULT '',
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);

        // Yüksek trafikli sorgular için performans & kilit önleme indeksleri
        const perfIndexes = [
          'CREATE INDEX IF NOT EXISTS "idx_autoresponder_guild" ON "AutoResponder" ("guildId");',
          'CREATE INDEX IF NOT EXISTS "idx_customslashcommand_guild" ON "CustomSlashCommand" ("guildId");',
          'CREATE INDEX IF NOT EXISTS "idx_customguildvar_lookup" ON "CustomGuildVar" ("guildId", "scope", "varKey");',
          'CREATE INDEX IF NOT EXISTS "idx_custommessage_guild" ON "CustomMessage" ("guildId");',
          'CREATE INDEX IF NOT EXISTS "idx_buttonrole_guild" ON "ButtonRolePanel" ("guildId");',
          'CREATE INDEX IF NOT EXISTS "idx_ticketcase_guild_user" ON "TicketCase" ("guildId", "userId");',
          'CREATE INDEX IF NOT EXISTS "idx_ticketcase_channel" ON "TicketCase" ("channelId");',
          'CREATE INDEX IF NOT EXISTS "idx_ticketcase_guild_status" ON "TicketCase" ("guildId", "status");',
          'CREATE INDEX IF NOT EXISTS "idx_usereconomy_guild_user" ON "UserEconomy" ("guildId", "userId");',
          'CREATE INDEX IF NOT EXISTS "idx_userlevel_guild_user" ON "UserLevel" ("guildId", "userId");',
          'CREATE INDEX IF NOT EXISTS "idx_mediachannel_guild_channel" ON "MediaChannel" ("guildId", "channelId");',
          'CREATE INDEX IF NOT EXISTS "idx_registerstaff_guild_staff" ON "RegisterStaffStat" ("guildId", "staffId");',
          'CREATE INDEX IF NOT EXISTS "idx_usercustomrole_guild_user" ON "UserCustomRole" ("guildId", "userId");',
        ];
        for (const idxQuery of perfIndexes) {
          await db.query(idxQuery).catch(() => {});
        }

        logger.db('PostgreSQL bağlantısı aktif • 32/32 Tablo şeması başarıyla senkronize edildi.');
      } catch (err) {
        console.warn('⚠️ [PostgreSQL] AutoRole tablosu oluşturulurken hata:', err.message);
        tableInitPromise = null; // Bir sonraki çağrıda yeniden denensin
      }
    })();
  }
  return tableInitPromise;
}

function initDb() {
  const db = getPool();
  if (db) {
    ensureTable(db).catch(() => {});
  }
}

async function getAutoRoleSettings(guildId) {
  if (!guildId) return null;

  const cacheKey = `autorole:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return memoryCache.get(guildId) || null;
  }

  // Tablonun oluşturulmasını bekle
  await ensureTable(db);

  try {
    const res = await db.query('SELECT * FROM "AutoRole" WHERE "id" = $1 LIMIT 1', [guildId]);
    if (res.rows && res.rows.length > 0) {
      const row = res.rows[0];
      const normalized = {
        id: row.id,
        enabled: Boolean(row.enabled),
        roleId: row.roleId || null,
        channelId: row.channelId || null,
        sendMessage: Boolean(row.sendMessage),
        messageType: row.messageType || 'EMBED',
        normalContent: row.normalContent || '<kullanıcıetiket> sunucuya katıldı ve <roletiket> rolü verildi! 🎉',
        embedTitle: row.embedTitle || '🎉 Otomatik Rol Verildi!',
        embedDescription:
          row.embedDescription ||
          '<kullanıcıetiket> sunucumuza hoş geldin! Sana <roletiket> rolü başarıyla tanımlandı.\n\nSeninle birlikte **<üyesayısı>** kişi olduk!',
        embedColor: row.embedColor || '#5865F2',
        embedFooter: row.embedFooter || 'Midnight Otorol Sistemi',
        containerTitle: row.containerTitle || '📦 Yeni Üye Katıldı & Rol Tanımlandı',
        containerText:
          row.containerText ||
          'Discord.js Components V2 mimarisiyle hazırlanan ContainerBuilder kutusu.\n---\n• **Kullanıcı:** <kullanıcıetiket>\n• **Verilen Rol:** <roletiket>\n---\n• **Toplam Üye:** **<üyesayısı>** kişi olduk!',
        containerSubText: row.containerSubText || '*Midnight Network • discord.js Components V2*',
        outsideText: row.outsideText || '',
        hasButton: row.hasButton !== false,
        buttonType: row.buttonType || 'ACTION',
        buttonText: row.buttonText || 'Aramıza Hoş Geldin!',
        buttonEmoji: row.buttonEmoji || '👋',
        buttonStyle: row.buttonStyle || 'PRIMARY',
        buttonUrl: row.buttonUrl || 'https://mrcaniwes.store',
      };
      memoryCache.set(guildId, normalized);
      setHotCache(cacheKey, normalized);
      return normalized;
    }
    setHotCache(cacheKey, null);
    return null;
  } catch (err) {
    console.warn(`[DB] getAutoRoleSettings (${guildId}) hata:`, err.message);

    // Eğer relation not exist hatasıysa tabloyu zorla oluşturup bir kez daha dene
    if (err.message && err.message.includes('does not exist')) {
      tableInitPromise = null;
      await ensureTable(db);
      try {
        const retryRes = await db.query('SELECT * FROM "AutoRole" WHERE "id" = $1 LIMIT 1', [guildId]);
        if (retryRes.rows && retryRes.rows.length > 0) {
          memoryCache.set(guildId, retryRes.rows[0]);
          return retryRes.rows[0];
        }
      } catch (retryErr) {
        console.warn(`[DB] retry hatası:`, retryErr.message);
      }
    }

    return memoryCache.get(guildId) || null;
  }
}

async function saveAutoRoleSettings(guildId, settings) {
  if (!guildId || !settings) return null;

  const db = getPool();
  const normalized = {
    id: guildId,
    enabled: Boolean(settings.enabled),
    roleId: settings.roleId || null,
    channelId: settings.channelId || null,
    sendMessage: Boolean(settings.sendMessage),
    messageType: settings.messageType || 'EMBED',
    normalContent: settings.normalContent || '<kullanıcıetiket> sunucuya katıldı ve <roletiket> rolü verildi! 🎉',
    embedTitle: settings.embedTitle || '🎉 Otomatik Rol Verildi!',
    embedDescription:
      settings.embedDescription ||
      '<kullanıcıetiket> sunucumuza hoş geldin! Sana <roletiket> rolü başarıyla tanımlandı.\n\nSeninle birlikte **<üyesayısı>** kişi olduk!',
    embedColor: settings.embedColor || '#5865F2',
    embedFooter: settings.embedFooter || 'Midnight Otorol Sistemi',
    containerTitle: settings.containerTitle || '📦 Yeni Üye Katıldı & Rol Tanımlandı',
    containerText:
      settings.containerText ||
      'Discord.js Components V2 mimarisiyle hazırlanan ContainerBuilder kutusu.\n---\n• **Kullanıcı:** <kullanıcıetiket>\n• **Verilen Rol:** <roletiket>\n---\n• **Toplam Üye:** **<üyesayısı>** kişi olduk!',
    containerSubText: settings.containerSubText || '*Midnight Network • discord.js Components V2*',
    outsideText: settings.outsideText || '',
    hasButton: settings.hasButton !== false,
    buttonType: settings.buttonType || 'ACTION',
    buttonText: settings.buttonText || 'Aramıza Hoş Geldin!',
    buttonEmoji: settings.buttonEmoji || '👋',
    buttonStyle: settings.buttonStyle || 'PRIMARY',
    buttonUrl: settings.buttonUrl || 'https://mrcaniwes.store',
  };

  // 1. Botun yerel belleğine hemen yaz (anında devrede olsun)
  memoryCache.set(guildId, normalized);

  // 2. PostgreSQL veritabanına yaz
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "AutoRole" (
          "id", "enabled", "roleId", "channelId", "sendMessage", "messageType",
          "normalContent", "embedTitle", "embedDescription", "embedColor", "embedFooter",
          "containerTitle", "containerText", "containerSubText", "outsideText",
          "hasButton", "buttonType", "buttonText", "buttonEmoji", "buttonStyle", "buttonUrl",
          "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11,
          $12, $13, $14, $15,
          $16, $17, $18, $19, $20, $21,
          NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "roleId" = EXCLUDED."roleId",
          "channelId" = EXCLUDED."channelId",
          "sendMessage" = EXCLUDED."sendMessage",
          "messageType" = EXCLUDED."messageType",
          "normalContent" = EXCLUDED."normalContent",
          "embedTitle" = EXCLUDED."embedTitle",
          "embedDescription" = EXCLUDED."embedDescription",
          "embedColor" = EXCLUDED."embedColor",
          "embedFooter" = EXCLUDED."embedFooter",
          "containerTitle" = EXCLUDED."containerTitle",
          "containerText" = EXCLUDED."containerText",
          "containerSubText" = EXCLUDED."containerSubText",
          "outsideText" = EXCLUDED."outsideText",
          "hasButton" = EXCLUDED."hasButton",
          "buttonType" = EXCLUDED."buttonType",
          "buttonText" = EXCLUDED."buttonText",
          "buttonEmoji" = EXCLUDED."buttonEmoji",
          "buttonStyle" = EXCLUDED."buttonStyle",
          "buttonUrl" = EXCLUDED."buttonUrl",
          "updatedAt" = NOW();
      `, [
        normalized.id, normalized.enabled, normalized.roleId, normalized.channelId, normalized.sendMessage, normalized.messageType,
        normalized.normalContent, normalized.embedTitle, normalized.embedDescription, normalized.embedColor, normalized.embedFooter,
        normalized.containerTitle, normalized.containerText, normalized.containerSubText, normalized.outsideText,
        normalized.hasButton, normalized.buttonType, normalized.buttonText, normalized.buttonEmoji, normalized.buttonStyle, normalized.buttonUrl,
      ]);
      logger.db(`AutoRole ayarları senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveAutoRoleSettings hata:`, err.message);
    }
  }

  setHotCache(`autorole:${guildId}`, normalized);
  return normalized;
}

function getDefaultWelcomeSettings(guildId) {
  return {
    id: guildId,
    welcomeEnabled: false,
    welcomeChannelId: null,
    welcomeMessageType: 'CONTAINER',
    welcomeNormalContent: '👋 <kullanıcıetiket> aramıza katıldı! Sunucumuza hoş geldin!',
    welcomeEmbedTitle: '👋 Sunucumuza Hoş Geldin!',
    welcomeEmbedDescription:
      '<kullanıcıetiket> aramıza katıldı!\n\nSeninle birlikte **<üyesayısı>** kişi olduk. Kuralları okumayı unutma!',
    welcomeEmbedColor: '#10B981',
    welcomeEmbedFooter: 'Midnight Hoş Geldin Sistemi',
    welcomeContainerTitle: '👋 Yeni Bir Üye Katıldı!',
    welcomeContainerText:
      'Sunucumuza hoş geldin <kullanıcıetiket>!\n---\n• **Kullanıcı:** <kullanıcıetiket>\n• **Sunucu:** <sunucuadı>\n• **Toplam Üye:** **<üyesayısı>** kişi olduk!\n---\nKeyifli vakit geçirmeni dileriz.',
    welcomeContainerSubText: '*Midnight Network • Hoş Geldin Bildirimi*',
    welcomeOutsideText: '',
    welcomeHasButton: true,
    welcomeButtonType: 'ACTION',
    welcomeButtonText: 'Aramıza Hoş Geldin!',
    welcomeButtonEmoji: '👋',
    welcomeButtonStyle: 'SUCCESS',
    welcomeButtonUrl: 'https://mrcaniwes.store',

    leaveEnabled: false,
    leaveChannelId: null,
    leaveMessageType: 'CONTAINER',
    leaveNormalContent: '👋 <kullanıcıadı> sunucumuzdan ayrıldı. Görüşmek üzere...',
    leaveEmbedTitle: '👋 Güle Güle...',
    leaveEmbedDescription: '**<kullanıcıadı>** aramızdan ayrıldı.\n\nKalan üye sayısı: **<üyesayısı>**',
    leaveEmbedColor: '#EF4444',
    leaveEmbedFooter: 'Midnight Ayrılış Bildirimi',
    leaveContainerTitle: '🚪 Bir Üye Aramızdan Ayrıldı',
    leaveContainerText:
      '**<kullanıcıadı>** sunucumuzdan ayrıldı.\n---\n• **Ayrılan:** <kullanıcıadı>\n• **Kalan Üye Sayısı:** **<üyesayısı>**\n---\nKendisine hayatında başarılar dileriz.',
    leaveContainerSubText: '*Midnight Network • Ayrılış Bildirimi*',
    leaveOutsideText: '',
    leaveHasButton: false,
    leaveButtonType: 'ACTION',
    leaveButtonText: 'Görüşmek Üzere',
    leaveButtonEmoji: '👋',
    leaveButtonStyle: 'SECONDARY',
    leaveButtonUrl: 'https://mrcaniwes.store',
    welcomeImageConfig: normalizeImageConfig(DEFAULT_WELCOME_IMAGE_CONFIG, false),
    leaveImageConfig: normalizeImageConfig(DEFAULT_LEAVE_IMAGE_CONFIG, true),
  };
}

async function getWelcomeSettings(guildId) {
  if (!guildId) return null;

  const cacheKey = `welcome:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return welcomeMemoryCache.get(guildId) || getDefaultWelcomeSettings(guildId);
  }

  await ensureTable(db);

  try {
    const res = await db.query('SELECT * FROM "WelcomeSettings" WHERE "id" = $1 LIMIT 1', [guildId]);
    if (res.rows && res.rows.length > 0) {
      const row = res.rows[0];
      const defaults = getDefaultWelcomeSettings(guildId);
      const normalized = {
        id: row.id,
        welcomeEnabled: Boolean(row.welcomeEnabled),
        welcomeChannelId: row.welcomeChannelId || null,
        welcomeMessageType: row.welcomeMessageType || defaults.welcomeMessageType,
        welcomeNormalContent: row.welcomeNormalContent ?? defaults.welcomeNormalContent,
        welcomeEmbedTitle: row.welcomeEmbedTitle ?? defaults.welcomeEmbedTitle,
        welcomeEmbedDescription: row.welcomeEmbedDescription ?? defaults.welcomeEmbedDescription,
        welcomeEmbedColor: row.welcomeEmbedColor || defaults.welcomeEmbedColor,
        welcomeEmbedFooter: row.welcomeEmbedFooter ?? defaults.welcomeEmbedFooter,
        welcomeContainerTitle: row.welcomeContainerTitle ?? defaults.welcomeContainerTitle,
        welcomeContainerText: row.welcomeContainerText ?? defaults.welcomeContainerText,
        welcomeContainerSubText: row.welcomeContainerSubText ?? defaults.welcomeContainerSubText,
        welcomeOutsideText: row.welcomeOutsideText ?? defaults.welcomeOutsideText,
        welcomeHasButton: row.welcomeHasButton !== false,
        welcomeButtonType: row.welcomeButtonType || defaults.welcomeButtonType,
        welcomeButtonText: row.welcomeButtonText ?? defaults.welcomeButtonText,
        welcomeButtonEmoji: row.welcomeButtonEmoji ?? defaults.welcomeButtonEmoji,
        welcomeButtonStyle: row.welcomeButtonStyle || defaults.welcomeButtonStyle,
        welcomeButtonUrl: row.welcomeButtonUrl || defaults.welcomeButtonUrl,

        leaveEnabled: Boolean(row.leaveEnabled),
        leaveChannelId: row.leaveChannelId || null,
        leaveMessageType: row.leaveMessageType || defaults.leaveMessageType,
        leaveNormalContent: row.leaveNormalContent ?? defaults.leaveNormalContent,
        leaveEmbedTitle: row.leaveEmbedTitle ?? defaults.leaveEmbedTitle,
        leaveEmbedDescription: row.leaveEmbedDescription ?? defaults.leaveEmbedDescription,
        leaveEmbedColor: row.leaveEmbedColor || defaults.leaveEmbedColor,
        leaveEmbedFooter: row.leaveEmbedFooter ?? defaults.leaveEmbedFooter,
        leaveContainerTitle: row.leaveContainerTitle ?? defaults.leaveContainerTitle,
        leaveContainerText: row.leaveContainerText ?? defaults.leaveContainerText,
        leaveContainerSubText: row.leaveContainerSubText ?? defaults.leaveContainerSubText,
        leaveOutsideText: row.leaveOutsideText ?? defaults.leaveOutsideText,
        leaveHasButton: Boolean(row.leaveHasButton),
        leaveButtonType: row.leaveButtonType || defaults.leaveButtonType,
        leaveButtonText: row.leaveButtonText ?? defaults.leaveButtonText,
        leaveButtonEmoji: row.leaveButtonEmoji ?? defaults.leaveButtonEmoji,
        leaveButtonStyle: row.leaveButtonStyle || defaults.leaveButtonStyle,
        leaveButtonUrl: row.leaveButtonUrl || defaults.leaveButtonUrl,
        welcomeImageConfig: normalizeImageConfig(row.welcomeImageConfig, false),
        leaveImageConfig: normalizeImageConfig(row.leaveImageConfig, true),
      };
      welcomeMemoryCache.set(guildId, normalized);
      setHotCache(cacheKey, normalized);
      return normalized;
    }
    const def = welcomeMemoryCache.get(guildId) || getDefaultWelcomeSettings(guildId);
    setHotCache(cacheKey, def);
    return def;
  } catch (err) {
    console.warn(`[DB] getWelcomeSettings (${guildId}) hata:`, err.message);
    return welcomeMemoryCache.get(guildId) || getDefaultWelcomeSettings(guildId);
  }
}

async function saveWelcomeSettings(guildId, settings) {
  if (!guildId || !settings) return null;

  const db = getPool();
  const defaults = getDefaultWelcomeSettings(guildId);
  const normalized = {
    id: guildId,
    welcomeEnabled: Boolean(settings.welcomeEnabled),
    welcomeChannelId: settings.welcomeChannelId || null,
    welcomeMessageType: settings.welcomeMessageType || defaults.welcomeMessageType,
    welcomeNormalContent: settings.welcomeNormalContent ?? defaults.welcomeNormalContent,
    welcomeEmbedTitle: settings.welcomeEmbedTitle ?? defaults.welcomeEmbedTitle,
    welcomeEmbedDescription: settings.welcomeEmbedDescription ?? defaults.welcomeEmbedDescription,
    welcomeEmbedColor: settings.welcomeEmbedColor || defaults.welcomeEmbedColor,
    welcomeEmbedFooter: settings.welcomeEmbedFooter ?? defaults.welcomeEmbedFooter,
    welcomeContainerTitle: settings.welcomeContainerTitle ?? defaults.welcomeContainerTitle,
    welcomeContainerText: settings.welcomeContainerText ?? defaults.welcomeContainerText,
    welcomeContainerSubText: settings.welcomeContainerSubText ?? defaults.welcomeContainerSubText,
    welcomeOutsideText: settings.welcomeOutsideText ?? defaults.welcomeOutsideText,
    welcomeHasButton: settings.welcomeHasButton !== false,
    welcomeButtonType: settings.welcomeButtonType || defaults.welcomeButtonType,
    welcomeButtonText: settings.welcomeButtonText ?? defaults.welcomeButtonText,
    welcomeButtonEmoji: settings.welcomeButtonEmoji ?? defaults.welcomeButtonEmoji,
    welcomeButtonStyle: settings.welcomeButtonStyle || defaults.welcomeButtonStyle,
    welcomeButtonUrl: settings.welcomeButtonUrl || defaults.welcomeButtonUrl,

    leaveEnabled: Boolean(settings.leaveEnabled),
    leaveChannelId: settings.leaveChannelId || null,
    leaveMessageType: settings.leaveMessageType || defaults.leaveMessageType,
    leaveNormalContent: settings.leaveNormalContent ?? defaults.leaveNormalContent,
    leaveEmbedTitle: settings.leaveEmbedTitle ?? defaults.leaveEmbedTitle,
    leaveEmbedDescription: settings.leaveEmbedDescription ?? defaults.leaveEmbedDescription,
    leaveEmbedColor: settings.leaveEmbedColor || defaults.leaveEmbedColor,
    leaveEmbedFooter: settings.leaveEmbedFooter ?? defaults.leaveEmbedFooter,
    leaveContainerTitle: settings.leaveContainerTitle ?? defaults.leaveContainerTitle,
    leaveContainerText: settings.leaveContainerText ?? defaults.leaveContainerText,
    leaveContainerSubText: settings.leaveContainerSubText ?? defaults.leaveContainerSubText,
    leaveOutsideText: settings.leaveOutsideText ?? defaults.leaveOutsideText,
    leaveHasButton: Boolean(settings.leaveHasButton),
    leaveButtonType: settings.leaveButtonType || defaults.leaveButtonType,
    leaveButtonText: settings.leaveButtonText ?? defaults.leaveButtonText,
    leaveButtonEmoji: settings.leaveButtonEmoji ?? defaults.leaveButtonEmoji,
    leaveButtonStyle: settings.leaveButtonStyle || defaults.leaveButtonStyle,
    leaveButtonUrl: settings.leaveButtonUrl || defaults.leaveButtonUrl,
    welcomeImageConfig: normalizeImageConfig(settings.welcomeImageConfig, false),
    leaveImageConfig: normalizeImageConfig(settings.leaveImageConfig, true),
  };

  welcomeMemoryCache.set(guildId, normalized);

  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "WelcomeSettings" (
          "id",
          "welcomeEnabled", "welcomeChannelId", "welcomeMessageType", "welcomeNormalContent",
          "welcomeEmbedTitle", "welcomeEmbedDescription", "welcomeEmbedColor", "welcomeEmbedFooter",
          "welcomeContainerTitle", "welcomeContainerText", "welcomeContainerSubText", "welcomeOutsideText",
          "welcomeHasButton", "welcomeButtonType", "welcomeButtonText", "welcomeButtonEmoji", "welcomeButtonStyle", "welcomeButtonUrl",
          "leaveEnabled", "leaveChannelId", "leaveMessageType", "leaveNormalContent",
          "leaveEmbedTitle", "leaveEmbedDescription", "leaveEmbedColor", "leaveEmbedFooter",
          "leaveContainerTitle", "leaveContainerText", "leaveContainerSubText", "leaveOutsideText",
          "leaveHasButton", "leaveButtonType", "leaveButtonText", "leaveButtonEmoji", "leaveButtonStyle", "leaveButtonUrl",
          "welcomeImageConfig", "leaveImageConfig",
          "updatedAt"
        ) VALUES (
          $1,
          $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10, $11, $12, $13,
          $14, $15, $16, $17, $18, $19,
          $20, $21, $22, $23,
          $24, $25, $26, $27,
          $28, $29, $30, $31,
          $32, $33, $34, $35, $36, $37,
          $38, $39,
          NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "welcomeEnabled" = EXCLUDED."welcomeEnabled",
          "welcomeChannelId" = EXCLUDED."welcomeChannelId",
          "welcomeMessageType" = EXCLUDED."welcomeMessageType",
          "welcomeNormalContent" = EXCLUDED."welcomeNormalContent",
          "welcomeEmbedTitle" = EXCLUDED."welcomeEmbedTitle",
          "welcomeEmbedDescription" = EXCLUDED."welcomeEmbedDescription",
          "welcomeEmbedColor" = EXCLUDED."welcomeEmbedColor",
          "welcomeEmbedFooter" = EXCLUDED."welcomeEmbedFooter",
          "welcomeContainerTitle" = EXCLUDED."welcomeContainerTitle",
          "welcomeContainerText" = EXCLUDED."welcomeContainerText",
          "welcomeContainerSubText" = EXCLUDED."welcomeContainerSubText",
          "welcomeOutsideText" = EXCLUDED."welcomeOutsideText",
          "welcomeHasButton" = EXCLUDED."welcomeHasButton",
          "welcomeButtonType" = EXCLUDED."welcomeButtonType",
          "welcomeButtonText" = EXCLUDED."welcomeButtonText",
          "welcomeButtonEmoji" = EXCLUDED."welcomeButtonEmoji",
          "welcomeButtonStyle" = EXCLUDED."welcomeButtonStyle",
          "welcomeButtonUrl" = EXCLUDED."welcomeButtonUrl",
          "leaveEnabled" = EXCLUDED."leaveEnabled",
          "leaveChannelId" = EXCLUDED."leaveChannelId",
          "leaveMessageType" = EXCLUDED."leaveMessageType",
          "leaveNormalContent" = EXCLUDED."leaveNormalContent",
          "leaveEmbedTitle" = EXCLUDED."leaveEmbedTitle",
          "leaveEmbedDescription" = EXCLUDED."leaveEmbedDescription",
          "leaveEmbedColor" = EXCLUDED."leaveEmbedColor",
          "leaveEmbedFooter" = EXCLUDED."leaveEmbedFooter",
          "leaveContainerTitle" = EXCLUDED."leaveContainerTitle",
          "leaveContainerText" = EXCLUDED."leaveContainerText",
          "leaveContainerSubText" = EXCLUDED."leaveContainerSubText",
          "leaveOutsideText" = EXCLUDED."leaveOutsideText",
          "leaveHasButton" = EXCLUDED."leaveHasButton",
          "leaveButtonType" = EXCLUDED."leaveButtonType",
          "leaveButtonText" = EXCLUDED."leaveButtonText",
          "leaveButtonEmoji" = EXCLUDED."leaveButtonEmoji",
          "leaveButtonStyle" = EXCLUDED."leaveButtonStyle",
          "leaveButtonUrl" = EXCLUDED."leaveButtonUrl",
          "welcomeImageConfig" = EXCLUDED."welcomeImageConfig",
          "leaveImageConfig" = EXCLUDED."leaveImageConfig",
          "updatedAt" = NOW();
      `, [
        normalized.id,
        normalized.welcomeEnabled, normalized.welcomeChannelId, normalized.welcomeMessageType, normalized.welcomeNormalContent,
        normalized.welcomeEmbedTitle, normalized.welcomeEmbedDescription, normalized.welcomeEmbedColor, normalized.welcomeEmbedFooter,
        normalized.welcomeContainerTitle, normalized.welcomeContainerText, normalized.welcomeContainerSubText, normalized.welcomeOutsideText,
        normalized.welcomeHasButton, normalized.welcomeButtonType, normalized.welcomeButtonText, normalized.welcomeButtonEmoji, normalized.welcomeButtonStyle, normalized.welcomeButtonUrl,
        normalized.leaveEnabled, normalized.leaveChannelId, normalized.leaveMessageType, normalized.leaveNormalContent,
        normalized.leaveEmbedTitle, normalized.leaveEmbedDescription, normalized.leaveEmbedColor, normalized.leaveEmbedFooter,
        normalized.leaveContainerTitle, normalized.leaveContainerText, normalized.leaveContainerSubText, normalized.leaveOutsideText,
        normalized.leaveHasButton, normalized.leaveButtonType, normalized.leaveButtonText, normalized.leaveButtonEmoji, normalized.leaveButtonStyle, normalized.leaveButtonUrl,
        JSON.stringify(normalized.welcomeImageConfig),
        JSON.stringify(normalized.leaveImageConfig),
      ]);
      logger.db(`WelcomeSettings senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveWelcomeSettings hata:`, err.message);
    }
  }

  setHotCache(`welcome:${guildId}`, normalized);
  return normalized;
}

async function getAutoResponders(guildId) {
  if (!guildId) return [];

  const cacheKey = `autoresponders:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return autoResponderMemoryCache.get(guildId) || [];
  }

  await ensureTable(db);

  try {
    const res = await db.query(
      'SELECT * FROM "AutoResponder" WHERE "guildId" = $1 ORDER BY "createdAt" ASC',
      [guildId]
    );
    const rows = (res.rows || []).map((row) => ({
      id: row.id,
      guildId: row.guildId,
      trigger: row.trigger,
      matchType: row.matchType || 'EXACT',
      caseSensitive: Boolean(row.caseSensitive),
      enabled: row.enabled !== false,
      channelScope: row.channelScope || 'ALL',
      channelIds: row.channelIds || '',
      replyType: row.replyType || 'REPLY',
      messageType: row.messageType || 'NORMAL',
      normalContent: row.normalContent ?? 'Aleyküm selam, hoş geldin! 👋',
      embedTitle: row.embedTitle ?? '👋 Selam!',
      embedDescription: row.embedDescription ?? 'Aleyküm selam <kullanıcıetiket>, hoş geldin!',
      embedColor: row.embedColor || '#5865F2',
      embedFooter: row.embedFooter ?? 'Midnight Oto-Cevaplayıcı',
      containerTitle: row.containerTitle ?? '🤖 Otomatik Yanıt',
      containerText: row.containerText ?? 'Aleyküm selam <kullanıcıetiket>!\n---\nKeyifli sohbetler dileriz.',
      containerSubText: row.containerSubText ?? '*Midnight Network • Oto-Cevap*',
      hasButton: Boolean(row.hasButton),
      buttonType: row.buttonType || 'ACTION',
      buttonText: row.buttonText ?? 'Bilgi',
      buttonEmoji: row.buttonEmoji ?? 'ℹ️',
      buttonStyle: row.buttonStyle || 'PRIMARY',
      buttonUrl: row.buttonUrl || 'https://mrcaniwes.store',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
    autoResponderMemoryCache.set(guildId, rows);
    setHotCache(cacheKey, rows);
    return rows;
  } catch (err) {
    console.warn(`[DB] getAutoResponders (${guildId}) hata:`, err.message);
    return autoResponderMemoryCache.get(guildId) || [];
  }
}

async function saveAutoResponders(guildId, items) {
  if (!guildId || !Array.isArray(items)) return [];

  const db = getPool();
  autoResponderMemoryCache.set(guildId, items);

  if (db) {
    try {
      await ensureTable(db);
      await db.query('DELETE FROM "AutoResponder" WHERE "guildId" = $1', [guildId]);

      for (const item of items) {
        const id = item.id || `ar_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        await db.query(`
          INSERT INTO "AutoResponder" (
            "id", "guildId", "trigger", "matchType", "caseSensitive", "enabled",
            "channelScope", "channelIds", "replyType", "messageType",
            "normalContent", "embedTitle", "embedDescription", "embedColor", "embedFooter",
            "containerTitle", "containerText", "containerSubText",
            "hasButton", "buttonType", "buttonText", "buttonEmoji", "buttonStyle", "buttonUrl",
            "createdAt", "updatedAt"
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10,
            $11, $12, $13, $14, $15,
            $16, $17, $18,
            $19, $20, $21, $22, $23, $24,
            NOW(), NOW()
          )
        `, [
          id, guildId, item.trigger || 'sa', item.matchType || 'EXACT', Boolean(item.caseSensitive), item.enabled !== false,
          item.channelScope || 'ALL', item.channelIds || '', item.replyType || 'REPLY', item.messageType || 'NORMAL',
          item.normalContent ?? 'Aleyküm selam, hoş geldin! 👋', item.embedTitle ?? '👋 Selam!', item.embedDescription ?? 'Aleyküm selam <kullanıcıetiket>!', item.embedColor || '#5865F2', item.embedFooter ?? 'Midnight Oto-Cevaplayıcı',
          item.containerTitle ?? '🤖 Otomatik Yanıt', item.containerText ?? 'Aleyküm selam <kullanıcıetiket>!', item.containerSubText ?? '*Midnight Network • Oto-Cevap*',
          Boolean(item.hasButton), item.buttonType || 'ACTION', item.buttonText ?? 'Bilgi', item.buttonEmoji ?? 'ℹ️', item.buttonStyle || 'PRIMARY', item.buttonUrl || 'https://mrcaniwes.store'
        ]);
      }
      logger.db(`${items.length} adet Oto-Cevap senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveAutoResponders hata:`, err.message);
    }
  }

  setHotCache(`autoresponders:${guildId}`, items);
  return items;
}

function sanitizeCustomCmdHttpsUrl(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str || str.length > 500) return '';
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

const THUMBNAIL_PRESETS = new Set(['AUTHOR_AVATAR', 'TARGET_AVATAR', 'SERVER_ICON']);
function sanitizeCustomCmdThumbnail(rawVal) {
  const trimmed = String(rawVal || '').trim();
  if (THUMBNAIL_PRESETS.has(trimmed)) return trimmed;
  return sanitizeCustomCmdHttpsUrl(trimmed);
}

function sanitizeCustomCmdOptions(rawOptions) {
  if (!Array.isArray(rawOptions)) return [];
  const allowedTypes = new Set(['STRING', 'USER', 'INTEGER', 'CHANNEL', 'ROLE']);
  const seen = new Set();
  const out = [];
  for (const opt of rawOptions.slice(0, 3)) {
    const name = String(opt?.name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 32);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({
      name,
      description: String(opt?.description || 'Seçenek değeri').trim().slice(0, 100) || 'Seçenek değeri',
      type: allowedTypes.has(opt?.type) ? opt.type : 'STRING',
      required: Boolean(opt?.required),
    });
  }
  return out;
}

async function getCustomSlashCommands(guildId) {
  if (!guildId) return [];

  const cacheKey = `customcmds:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return customSlashCommandMemoryCache.get(guildId) || [];
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "CustomSlashCommand" WHERE "guildId" = $1 ORDER BY "createdAt" ASC',
      [guildId]
    );
    const rows = (res.rows || []).map((row) => ({
      id: row.id,
      guildId: row.guildId,
      name: String(row.name || '').toLowerCase(),
      description: row.description || 'Özel sunucu komutu',
      enabled: row.enabled !== false,
      ephemeral: Boolean(row.ephemeral),
      messageType: row.messageType || 'EMBED',
      normalContent: row.normalContent ?? '',
      embedTitle: row.embedTitle ?? '',
      embedDescription: row.embedDescription ?? '',
      embedColor: row.embedColor || '#5865F2',
      embedFooter: row.embedFooter ?? '',
      containerTitle: row.containerTitle ?? '',
      containerText: row.containerText ?? '',
      containerSubText: row.containerSubText ?? '',
      allowedRoleIds: row.allowedRoleIds || '',
      cooldownSeconds: Math.max(0, Math.min(3600, Number(row.cooldownSeconds) || 0)),
      options: sanitizeCustomCmdOptions(row.options),
      allowedChannelIds: row.allowedChannelIds || '',
      embedImage: sanitizeCustomCmdHttpsUrl(row.embedImage),
      embedThumbnail: sanitizeCustomCmdThumbnail(row.embedThumbnail),
      buttonLabel: String(row.buttonLabel || '').slice(0, 80),
      buttonUrl: sanitizeCustomCmdHttpsUrl(row.buttonUrl),
      autoReactions: String(row.autoReactions || '').slice(0, 100),
      actionType: ['NONE', 'ADD_ROLE', 'REMOVE_ROLE', 'TOGGLE_ROLE'].includes(row.actionType)
        ? row.actionType
        : 'NONE',
      actionRoleId: String(row.actionRoleId || ''),
      sendDm: Boolean(row.sendDm),
      randomReplies: Boolean(row.randomReplies),
      scriptCode: String(row.scriptCode ?? '').slice(0, 4000),
      triggerType: ['SLASH', 'MESSAGE_PREFIX', 'MEMBER_JOIN', 'MEMBER_LEAVE'].includes(row.triggerType)
        ? row.triggerType
        : 'SLASH',
      triggerValue: String(row.triggerValue ?? '').slice(0, 40),
      targetChannelId: String(row.targetChannelId ?? ''),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
    customSlashCommandMemoryCache.set(guildId, rows);
    setHotCache(cacheKey, rows);
    return rows;
  } catch (err) {
    console.warn(`[DB] getCustomSlashCommands (${guildId}) hata:`, err.message);
    return customSlashCommandMemoryCache.get(guildId) || [];
  }
}

async function saveCustomSlashCommands(guildId, items) {
  if (!guildId || !Array.isArray(items)) return [];

  const seenKeys = new Set();
  const normalized = [];
  for (const item of items.slice(0, 25)) {
    const triggerType = ['SLASH', 'MESSAGE_PREFIX', 'MEMBER_JOIN', 'MEMBER_LEAVE'].includes(item?.triggerType)
      ? item.triggerType
      : 'SLASH';
    const fallbackName =
      triggerType === 'MEMBER_JOIN'
        ? 'uye_katildi'
        : triggerType === 'MEMBER_LEAVE'
          ? 'uye_ayrildi'
          : triggerType === 'MESSAGE_PREFIX'
            ? String(item?.triggerValue || 'komut').replace(/^!/, '')
            : '';
    const cleanName = String(item?.name || fallbackName)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 32);
    if (!cleanName) continue;
    const dedupKey = `${triggerType}:${cleanName}:${String(item?.triggerValue || '').trim().toLowerCase()}`;
    if (triggerType === 'SLASH' && seenKeys.has(`SLASH:${cleanName}`)) continue;
    seenKeys.add(triggerType === 'SLASH' ? `SLASH:${cleanName}` : dedupKey);

    normalized.push({
      id: item.id || `csc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      guildId,
      name: cleanName,
      description: String(item.description || 'Özel sunucu komutu').trim().slice(0, 100) || 'Özel sunucu komutu',
      enabled: item.enabled !== false,
      ephemeral: Boolean(item.ephemeral),
      messageType: ['NORMAL', 'EMBED', 'CONTAINER', 'SCRIPT'].includes(item.messageType) ? item.messageType : 'EMBED',
      normalContent: String(item.normalContent ?? ''),
      embedTitle: String(item.embedTitle ?? ''),
      embedDescription: String(item.embedDescription ?? ''),
      embedColor: /^#[0-9A-Fa-f]{6}$/.test(String(item.embedColor || '')) ? item.embedColor : '#5865F2',
      embedFooter: String(item.embedFooter ?? ''),
      containerTitle: String(item.containerTitle ?? ''),
      containerText: String(item.containerText ?? ''),
      containerSubText: String(item.containerSubText ?? ''),
      allowedRoleIds: String(item.allowedRoleIds ?? ''),
      cooldownSeconds: Math.max(0, Math.min(3600, Math.floor(Number(item.cooldownSeconds) || 0))),
      options: sanitizeCustomCmdOptions(item.options),
      allowedChannelIds: String(item.allowedChannelIds ?? ''),
      embedImage: sanitizeCustomCmdHttpsUrl(item.embedImage),
      embedThumbnail: sanitizeCustomCmdThumbnail(item.embedThumbnail),
      buttonLabel: String(item.buttonLabel ?? '').trim().slice(0, 80),
      buttonUrl: sanitizeCustomCmdHttpsUrl(item.buttonUrl),
      autoReactions: String(item.autoReactions ?? '').trim().slice(0, 100),
      actionType: ['NONE', 'ADD_ROLE', 'REMOVE_ROLE', 'TOGGLE_ROLE'].includes(item.actionType)
        ? item.actionType
        : 'NONE',
      actionRoleId: String(item.actionRoleId ?? '').trim(),
      sendDm: Boolean(item.sendDm),
      randomReplies: Boolean(item.randomReplies),
      scriptCode: String(item.scriptCode ?? '').slice(0, 4000),
      triggerType,
      triggerValue: String(item.triggerValue ?? '').trim().slice(0, 40),
      targetChannelId: String(item.targetChannelId ?? '').trim(),
    });
  }

  customSlashCommandMemoryCache.set(guildId, normalized);
  setHotCache(`customcmds:${guildId}`, normalized);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query('DELETE FROM "CustomSlashCommand" WHERE "guildId" = $1', [guildId]);

      for (const item of normalized) {
        await db.query(
          `INSERT INTO "CustomSlashCommand" (
            "id", "guildId", "name", "description", "enabled", "ephemeral",
            "messageType", "normalContent", "embedTitle", "embedDescription",
            "embedColor", "embedFooter", "containerTitle", "containerText",
            "containerSubText", "allowedRoleIds", "cooldownSeconds",
            "options", "allowedChannelIds", "embedImage", "embedThumbnail",
            "buttonLabel", "buttonUrl", "autoReactions", "actionType",
            "actionRoleId", "sendDm", "randomReplies", "scriptCode",
            "triggerType", "triggerValue", "targetChannelId", "createdAt", "updatedAt"
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10,
            $11, $12, $13, $14,
            $15, $16, $17,
            $18::jsonb, $19, $20, $21,
            $22, $23, $24, $25,
            $26, $27, $28, $29,
            $30, $31, $32, NOW(), NOW()
          )`,
          [
            item.id,
            guildId,
            item.name,
            item.description,
            item.enabled,
            item.ephemeral,
            item.messageType,
            item.normalContent,
            item.embedTitle,
            item.embedDescription,
            item.embedColor,
            item.embedFooter,
            item.containerTitle,
            item.containerText,
            item.containerSubText,
            item.allowedRoleIds,
            item.cooldownSeconds,
            JSON.stringify(item.options),
            item.allowedChannelIds,
            item.embedImage,
            item.embedThumbnail,
            item.buttonLabel,
            item.buttonUrl,
            item.autoReactions,
            item.actionType,
            item.actionRoleId,
            item.sendDm,
            item.randomReplies,
            item.scriptCode,
            item.triggerType,
            item.triggerValue,
            item.targetChannelId,
          ]
        );
      }
    } catch (err) {
      console.warn(`⚠️ [DB] saveCustomSlashCommands hata:`, err.message);
    }
  }

  return normalized;
}

// ==========================================
// 3.12b. ÖZEL KOMUT DEĞİŞKEN VERİTABANI (CustomGuildVar)
// ==========================================
const customGuildVarMemory = new Map();

function sanitizeCustomVarKey(key) {
  return String(key || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 32);
}

async function getCustomVar(guildId, scope = 'USER', targetId = '', varKey = '', defaultVal = '0') {
  const cleanKey = sanitizeCustomVarKey(varKey);
  if (!guildId || !cleanKey) return String(defaultVal);
  const cleanScope = scope === 'SERVER' ? 'SERVER' : 'USER';
  const cleanTarget = cleanScope === 'SERVER' ? '' : String(targetId || '');
  const memKey = `${guildId}:${cleanScope}:${cleanTarget}:${cleanKey}`;

  const db = getPool();
  if (!db) {
    return customGuildVarMemory.has(memKey) ? customGuildVarMemory.get(memKey) : String(defaultVal);
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT "value" FROM "CustomGuildVar" WHERE "guildId" = $1 AND "scope" = $2 AND "targetId" = $3 AND "varKey" = $4 LIMIT 1',
      [String(guildId), cleanScope, cleanTarget, cleanKey]
    );
    if (res.rows[0]) {
      const val = String(res.rows[0].value ?? defaultVal);
      customGuildVarMemory.set(memKey, val);
      return val;
    }
  } catch (err) {
    console.warn('[DB] getCustomVar hata:', err.message);
  }
  return customGuildVarMemory.has(memKey) ? customGuildVarMemory.get(memKey) : String(defaultVal);
}

async function setCustomVar(guildId, scope = 'USER', targetId = '', varKey = '', value = '0') {
  const cleanKey = sanitizeCustomVarKey(varKey);
  if (!guildId || !cleanKey) return '0';
  const cleanScope = scope === 'SERVER' ? 'SERVER' : 'USER';
  const cleanTarget = cleanScope === 'SERVER' ? '' : String(targetId || '');
  const cleanVal = String(value ?? '').slice(0, 200);
  const memKey = `${guildId}:${cleanScope}:${cleanTarget}:${cleanKey}`;

  const db = getPool();
  if (!db) {
    const existingKeys = new Set();
    for (const k of customGuildVarMemory.keys()) {
      if (k.startsWith(`${guildId}:`)) existingKeys.add(k.split(':')[3]);
    }
    if (!existingKeys.has(cleanKey) && existingKeys.size >= 50) return cleanVal;
    customGuildVarMemory.set(memKey, cleanVal);
    return cleanVal;
  }

  await ensureTable(db);
  try {
    const keyCountRes = await db.query(
      'SELECT COUNT(DISTINCT "varKey")::int AS cnt FROM "CustomGuildVar" WHERE "guildId" = $1',
      [String(guildId)]
    );
    const hasKeyRes = await db.query(
      'SELECT 1 FROM "CustomGuildVar" WHERE "guildId" = $1 AND "varKey" = $2 LIMIT 1',
      [String(guildId), cleanKey]
    );
    if (hasKeyRes.rowCount === 0 && Number(keyCountRes.rows[0]?.cnt || 0) >= 50) {
      return cleanVal;
    }

    await db.query(
      `INSERT INTO "CustomGuildVar" ("guildId", "scope", "targetId", "varKey", "value", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT ("guildId", "scope", "targetId", "varKey") DO UPDATE SET
         "value" = EXCLUDED."value",
         "updatedAt" = CURRENT_TIMESTAMP`,
      [String(guildId), cleanScope, cleanTarget, cleanKey, cleanVal]
    );
    customGuildVarMemory.set(memKey, cleanVal);
  } catch (err) {
    console.warn('[DB] setCustomVar hata:', err.message);
  }
  return cleanVal;
}

async function addCustomVar(guildId, scope = 'USER', targetId = '', varKey = '', delta = 1) {
  const cleanKey = sanitizeCustomVarKey(varKey);
  if (!guildId || !cleanKey) return '0';
  const cleanScope = scope === 'SERVER' ? 'SERVER' : 'USER';
  const cleanTarget = cleanScope === 'SERVER' ? '' : String(targetId || '');
  const d = Math.trunc(Number(delta) || 0);
  const memKey = `${guildId}:${cleanScope}:${cleanTarget}:${cleanKey}`;

  const db = getPool();
  if (!db) {
    const cur = Math.trunc(Number(customGuildVarMemory.get(memKey) || 0)) || 0;
    const next = String(Math.max(-999999999, Math.min(999999999, cur + d)));
    customGuildVarMemory.set(memKey, next);
    return next;
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      `INSERT INTO "CustomGuildVar" ("guildId", "scope", "targetId", "varKey", "value", "updatedAt")
       VALUES ($1, $2, $3, $4, $5::text, CURRENT_TIMESTAMP)
       ON CONFLICT ("guildId", "scope", "targetId", "varKey") DO UPDATE SET
         "value" = (
           GREATEST(-999999999, LEAST(999999999,
             (CASE WHEN "CustomGuildVar"."value" ~ '^-?[0-9]+$' THEN "CustomGuildVar"."value"::bigint ELSE 0 END) + $5::bigint
           ))
         )::text,
         "updatedAt" = CURRENT_TIMESTAMP
       RETURNING "value"`,
      [String(guildId), cleanScope, cleanTarget, cleanKey, d]
    );
    const next = String(res.rows[0]?.value ?? d);
    customGuildVarMemory.set(memKey, next);
    return next;
  } catch (err) {
    console.warn('[DB] addCustomVar hata:', err.message);
    return '0';
  }
}

async function getTopCustomUserVars(guildId, varKey, limit = 5) {
  const cleanKey = sanitizeCustomVarKey(varKey);
  if (!guildId || !cleanKey) return [];
  const safeLimit = Math.max(1, Math.min(10, Math.floor(Number(limit) || 5)));

  const db = getPool();
  if (!db) {
    const prefix = `${guildId}:USER:`;
    const list = [];
    for (const [k, v] of customGuildVarMemory.entries()) {
      if (k.startsWith(prefix) && k.endsWith(`:${cleanKey}`)) {
        const parts = k.split(':');
        const targetId = parts[2];
        const num = Number(v);
        if (targetId && Number.isFinite(num)) list.push({ targetId, value: num });
      }
    }
    return list.sort((a, b) => b.value - a.value).slice(0, safeLimit);
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      `SELECT "targetId", "value"
       FROM "CustomGuildVar"
       WHERE "guildId" = $1 AND "scope" = 'USER' AND "varKey" = $2 AND "value" ~ '^-?[0-9]+$'
       ORDER BY ("value"::bigint) DESC
       LIMIT $3`,
      [String(guildId), cleanKey, safeLimit]
    );
    return (res.rows || []).map((r) => ({ targetId: r.targetId, value: Number(r.value) || 0 }));
  } catch (err) {
    console.warn('[DB] getTopCustomUserVars hata:', err.message);
    return [];
  }
}

async function listCustomVars(guildId, limit = 100) {
  if (!guildId) return [];
  const safeLimit = Math.max(1, Math.min(200, Math.floor(Number(limit) || 100)));

  const db = getPool();
  if (!db) {
    const out = [];
    for (const [k, v] of customGuildVarMemory.entries()) {
      if (k.startsWith(`${guildId}:`)) {
        const parts = k.split(':');
        out.push({
          scope: parts[1],
          targetId: parts[2] || '',
          varKey: parts[3],
          value: String(v ?? ''),
          updatedAt: new Date().toISOString(),
        });
      }
    }
    return out.slice(0, safeLimit);
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      `SELECT "scope", "targetId", "varKey", "value", "updatedAt"
       FROM "CustomGuildVar"
       WHERE "guildId" = $1
       ORDER BY "updatedAt" DESC
       LIMIT $2`,
      [String(guildId), safeLimit]
    );
    return (res.rows || []).map((r) => ({
      scope: r.scope,
      targetId: r.targetId || '',
      varKey: r.varKey,
      value: String(r.value ?? ''),
      updatedAt: r.updatedAt,
    }));
  } catch (err) {
    console.warn('[DB] listCustomVars hata:', err.message);
    return [];
  }
}

async function deleteCustomVar(guildId, scope = 'USER', targetId = '', varKey = '') {
  const cleanKey = sanitizeCustomVarKey(varKey);
  if (!guildId || !cleanKey) return false;
  const cleanScope = scope === 'SERVER' ? 'SERVER' : 'USER';
  const cleanTarget = cleanScope === 'SERVER' ? '' : String(targetId || '');
  const memKey = `${guildId}:${cleanScope}:${cleanTarget}:${cleanKey}`;
  customGuildVarMemory.delete(memKey);

  const db = getPool();
  if (!db) return true;

  await ensureTable(db);
  try {
    await db.query(
      'DELETE FROM "CustomGuildVar" WHERE "guildId" = $1 AND "scope" = $2 AND "targetId" = $3 AND "varKey" = $4',
      [String(guildId), cleanScope, cleanTarget, cleanKey]
    );
    return true;
  } catch (err) {
    console.warn('[DB] deleteCustomVar hata:', err.message);
    return false;
  }
}

async function getCustomMessages(guildId) {
  if (!guildId) return [];

  const db = getPool();
  if (!db) {
    return customMessageMemoryCache.get(guildId) || [];
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "CustomMessage" WHERE "guildId" = $1 ORDER BY "createdAt" DESC',
      [guildId]
    );
    const rows = (res.rows || []).map((row) => ({
      id: row.id,
      guildId: row.guildId,
      channelId: row.channelId,
      messageId: row.messageId,
      name: row.name || 'Yeni Mesaj',
      messageType: row.messageType || 'CONTAINER',
      normalContent: row.normalContent || '',
      embedTitle: row.embedTitle || '',
      embedDescription: row.embedDescription || '',
      embedColor: row.embedColor || '#5865F2',
      embedAuthor: row.embedAuthor || '',
      embedFooter: row.embedFooter || '',
      embedImage: row.embedImage || '',
      embedThumbnail: row.embedThumbnail || '',
      containerTitle: row.containerTitle || '',
      containerText: row.containerText || '',
      containerSubText: row.containerSubText || '',
      containerColor: row.containerColor || '#5865F2',
      hasButton: Boolean(row.hasButton),
      buttonType: row.buttonType || 'LINK',
      buttonText: row.buttonText || '',
      buttonEmoji: row.buttonEmoji || '',
      buttonStyle: row.buttonStyle || 'PRIMARY',
      buttonUrl: row.buttonUrl || '',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
    customMessageMemoryCache.set(guildId, rows);
    return rows;
  } catch (err) {
    console.warn(`[DB] getCustomMessages (${guildId}) hata:`, err.message);
    return customMessageMemoryCache.get(guildId) || [];
  }
}

async function saveCustomMessage(record) {
  if (!record || !record.guildId) return null;

  const db = getPool();
  const guildId = record.guildId;
  const id = record.id || `msg_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  const item = { ...record, id };

  // Update memory cache
  const list = customMessageMemoryCache.get(guildId) || [];
  const existingIdx = list.findIndex((m) => m.id === id || (m.messageId && m.messageId === record.messageId));
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...item, updatedAt: new Date() };
  } else {
    list.unshift({ ...item, createdAt: new Date(), updatedAt: new Date() });
  }
  customMessageMemoryCache.set(guildId, list);

  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "CustomMessage" (
          "id", "guildId", "channelId", "messageId", "name", "messageType",
          "normalContent", "embedTitle", "embedDescription", "embedColor", "embedAuthor", "embedFooter",
          "embedImage", "embedThumbnail",
          "containerTitle", "containerText", "containerSubText", "containerColor",
          "hasButton", "buttonType", "buttonText", "buttonEmoji", "buttonStyle", "buttonUrl",
          "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14,
          $15, $16, $17, $18,
          $19, $20, $21, $22, $23, $24,
          NOW(), NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "channelId" = EXCLUDED."channelId",
          "messageId" = EXCLUDED."messageId",
          "name" = EXCLUDED."name",
          "messageType" = EXCLUDED."messageType",
          "normalContent" = EXCLUDED."normalContent",
          "embedTitle" = EXCLUDED."embedTitle",
          "embedDescription" = EXCLUDED."embedDescription",
          "embedColor" = EXCLUDED."embedColor",
          "embedAuthor" = EXCLUDED."embedAuthor",
          "embedFooter" = EXCLUDED."embedFooter",
          "embedImage" = EXCLUDED."embedImage",
          "embedThumbnail" = EXCLUDED."embedThumbnail",
          "containerTitle" = EXCLUDED."containerTitle",
          "containerText" = EXCLUDED."containerText",
          "containerSubText" = EXCLUDED."containerSubText",
          "containerColor" = EXCLUDED."containerColor",
          "hasButton" = EXCLUDED."hasButton",
          "buttonType" = EXCLUDED."buttonType",
          "buttonText" = EXCLUDED."buttonText",
          "buttonEmoji" = EXCLUDED."buttonEmoji",
          "buttonStyle" = EXCLUDED."buttonStyle",
          "buttonUrl" = EXCLUDED."buttonUrl",
          "updatedAt" = NOW()
      `, [
        id, guildId, item.channelId, item.messageId, item.name || 'Yeni Mesaj', item.messageType || 'CONTAINER',
        item.normalContent ?? '', item.embedTitle ?? '', item.embedDescription ?? '', item.embedColor || '#5865F2', item.embedAuthor ?? '', item.embedFooter ?? '',
        item.embedImage ?? '', item.embedThumbnail ?? '',
        item.containerTitle ?? '', item.containerText ?? '', item.containerSubText ?? '', item.containerColor || '#5865F2',
        Boolean(item.hasButton), item.buttonType || 'LINK', item.buttonText ?? '', item.buttonEmoji ?? '', item.buttonStyle || 'PRIMARY', item.buttonUrl ?? ''
      ]);
    } catch (err) {
      console.warn(`⚠️ [DB] saveCustomMessage hata:`, err.message);
    }
  }

  return item;
}

async function deleteCustomMessage(guildId, id) {
  if (!guildId || !id) return false;

  const db = getPool();
  const list = customMessageMemoryCache.get(guildId) || [];
  customMessageMemoryCache.set(guildId, list.filter((m) => m.id !== id && m.messageId !== id));

  if (db) {
    try {
      await ensureTable(db);
      await db.query('DELETE FROM "CustomMessage" WHERE "guildId" = $1 AND ("id" = $2 OR "messageId" = $2)', [guildId, id]);
    } catch (err) {
      console.warn(`⚠️ [DB] deleteCustomMessage hata:`, err.message);
    }
  }

  return true;
}

async function getModLogSettings(guildId) {
  if (!guildId) return null;

  const cacheKey = `modlog:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return modLogMemoryCache.get(guildId) || null;
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "ModLogSettings" WHERE "id" = $1 LIMIT 1', [guildId]);
    if (res.rows && res.rows.length > 0) {
      const row = res.rows[0];
      const normalized = {
        id: row.id,
        enabled: Boolean(row.enabled),
        channelId: row.channelId || null,
        messageType: row.messageType || 'CONTAINER',
        logMessageDelete: row.logMessageDelete !== false,
        logMessageEdit: row.logMessageEdit !== false,
        logMemberJoin: row.logMemberJoin !== false,
        logMemberLeave: row.logMemberLeave !== false,
        logMemberUpdate: row.logMemberUpdate !== false,
        logRoleEvents: row.logRoleEvents !== false,
        logChannelEvents: row.logChannelEvents !== false,
        logVoiceEvents: row.logVoiceEvents !== false,
        logModEvents: row.logModEvents !== false,
        logEmojiEvents: Boolean(row.logEmojiEvents),
        ignoredChannels: row.ignoredChannels || '',
        ignoreBots: row.ignoreBots !== false,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
      modLogMemoryCache.set(guildId, normalized);
      setHotCache(cacheKey, normalized);
      return normalized;
    }
    setHotCache(cacheKey, null);
    return null;
  } catch (err) {
    console.warn(`[DB] getModLogSettings (${guildId}) hata:`, err.message);
  }

  return modLogMemoryCache.get(guildId) || null;
}

async function saveModLogSettings(guildId, settings) {
  if (!guildId || !settings) return null;

  const db = getPool();
  const normalized = {
    id: guildId,
    enabled: Boolean(settings.enabled),
    channelId: settings.channelId || null,
    messageType: settings.messageType || 'CONTAINER',
    logMessageDelete: settings.logMessageDelete !== false,
    logMessageEdit: settings.logMessageEdit !== false,
    logMemberJoin: settings.logMemberJoin !== false,
    logMemberLeave: settings.logMemberLeave !== false,
    logMemberUpdate: settings.logMemberUpdate !== false,
    logRoleEvents: settings.logRoleEvents !== false,
    logChannelEvents: settings.logChannelEvents !== false,
    logVoiceEvents: settings.logVoiceEvents !== false,
    logModEvents: settings.logModEvents !== false,
    logEmojiEvents: Boolean(settings.logEmojiEvents),
    ignoredChannels: settings.ignoredChannels || '',
    ignoreBots: settings.ignoreBots !== false,
  };

  modLogMemoryCache.set(guildId, normalized);

  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "ModLogSettings" (
          "id", "enabled", "channelId", "messageType",
          "logMessageDelete", "logMessageEdit", "logMemberJoin", "logMemberLeave",
          "logMemberUpdate", "logRoleEvents", "logChannelEvents", "logVoiceEvents",
          "logModEvents", "logEmojiEvents", "ignoredChannels", "ignoreBots",
          "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4,
          $5, $6, $7, $8,
          $9, $10, $11, $12,
          $13, $14, $15, $16,
          NOW(), NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "channelId" = EXCLUDED."channelId",
          "messageType" = EXCLUDED."messageType",
          "logMessageDelete" = EXCLUDED."logMessageDelete",
          "logMessageEdit" = EXCLUDED."logMessageEdit",
          "logMemberJoin" = EXCLUDED."logMemberJoin",
          "logMemberLeave" = EXCLUDED."logMemberLeave",
          "logMemberUpdate" = EXCLUDED."logMemberUpdate",
          "logRoleEvents" = EXCLUDED."logRoleEvents",
          "logChannelEvents" = EXCLUDED."logChannelEvents",
          "logVoiceEvents" = EXCLUDED."logVoiceEvents",
          "logModEvents" = EXCLUDED."logModEvents",
          "logEmojiEvents" = EXCLUDED."logEmojiEvents",
          "ignoredChannels" = EXCLUDED."ignoredChannels",
          "ignoreBots" = EXCLUDED."ignoreBots",
          "updatedAt" = NOW()
      `, [
        guildId, normalized.enabled, normalized.channelId, normalized.messageType,
        normalized.logMessageDelete, normalized.logMessageEdit, normalized.logMemberJoin, normalized.logMemberLeave,
        normalized.logMemberUpdate, normalized.logRoleEvents, normalized.logChannelEvents, normalized.logVoiceEvents,
        normalized.logModEvents, normalized.logEmojiEvents, normalized.ignoredChannels, normalized.ignoreBots,
      ]);
      logger.db(`ModLogSettings senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveModLogSettings hata:`, err.message);
    }
  }

  setHotCache(`modlog:${guildId}`, normalized);
  return normalized;
}

// ==========================================
// 6. KAYIT SİSTEMİ (REGISTER SYSTEM)
// ==========================================

async function getRegisterSettings(guildId) {
  if (!guildId) return null;

  const db = getPool();
  if (!db) {
    return registerMemoryCache.get(guildId) || null;
  }

  await ensureTable(db);

  try {
    const res = await db.query('SELECT * FROM "RegisterSettings" WHERE "id" = $1 LIMIT 1', [guildId]);
    if (res.rows.length > 0) {
      registerMemoryCache.set(guildId, res.rows[0]);
      return res.rows[0];
    }
    return registerMemoryCache.get(guildId) || null;
  } catch (err) {
    console.warn(`⚠️ [DB] getRegisterSettings hata (${guildId}):`, err.message);
    return registerMemoryCache.get(guildId) || null;
  }
}

async function saveRegisterSettings(guildId, settings) {
  if (!guildId) return null;

  const current = (await getRegisterSettings(guildId)) || {};
  const normalized = {
    id: guildId,
    enabled: typeof settings.enabled === 'boolean' ? settings.enabled : (current.enabled || false),
    registerChannelId: settings.registerChannelId !== undefined ? settings.registerChannelId : (current.registerChannelId || null),
    chatChannelId: settings.chatChannelId !== undefined ? settings.chatChannelId : (current.chatChannelId || null),
    staffRoleId: settings.staffRoleId !== undefined ? settings.staffRoleId : (current.staffRoleId || null),
    unregisteredRoleId: settings.unregisteredRoleId !== undefined ? settings.unregisteredRoleId : (current.unregisteredRoleId || null),
    genderMode: typeof settings.genderMode === 'boolean' ? settings.genderMode : (current.genderMode !== undefined ? current.genderMode : true),
    maleRoleId: settings.maleRoleId !== undefined ? settings.maleRoleId : (current.maleRoleId || null),
    femaleRoleId: settings.femaleRoleId !== undefined ? settings.femaleRoleId : (current.femaleRoleId || null),
    registeredRoleId: settings.registeredRoleId !== undefined ? settings.registeredRoleId : (current.registeredRoleId || null),
    autoRename: typeof settings.autoRename === 'boolean' ? settings.autoRename : (current.autoRename !== undefined ? current.autoRename : true),
    nameFormat: settings.nameFormat || current.nameFormat || '{isim} | {yaş}',
    ageRequired: typeof settings.ageRequired === 'boolean' ? settings.ageRequired : (current.ageRequired || false),
    welcomePingText: settings.welcomePingText !== undefined ? settings.welcomePingText : (current.welcomePingText || '{yetkilirol}, {kullanıcı} sunucuya giriş yaptı.'),
    welcomeTitle: settings.welcomeTitle !== undefined ? settings.welcomeTitle : (current.welcomeTitle || '👋 Yeni Bir Kullanıcı Katıldı, {kullanıcıadı}!'),
    welcomeSubtitle: settings.welcomeSubtitle !== undefined ? settings.welcomeSubtitle : (current.welcomeSubtitle || '{sunucuadı}'),
    welcomeDescription: settings.welcomeDescription !== undefined ? settings.welcomeDescription : (current.welcomeDescription || '{sunucuadı} sunucumuza hoş geldin **{kullanıcıadı}**!\nSeninle birlikte **{üyesayısı}** kişiyiz. Kayıt olmak için {yetkilirol} rolündeki yetkililerimizi beklemen yeterlidir.'),
    welcomeColor: settings.welcomeColor || current.welcomeColor || '#3B82F6',
    welcomeFooter: settings.welcomeFooter !== undefined ? settings.welcomeFooter : (current.welcomeFooter || 'Midnight Kayıt Sistemi'),
    successTitle: settings.successTitle !== undefined ? settings.successTitle : (current.successTitle || 'Kayıt Yapıldı!'),
    successColor: settings.successColor || current.successColor || '#10B981',
    chatWelcomeTitle: settings.chatWelcomeTitle !== undefined ? settings.chatWelcomeTitle : (current.chatWelcomeTitle || 'Kayıt Yapıldı!'),
    chatWelcomeText: settings.chatWelcomeText !== undefined ? settings.chatWelcomeText : (current.chatWelcomeText || '{kullanıcı} aramıza {roller} rolleriyle katıldı.\n\n• **Kaydı Gerçekleştiren Yetkili:** {yetkili}\n• **Aramıza Hoş Geldin:** {kullanıcı}'),
    chatWelcomeColor: settings.chatWelcomeColor || current.chatWelcomeColor || '#8B5CF6',
    chatWelcomeFooter: settings.chatWelcomeFooter !== undefined ? settings.chatWelcomeFooter : (current.chatWelcomeFooter || 'Midnight Kayıt Sistemi'),
    updatedAt: new Date(),
  };

  registerMemoryCache.set(guildId, normalized);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "RegisterSettings" (
          "id", "enabled", "registerChannelId", "chatChannelId", "staffRoleId", "unregisteredRoleId",
          "genderMode", "maleRoleId", "femaleRoleId", "registeredRoleId", "autoRename", "nameFormat", "ageRequired",
          "welcomePingText", "welcomeTitle", "welcomeSubtitle", "welcomeDescription", "welcomeColor", "welcomeFooter",
          "successTitle", "successColor", "chatWelcomeTitle", "chatWelcomeText", "chatWelcomeColor", "chatWelcomeFooter", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "registerChannelId" = EXCLUDED."registerChannelId",
          "chatChannelId" = EXCLUDED."chatChannelId",
          "staffRoleId" = EXCLUDED."staffRoleId",
          "unregisteredRoleId" = EXCLUDED."unregisteredRoleId",
          "genderMode" = EXCLUDED."genderMode",
          "maleRoleId" = EXCLUDED."maleRoleId",
          "femaleRoleId" = EXCLUDED."femaleRoleId",
          "registeredRoleId" = EXCLUDED."registeredRoleId",
          "autoRename" = EXCLUDED."autoRename",
          "nameFormat" = EXCLUDED."nameFormat",
          "ageRequired" = EXCLUDED."ageRequired",
          "welcomePingText" = EXCLUDED."welcomePingText",
          "welcomeTitle" = EXCLUDED."welcomeTitle",
          "welcomeSubtitle" = EXCLUDED."welcomeSubtitle",
          "welcomeDescription" = EXCLUDED."welcomeDescription",
          "welcomeColor" = EXCLUDED."welcomeColor",
          "welcomeFooter" = EXCLUDED."welcomeFooter",
          "successTitle" = EXCLUDED."successTitle",
          "successColor" = EXCLUDED."successColor",
          "chatWelcomeTitle" = EXCLUDED."chatWelcomeTitle",
          "chatWelcomeText" = EXCLUDED."chatWelcomeText",
          "chatWelcomeColor" = EXCLUDED."chatWelcomeColor",
          "chatWelcomeFooter" = EXCLUDED."chatWelcomeFooter",
          "updatedAt" = NOW()
      `, [
        guildId, normalized.enabled, normalized.registerChannelId, normalized.chatChannelId,
        normalized.staffRoleId, normalized.unregisteredRoleId, normalized.genderMode,
        normalized.maleRoleId, normalized.femaleRoleId, normalized.registeredRoleId,
        normalized.autoRename, normalized.nameFormat, normalized.ageRequired,
        normalized.welcomePingText, normalized.welcomeTitle, normalized.welcomeSubtitle,
        normalized.welcomeDescription, normalized.welcomeColor, normalized.welcomeFooter,
        normalized.successTitle, normalized.successColor, normalized.chatWelcomeTitle,
        normalized.chatWelcomeText, normalized.chatWelcomeColor, normalized.chatWelcomeFooter,
      ]);
      logger.db(`RegisterSettings senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveRegisterSettings hata:`, err.message);
    }
  }

  return normalized;
}

async function incrementStaffRegisterStat(guildId, staffId, type = 'male') {
  if (!guildId || !staffId) return null;

  const key = `${guildId}:${staffId}`;
  const current = registerStaffMemoryCache.get(key) || {
    guildId,
    staffId,
    maleCount: 0,
    femaleCount: 0,
    normalCount: 0,
    totalCount: 0,
  };

  if (type === 'male') current.maleCount++;
  else if (type === 'female') current.femaleCount++;
  else current.normalCount++;
  current.totalCount++;

  registerStaffMemoryCache.set(key, current);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      const isMale = type === 'male' ? 1 : 0;
      const isFemale = type === 'female' ? 1 : 0;
      const isNormal = type === 'normal' ? 1 : 0;
      const id = `${guildId}_${staffId}`;

      await db.query(`
        INSERT INTO "RegisterStaffStat" ("id", "guildId", "staffId", "maleCount", "femaleCount", "normalCount", "totalCount", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, 1, NOW())
        ON CONFLICT ("guildId", "staffId") DO UPDATE SET
          "maleCount" = "RegisterStaffStat"."maleCount" + $4,
          "femaleCount" = "RegisterStaffStat"."femaleCount" + $5,
          "normalCount" = "RegisterStaffStat"."normalCount" + $6,
          "totalCount" = "RegisterStaffStat"."totalCount" + 1,
          "updatedAt" = NOW()
      `, [id, guildId, staffId, isMale, isFemale, isNormal]);
    } catch (err) {
      console.warn(`⚠️ [DB] incrementStaffRegisterStat hata:`, err.message);
    }
  }

  return current;
}

async function getStaffRegisterStat(guildId, staffId) {
  if (!guildId || !staffId) return null;

  const key = `${guildId}:${staffId}`;
  const db = getPool();
  if (!db) {
    return registerStaffMemoryCache.get(key) || { maleCount: 0, femaleCount: 0, normalCount: 0, totalCount: 0 };
  }

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "RegisterStaffStat" WHERE "guildId" = $1 AND "staffId" = $2 LIMIT 1', [guildId, staffId]);
    if (res.rows.length > 0) {
      registerStaffMemoryCache.set(key, res.rows[0]);
      return res.rows[0];
    }
    return registerStaffMemoryCache.get(key) || { maleCount: 0, femaleCount: 0, normalCount: 0, totalCount: 0 };
  } catch (err) {
    return registerStaffMemoryCache.get(key) || { maleCount: 0, femaleCount: 0, normalCount: 0, totalCount: 0 };
  }
}

const clanTagMemoryCache = new Map();

const defaultClanTagSettings = (guildId) => ({
  id: guildId,
  enabled: false,
  roleId: '',
  logChannelId: '',
  tagText: '',
  checkClanTag: true,
  checkNameTag: false,
  messageType: 'CONTAINER',
  addMessageTitle: '🎗️ Sunucu Etiketi Alındı!',
  addMessageDesc: '<kullanıcı> sunucu etiketimizi profiline eklediği için yetkilendirildi.',
  removeMessageTitle: '🎗️ Sunucu Etiketi Çıkarıldı',
  removeMessageDesc: '<kullanıcı> sunucu etiketini profilinden çıkardığı için yetkileri alındı.',
});

async function getClanTagSettings(guildId) {
  if (!guildId) return null;

  const db = getPool();
  if (!db) {
    return clanTagMemoryCache.get(guildId) || defaultClanTagSettings(guildId);
  }

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "ClanTagSettings" WHERE "id" = $1 LIMIT 1', [guildId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      const merged = { ...defaultClanTagSettings(guildId), ...row };
      clanTagMemoryCache.set(guildId, merged);
      return merged;
    }
    const def = defaultClanTagSettings(guildId);
    clanTagMemoryCache.set(guildId, def);
    return def;
  } catch (err) {
    console.warn(`⚠️ [DB] getClanTagSettings hata (${guildId}):`, err.message);
    return clanTagMemoryCache.get(guildId) || defaultClanTagSettings(guildId);
  }
}

async function saveClanTagSettings(guildId, data) {
  if (!guildId) return null;

  const existing = await getClanTagSettings(guildId);
  const normalized = {
    ...existing,
    ...data,
    id: guildId,
    enabled: Boolean(data.enabled),
    roleId: data.roleId || '',
    logChannelId: data.logChannelId || '',
    tagText: data.tagText || '',
    checkClanTag: data.checkClanTag !== undefined ? Boolean(data.checkClanTag) : true,
    checkNameTag: data.checkNameTag !== undefined ? Boolean(data.checkNameTag) : false,
    messageType: data.messageType || 'CONTAINER',
    addMessageTitle: data.addMessageTitle || '🎗️ Sunucu Etiketi Alındı!',
    addMessageDesc: data.addMessageDesc || '<kullanıcı> sunucu etiketimizi profiline eklediği için yetkilendirildi.',
    removeMessageTitle: data.removeMessageTitle || '🎗️ Sunucu Etiketi Çıkarıldı',
    removeMessageDesc: data.removeMessageDesc || '<kullanıcı> sunucu etiketini profilinden çıkardığı için yetkileri alındı.',
  };

  clanTagMemoryCache.set(guildId, normalized);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "ClanTagSettings" (
          "id", "enabled", "roleId", "logChannelId", "tagText",
          "checkClanTag", "checkNameTag", "messageType",
          "addMessageTitle", "addMessageDesc", "removeMessageTitle", "removeMessageDesc", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "roleId" = EXCLUDED."roleId",
          "logChannelId" = EXCLUDED."logChannelId",
          "tagText" = EXCLUDED."tagText",
          "checkClanTag" = EXCLUDED."checkClanTag",
          "checkNameTag" = EXCLUDED."checkNameTag",
          "messageType" = EXCLUDED."messageType",
          "addMessageTitle" = EXCLUDED."addMessageTitle",
          "addMessageDesc" = EXCLUDED."addMessageDesc",
          "removeMessageTitle" = EXCLUDED."removeMessageTitle",
          "removeMessageDesc" = EXCLUDED."removeMessageDesc",
          "updatedAt" = NOW()
      `, [
        guildId, normalized.enabled, normalized.roleId, normalized.logChannelId, normalized.tagText,
        normalized.checkClanTag, normalized.checkNameTag, normalized.messageType,
        normalized.addMessageTitle, normalized.addMessageDesc, normalized.removeMessageTitle, normalized.removeMessageDesc,
      ]);
      logger.db(`ClanTagSettings senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveClanTagSettings hata:`, err.message);
    }
  }

  return normalized;
}

// ----------------------------------------------------
// BUTON ROL SİSTEMİ (TOGGLE & MODAL ÖZEL ROL)
// ----------------------------------------------------
const buttonRolePanelsMemoryCache = new Map();
const userCustomRolesMemoryCache = new Map();

async function getButtonRolePanels(guildId) {
  if (!guildId) return [];

  const db = getPool();
  if (!db) {
    const list = [];
    for (const panel of buttonRolePanelsMemoryCache.values()) {
      if (panel.guildId === guildId) list.push(panel);
    }
    return list;
  }

  try {
    await ensureTable(db);
    const res = await db.query(
      'SELECT * FROM "ButtonRolePanel" WHERE "guildId" = $1 ORDER BY "createdAt" DESC',
      [guildId]
    );
    const panels = res.rows.map((row) => ({
      ...row,
      buttons: typeof row.buttons === 'string' ? JSON.parse(row.buttons || '[]') : (row.buttons || []),
    }));

    for (const p of panels) {
      buttonRolePanelsMemoryCache.set(p.id, p);
    }
    return panels;
  } catch (err) {
    console.warn(`⚠️ [DB] getButtonRolePanels hata (${guildId}):`, err.message);
    const list = [];
    for (const panel of buttonRolePanelsMemoryCache.values()) {
      if (panel.guildId === guildId) list.push(panel);
    }
    return list;
  }
}

async function getButtonRolePanel(panelId) {
  if (!panelId) return null;

  if (buttonRolePanelsMemoryCache.has(panelId)) {
    return buttonRolePanelsMemoryCache.get(panelId);
  }

  const db = getPool();
  if (!db) return null;

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "ButtonRolePanel" WHERE "id" = $1 LIMIT 1', [panelId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      const panel = {
        ...row,
        buttons: typeof row.buttons === 'string' ? JSON.parse(row.buttons || '[]') : (row.buttons || []),
      };
      buttonRolePanelsMemoryCache.set(panelId, panel);
      return panel;
    }
    return null;
  } catch (err) {
    console.warn(`⚠️ [DB] getButtonRolePanel hata (${panelId}):`, err.message);
    return null;
  }
}

async function saveButtonRolePanel(guildId, data) {
  if (!guildId) return null;

  const id = data.id || `brp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const existing = (await getButtonRolePanel(id)) || {};

  const normalized = {
    ...existing,
    ...data,
    id,
    guildId,
    name: data.name || existing.name || 'Rol Alma Paneli',
    title: data.title || existing.title || 'Rol Alma Paneli',
    description: data.description !== undefined ? data.description : (existing.description || 'Aşağıdaki butonları kullanarak rol alabilirsiniz.'),
    mode: data.mode || existing.mode || 'TOGGLE', // 'TOGGLE' | 'MODAL'
    messageType: data.messageType || existing.messageType || 'CONTAINER', // 'CONTAINER' | 'EMBED'
    accentColor: data.accentColor || existing.accentColor || '#5865F2',
    channelId: data.channelId || existing.channelId || null,
    messageId: data.messageId || existing.messageId || null,
    buttons: Array.isArray(data.buttons) ? data.buttons : (existing.buttons || []),
    buttonLabel: data.buttonLabel || existing.buttonLabel || '🏆 Özel Rolünü Ayarla',
    buttonEmoji: data.buttonEmoji !== undefined ? data.buttonEmoji : (existing.buttonEmoji || '🏆'),
    buttonStyle: data.buttonStyle || existing.buttonStyle || 'SUCCESS',
    modalTitle: data.modalTitle || existing.modalTitle || 'Özel Rol Ayarları',
    requiredRoleId: data.requiredRoleId || existing.requiredRoleId || null,
    baseRoleId: data.baseRoleId || existing.baseRoleId || null,
    allowGradient: data.allowGradient !== undefined ? Boolean(data.allowGradient) : (existing.allowGradient !== false),
    updatedAt: new Date(),
  };

  buttonRolePanelsMemoryCache.set(id, normalized);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "ButtonRolePanel" (
          "id", "guildId", "name", "title", "description", "mode", "messageType",
          "accentColor", "channelId", "messageId", "buttons", "buttonLabel",
          "buttonEmoji", "buttonStyle", "modalTitle", "requiredRoleId", "baseRoleId",
          "allowGradient", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "name" = EXCLUDED."name",
          "title" = EXCLUDED."title",
          "description" = EXCLUDED."description",
          "mode" = EXCLUDED."mode",
          "messageType" = EXCLUDED."messageType",
          "accentColor" = EXCLUDED."accentColor",
          "channelId" = EXCLUDED."channelId",
          "messageId" = EXCLUDED."messageId",
          "buttons" = EXCLUDED."buttons",
          "buttonLabel" = EXCLUDED."buttonLabel",
          "buttonEmoji" = EXCLUDED."buttonEmoji",
          "buttonStyle" = EXCLUDED."buttonStyle",
          "modalTitle" = EXCLUDED."modalTitle",
          "requiredRoleId" = EXCLUDED."requiredRoleId",
          "baseRoleId" = EXCLUDED."baseRoleId",
          "allowGradient" = EXCLUDED."allowGradient",
          "updatedAt" = NOW()
      `, [
        normalized.id, normalized.guildId, normalized.name, normalized.title, normalized.description,
        normalized.mode, normalized.messageType, normalized.accentColor, normalized.channelId,
        normalized.messageId, JSON.stringify(normalized.buttons), normalized.buttonLabel,
        normalized.buttonEmoji, normalized.buttonStyle, normalized.modalTitle,
        normalized.requiredRoleId, normalized.baseRoleId, normalized.allowGradient
      ]);
      logger.db(`ButtonRolePanel (${id}) senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveButtonRolePanel hata (${id}):`, err.message);
    }
  }

  return normalized;
}

async function deleteButtonRolePanel(guildId, panelId) {
  if (!panelId) return false;

  buttonRolePanelsMemoryCache.delete(panelId);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query('DELETE FROM "ButtonRolePanel" WHERE "id" = $1 AND "guildId" = $2', [panelId, guildId]);
      return true;
    } catch (err) {
      console.warn(`⚠️ [DB] deleteButtonRolePanel hata (${panelId}):`, err.message);
      return false;
    }
  }
  return true;
}

// ----------------------------------------------------
// USER CUSTOM ROLE (KULLANICI ÖZEL ROLLERİ)
// ----------------------------------------------------
async function getUserCustomRole(guildId, userId, panelId) {
  if (!guildId || !userId || !panelId) return null;
  const key = `${guildId}:${userId}:${panelId}`;

  if (userCustomRolesMemoryCache.has(key)) {
    return userCustomRolesMemoryCache.get(key);
  }

  const db = getPool();
  if (!db) return null;

  try {
    await ensureTable(db);
    const res = await db.query(
      'SELECT * FROM "UserCustomRole" WHERE "guildId" = $1 AND "userId" = $2 AND "panelId" = $3 LIMIT 1',
      [guildId, userId, panelId]
    );
    if (res.rows.length > 0) {
      const row = res.rows[0];
      userCustomRolesMemoryCache.set(key, row);
      return row;
    }
    return null;
  } catch (err) {
    console.warn(`⚠️ [DB] getUserCustomRole hata:`, err.message);
    return null;
  }
}

async function saveUserCustomRole({ guildId, userId, panelId, roleId, roleName, primaryColor, secondaryColor }) {
  if (!guildId || !userId || !panelId || !roleId) return null;
  const key = `${guildId}:${userId}:${panelId}`;
  const id = `ucr_${guildId}_${userId}_${panelId}`;

  const record = {
    id,
    guildId,
    userId,
    panelId,
    roleId,
    roleName: roleName || '',
    primaryColor: primaryColor || '',
    secondaryColor: secondaryColor || null,
    updatedAt: new Date(),
  };

  userCustomRolesMemoryCache.set(key, record);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "UserCustomRole" (
          "id", "guildId", "userId", "panelId", "roleId", "roleName", "primaryColor", "secondaryColor", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
        ON CONFLICT ("guildId", "userId", "panelId") DO UPDATE SET
          "roleId" = EXCLUDED."roleId",
          "roleName" = EXCLUDED."roleName",
          "primaryColor" = EXCLUDED."primaryColor",
          "secondaryColor" = EXCLUDED."secondaryColor",
          "updatedAt" = NOW()
      `, [id, guildId, userId, panelId, roleId, roleName, primaryColor, secondaryColor]);
    } catch (err) {
      console.warn(`⚠️ [DB] saveUserCustomRole hata:`, err.message);
    }
  }

  return record;
}

async function deleteUserCustomRole(guildId, userId, panelId) {
  const key = `${guildId}:${userId}:${panelId}`;
  userCustomRolesMemoryCache.delete(key);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(
        'DELETE FROM "UserCustomRole" WHERE "guildId" = $1 AND "userId" = $2 AND "panelId" = $3',
        [guildId, userId, panelId]
      );
    } catch (err) {}
  }
}

// ----------------------------------------------------
// TİCKET SİSTEMİ (DESTEK TALEBİ)
// ----------------------------------------------------
const ticketSettingsMemoryCache = new Map();
const ticketCasesMemoryCache = new Map();

const defaultTicketSettings = (guildId) => ({
  id: guildId,
  enabled: false,
  panelChannelId: '',
  panelMessageId: '',
  logChannelId: '',
  defaultStaffRoleId: '',
  defaultCategoryId: '',
  panelTitle: '🎫 Destek & Talep Sistemi',
  panelDescription: 'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.\nYetkili ekibimiz en kısa sürede size yardımcı olacaktır.',
  panelColor: '#5865F2',
  messageType: 'CONTAINER',
  menuPlaceholder: '📂 Bir destek kategorisi seçin...',
  maxOpenTickets: 1,
  ticketCounter: 0,
  categories: [
    {
      id: 'genel',
      label: 'Genel Destek',
      description: 'Sunucu ve genel sorularınız için destek alın.',
      emoji: '💬',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Yetkili ekibimiz birazdan burada olacak. Lütfen sorunuzu detaylı bir şekilde açıklayın.',
    },
    {
      id: 'satin_alim',
      label: 'Satın Alım & Ödeme',
      description: 'Ödeme, bağış veya VIP işlemleriniz için talep açın.',
      emoji: '💳',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Satın alım talebiniz alındı. Lütfen işlem dekontunuzu veya detayları iletin.',
    },
    {
      id: 'yetkili_basvuru',
      label: 'Yetkili Başvurusu',
      description: 'Ekibimize katılmak için başvuru yapın.',
      emoji: '🛡️',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Yetkili başvuru talebiniz açıldı. Lütfen yaşınızı, deneyimlerinizi ve kendinizi tanıtın.',
    },
    {
      id: 'sikayet',
      label: 'Şikayet & Bildirim',
      description: 'Kural ihlallerini veya sorunları bildirin.',
      emoji: '⚠️',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Şikayet talebiniz oluşturuldu. Lütfen şikayetçi olduğunuz kişiyi ve kanıtları iletin.',
    },
  ],
});

async function getTicketSettings(guildId) {
  if (!guildId) return null;

  const db = getPool();
  if (!db) {
    return ticketSettingsMemoryCache.get(guildId) || defaultTicketSettings(guildId);
  }

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "TicketSettings" WHERE "id" = $1 LIMIT 1', [guildId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      const merged = {
        ...defaultTicketSettings(guildId),
        ...row,
        categories: typeof row.categories === 'string' ? JSON.parse(row.categories || '[]') : (row.categories || []),
      };
      ticketSettingsMemoryCache.set(guildId, merged);
      return merged;
    }
    const def = defaultTicketSettings(guildId);
    ticketSettingsMemoryCache.set(guildId, def);
    return def;
  } catch (err) {
    console.warn(`⚠️ [DB] getTicketSettings hata (${guildId}):`, err.message);
    return ticketSettingsMemoryCache.get(guildId) || defaultTicketSettings(guildId);
  }
}

async function saveTicketSettings(guildId, data) {
  if (!guildId) return null;

  const existing = await getTicketSettings(guildId);
  const normalized = {
    ...existing,
    ...data,
    id: guildId,
    enabled: Boolean(data.enabled),
    panelChannelId: data.panelChannelId || '',
    panelMessageId: data.panelMessageId || '',
    logChannelId: data.logChannelId || '',
    defaultStaffRoleId: data.defaultStaffRoleId || '',
    defaultCategoryId: data.defaultCategoryId || '',
    panelTitle: data.panelTitle || '🎫 Destek & Talep Sistemi',
    panelDescription: data.panelDescription !== undefined ? data.panelDescription : 'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.\nYetkili ekibimiz en kısa sürede size yardımcı olacaktır.',
    panelColor: data.panelColor || '#5865F2',
    messageType: data.messageType || 'CONTAINER',
    menuPlaceholder: data.menuPlaceholder || '📂 Bir destek kategorisi seçin...',
    maxOpenTickets: Number(data.maxOpenTickets) || 1,
    ticketCounter: Number(data.ticketCounter !== undefined ? data.ticketCounter : existing.ticketCounter) || 0,
    categories: Array.isArray(data.categories) ? data.categories : (existing.categories || []),
    updatedAt: new Date(),
  };

  ticketSettingsMemoryCache.set(guildId, normalized);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "TicketSettings" (
          "id", "enabled", "panelChannelId", "panelMessageId", "logChannelId",
          "defaultStaffRoleId", "defaultCategoryId", "panelTitle", "panelDescription",
          "panelColor", "messageType", "menuPlaceholder", "maxOpenTickets", "ticketCounter",
          "categories", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "panelChannelId" = EXCLUDED."panelChannelId",
          "panelMessageId" = EXCLUDED."panelMessageId",
          "logChannelId" = EXCLUDED."logChannelId",
          "defaultStaffRoleId" = EXCLUDED."defaultStaffRoleId",
          "defaultCategoryId" = EXCLUDED."defaultCategoryId",
          "panelTitle" = EXCLUDED."panelTitle",
          "panelDescription" = EXCLUDED."panelDescription",
          "panelColor" = EXCLUDED."panelColor",
          "messageType" = EXCLUDED."messageType",
          "menuPlaceholder" = EXCLUDED."menuPlaceholder",
          "maxOpenTickets" = EXCLUDED."maxOpenTickets",
          "ticketCounter" = EXCLUDED."ticketCounter",
          "categories" = EXCLUDED."categories",
          "updatedAt" = NOW()
      `, [
        normalized.id, normalized.enabled, normalized.panelChannelId, normalized.panelMessageId,
        normalized.logChannelId, normalized.defaultStaffRoleId, normalized.defaultCategoryId,
        normalized.panelTitle, normalized.panelDescription, normalized.panelColor,
        normalized.messageType, normalized.menuPlaceholder, normalized.maxOpenTickets,
        normalized.ticketCounter, JSON.stringify(normalized.categories)
      ]);
      logger.db(`TicketSettings senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveTicketSettings hata:`, err.message);
    }
  }

  return normalized;
}

async function createTicketCase(data) {
  const id = data.id || `tkt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const record = {
    id,
    guildId: data.guildId,
    channelId: data.channelId,
    userId: data.userId,
    categoryId: data.categoryId || '',
    categoryName: data.categoryName || 'Genel Destek',
    ticketNumber: Number(data.ticketNumber) || 1,
    status: 'OPEN',
    closedBy: null,
    closedAt: null,
    transcriptUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  ticketCasesMemoryCache.set(id, record);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "TicketCase" (
          "id", "guildId", "channelId", "userId", "categoryId", "categoryName",
          "ticketNumber", "status", "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      `, [record.id, record.guildId, record.channelId, record.userId, record.categoryId, record.categoryName, record.ticketNumber, record.status]);
    } catch (err) {
      console.warn('⚠️ [DB] createTicketCase hata:', err.message);
    }
  }

  return record;
}

async function getTicketCase(caseId) {
  if (!caseId) return null;
  if (ticketCasesMemoryCache.has(caseId)) return ticketCasesMemoryCache.get(caseId);

  const db = getPool();
  if (!db) return null;

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "TicketCase" WHERE "id" = $1 LIMIT 1', [caseId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      ticketCasesMemoryCache.set(caseId, row);
      return row;
    }
    return null;
  } catch (err) {
    return null;
  }
}

async function getTicketCaseByChannel(channelId) {
  if (!channelId) return null;
  for (const c of ticketCasesMemoryCache.values()) {
    if (c.channelId === channelId) return c;
  }

  const db = getPool();
  if (!db) return null;

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "TicketCase" WHERE "channelId" = $1 LIMIT 1', [channelId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      ticketCasesMemoryCache.set(row.id, row);
      return row;
    }
    return null;
  } catch (err) {
    return null;
  }
}

async function getOpenTicketsByUser(guildId, userId) {
  if (!guildId || !userId) return [];
  const list = [];
  for (const c of ticketCasesMemoryCache.values()) {
    if (c.guildId === guildId && c.userId === userId && c.status === 'OPEN') {
      list.push(c);
    }
  }

  const db = getPool();
  if (!db) return list;

  try {
    await ensureTable(db);
    const res = await db.query(
      'SELECT * FROM "TicketCase" WHERE "guildId" = $1 AND "userId" = $2 AND "status" = $3',
      [guildId, userId, 'OPEN']
    );
    return res.rows;
  } catch (err) {
    return list;
  }
}

async function closeTicketCase(caseId, closedBy, transcriptUrl = null) {
  const existing = await getTicketCase(caseId);
  if (!existing) return null;

  const updated = {
    ...existing,
    status: 'CLOSED',
    closedBy,
    closedAt: new Date(),
    transcriptUrl: transcriptUrl || existing.transcriptUrl,
    updatedAt: new Date(),
  };

  ticketCasesMemoryCache.set(caseId, updated);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        UPDATE "TicketCase" SET
          "status" = 'CLOSED',
          "closedBy" = $1,
          "closedAt" = NOW(),
          "transcriptUrl" = $2,
          "updatedAt" = NOW()
        WHERE "id" = $3
      `, [closedBy, transcriptUrl, caseId]);
    } catch (err) {
      console.warn('⚠️ [DB] closeTicketCase hata:', err.message);
    }
  }

  return updated;
}

// ----------------------------------------------------
// GUARD & ANTİ-RAİD (KORUMA VE GÜVENLİK)
// ----------------------------------------------------
const guardSettingsMemoryCache = new Map();

const defaultGuardSettings = (guildId) => ({
  id: guildId,
  enabled: false,
  logChannelId: '',
  jailRoleId: '',
  exemptRoleIds: '',
  exemptChannelIds: '',

  // 1. Tuzak Kanalı
  honeypotEnabled: false,
  honeypotChannelId: '',
  honeypotAction: 'JAIL', // 'JAIL' | 'BAN' | 'KICK'

  // 2. Spam Koruması
  antiSpamEnabled: false,
  spamThreshold: 5, // 3 saniyede 5 mesaj
  spamAction: 'TIMEOUT', // 'TIMEOUT' | 'JAIL' | 'WARN'

  // 3. Küfür / Argo Koruması
  antiProfanityEnabled: false,
  customBlacklistWords: '',

  // 4. Büyük Harf Koruması
  antiCapsEnabled: false,
  capsPercentage: 70, // %70 üzeri büyük harf

  // 5. Fake / Yeni Hesap Koruması
  fakeAccountEnabled: false,
  minAccountAgeDays: 7, // 7 günden yeni hesaplar
  fakeAccountAction: 'JAIL', // 'JAIL' | 'KICK'

  // 6. Limit Koruması (Yetkili Eylemleri)
  rateLimitEnabled: false,
  maxChannelDeletes: 3, // 10 dakikada en fazla 3 kanal silme
  maxRoleDeletes: 3, // 10 dakikada en fazla 3 rol silme
  maxBans: 5, // 10 dakikada en fazla 5 ban
  rateLimitAction: 'STRIP_ROLES', // Yetkilerini al

  // 7. Reklam / Link Engelleyici
  antiLinkEnabled: false,
  blockInvites: true,
  blockAllLinks: false,
});

async function getGuardSettings(guildId) {
  if (!guildId) return null;

  const cacheKey = `guard:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return guardSettingsMemoryCache.get(guildId) || defaultGuardSettings(guildId);
  }

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "GuardSettings" WHERE "id" = $1 LIMIT 1', [guildId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      const merged = { ...defaultGuardSettings(guildId), ...row };
      guardSettingsMemoryCache.set(guildId, merged);
      setHotCache(cacheKey, merged);
      return merged;
    }
    const def = defaultGuardSettings(guildId);
    guardSettingsMemoryCache.set(guildId, def);
    setHotCache(cacheKey, def);
    return def;
  } catch (err) {
    console.warn(`⚠️ [DB] getGuardSettings hata (${guildId}):`, err.message);
    return guardSettingsMemoryCache.get(guildId) || defaultGuardSettings(guildId);
  }
}

async function saveGuardSettings(guildId, data) {
  if (!guildId) return null;

  const existing = await getGuardSettings(guildId);
  const normalized = {
    ...existing,
    ...data,
    id: guildId,
    enabled: Boolean(data.enabled),
    logChannelId: data.logChannelId || '',
    jailRoleId: data.jailRoleId || '',
    exemptRoleIds: data.exemptRoleIds || '',
    exemptChannelIds: data.exemptChannelIds || '',

    honeypotEnabled: Boolean(data.honeypotEnabled),
    honeypotChannelId: data.honeypotChannelId || '',
    honeypotAction: data.honeypotAction || 'JAIL',

    antiSpamEnabled: Boolean(data.antiSpamEnabled),
    spamThreshold: Number(data.spamThreshold) || 5,
    spamAction: data.spamAction || 'TIMEOUT',

    antiProfanityEnabled: Boolean(data.antiProfanityEnabled),
    customBlacklistWords: data.customBlacklistWords || '',

    antiCapsEnabled: Boolean(data.antiCapsEnabled),
    capsPercentage: Number(data.capsPercentage) || 70,

    fakeAccountEnabled: Boolean(data.fakeAccountEnabled),
    minAccountAgeDays: Number(data.minAccountAgeDays) || 7,
    fakeAccountAction: data.fakeAccountAction || 'JAIL',

    rateLimitEnabled: Boolean(data.rateLimitEnabled),
    maxChannelDeletes: Number(data.maxChannelDeletes) || 3,
    maxRoleDeletes: Number(data.maxRoleDeletes) || 3,
    maxBans: Number(data.maxBans) || 5,
    rateLimitAction: data.rateLimitAction || 'STRIP_ROLES',

    antiLinkEnabled: Boolean(data.antiLinkEnabled),
    blockInvites: Boolean(data.blockInvites !== false),
    blockAllLinks: Boolean(data.blockAllLinks),

    updatedAt: new Date(),
  };

  guardSettingsMemoryCache.set(guildId, normalized);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "GuardSettings" (
          "id", "enabled", "logChannelId", "jailRoleId", "exemptRoleIds", "exemptChannelIds",
          "honeypotEnabled", "honeypotChannelId", "honeypotAction",
          "antiSpamEnabled", "spamThreshold", "spamAction",
          "antiProfanityEnabled", "customBlacklistWords",
          "antiCapsEnabled", "capsPercentage",
          "fakeAccountEnabled", "minAccountAgeDays", "fakeAccountAction",
          "rateLimitEnabled", "maxChannelDeletes", "maxRoleDeletes", "maxBans", "rateLimitAction",
          "antiLinkEnabled", "blockInvites", "blockAllLinks", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "logChannelId" = EXCLUDED."logChannelId",
          "jailRoleId" = EXCLUDED."jailRoleId",
          "exemptRoleIds" = EXCLUDED."exemptRoleIds",
          "exemptChannelIds" = EXCLUDED."exemptChannelIds",
          "honeypotEnabled" = EXCLUDED."honeypotEnabled",
          "honeypotChannelId" = EXCLUDED."honeypotChannelId",
          "honeypotAction" = EXCLUDED."honeypotAction",
          "antiSpamEnabled" = EXCLUDED."antiSpamEnabled",
          "spamThreshold" = EXCLUDED."spamThreshold",
          "spamAction" = EXCLUDED."spamAction",
          "antiProfanityEnabled" = EXCLUDED."antiProfanityEnabled",
          "customBlacklistWords" = EXCLUDED."customBlacklistWords",
          "antiCapsEnabled" = EXCLUDED."antiCapsEnabled",
          "capsPercentage" = EXCLUDED."capsPercentage",
          "fakeAccountEnabled" = EXCLUDED."fakeAccountEnabled",
          "minAccountAgeDays" = EXCLUDED."minAccountAgeDays",
          "fakeAccountAction" = EXCLUDED."fakeAccountAction",
          "rateLimitEnabled" = EXCLUDED."rateLimitEnabled",
          "maxChannelDeletes" = EXCLUDED."maxChannelDeletes",
          "maxRoleDeletes" = EXCLUDED."maxRoleDeletes",
          "maxBans" = EXCLUDED."maxBans",
          "rateLimitAction" = EXCLUDED."rateLimitAction",
          "antiLinkEnabled" = EXCLUDED."antiLinkEnabled",
          "blockInvites" = EXCLUDED."blockInvites",
          "blockAllLinks" = EXCLUDED."blockAllLinks",
          "updatedAt" = NOW()
      `, [
        normalized.id, normalized.enabled, normalized.logChannelId, normalized.jailRoleId,
        normalized.exemptRoleIds, normalized.exemptChannelIds,
        normalized.honeypotEnabled, normalized.honeypotChannelId, normalized.honeypotAction,
        normalized.antiSpamEnabled, normalized.spamThreshold, normalized.spamAction,
        normalized.antiProfanityEnabled, normalized.customBlacklistWords,
        normalized.antiCapsEnabled, normalized.capsPercentage,
        normalized.fakeAccountEnabled, normalized.minAccountAgeDays, normalized.fakeAccountAction,
        normalized.rateLimitEnabled, normalized.maxChannelDeletes, normalized.maxRoleDeletes,
        normalized.maxBans, normalized.rateLimitAction,
        normalized.antiLinkEnabled, normalized.blockInvites, normalized.blockAllLinks
      ]);
      logger.db(`GuardSettings senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn(`⚠️ [DB] saveGuardSettings hata:`, err.message);
    }
  }

  setHotCache(`guard:${guildId}`, normalized);
  return normalized;
}


// ----------------------------------------------------
// DİNAMİK EKONOMİ & MAĞAZA (JOBS, RINGS, INVESTMENTS, SHOP)
// ----------------------------------------------------
const economySettingsMemoryCache = new Map();
const userEconomyMemoryCache = new Map();

const DEFAULT_JOBS = [
  { id: 'koylu', isim: 'Köylü', aciklama: 'Yeni başladın ama çok çalışkansın. Maaşına %5 bonus sağlar.', fiyat: 1000, bonusYuzdesi: 5, emoji: '🌾' },
  { id: 'torbaci', isim: 'Torbacı', aciklama: 'Sokakların karanlık yüzü... Riski büyük, parası tatlı. Maaşına %8 bonus sağlar.', fiyat: 2000, bonusYuzdesi: 8, emoji: '🕶️' },
  { id: 'garson', isim: 'Garson', aciklama: 'Bahşişlerle geçinmeye başladın. Maaşına %10 bonus sağlar.', fiyat: 3000, bonusYuzdesi: 10, emoji: '☕' },
  { id: 'kurye', isim: 'Kurye', aciklama: 'Paketleri yetiştirirken paranı da katlarsın. Maaşına %15 bonus sağlar.', fiyat: 7500, bonusYuzdesi: 15, emoji: '🛵' },
  { id: 'yazilimci', isim: 'Yazılımcı', aciklama: 'Kod yazmak altın madenidir. Maaşına %25 bonus sağlar.', fiyat: 15000, bonusYuzdesi: 25, emoji: '💻' },
  { id: 'doktor', isim: 'Doktor', aciklama: 'İnsanlara şifa, sana para. Maaşına %40 bonus sağlar.', fiyat: 35000, bonusYuzdesi: 40, emoji: '🩺' },
  { id: 'pilot', isim: 'Pilot', aciklama: 'Gökyüzünde para kazanırsın. Maaşına %60 bonus sağlar.', fiyat: 75000, bonusYuzdesi: 60, emoji: '✈️' },
  { id: 'mimar', isim: 'Mimar', aciklama: 'Şehirleri sen inşa edersin. Maaşına %80 bonus sağlar.', fiyat: 150000, bonusYuzdesi: 80, emoji: '📐' },
  { id: 'ceo', isim: 'CEO', aciklama: 'Dev bir markanın yüzüsün. Maaşına %120 bonus sağlar.', fiyat: 350000, bonusYuzdesi: 120, emoji: '👔' },
  { id: 'sirket_sahibi', isim: 'Şirket Sahibi', aciklama: 'Patron sensin! Paraya para demezsin. Maaşına %200 bonus sağlar.', fiyat: 800000, bonusYuzdesi: 200, emoji: '👑' }
];

const DEFAULT_RINGS = [
  { id: 'gumus_yuzuk', isim: 'Gümüş Yüzük', aciklama: 'Sade bir teklif yüzüğü. Evliyken sana ve eşine +%5 Yüzük Bonusu sağlar.', fiyat: 5000, bonusYuzdesi: 5, emoji: '💍' },
  { id: 'altin_yuzuk', isim: 'Altın Yüzük', aciklama: 'Parlak ve değerli bir yüzük. Evliyken sana ve eşine +%10 Yüzük Bonusu sağlar.', fiyat: 20000, bonusYuzdesi: 10, emoji: '✨' },
  { id: 'zumrut_yuzuk', isim: 'Zümrüt Yüzük', aciklama: 'Büyüleyici yeşil bir mücevher. Evliyken sana ve eşine +%15 Yüzük Bonusu sağlar.', fiyat: 50000, bonusYuzdesi: 15, emoji: '💚' },
  { id: 'yakut_yuzuk', isim: 'Yakut Yüzük', aciklama: 'Kan kırmızısı tutkulu bir yüzük. Evliyken sana ve eşine +%25 Yüzük Bonusu sağlar.', fiyat: 150000, bonusYuzdesi: 25, emoji: '❤️' },
  { id: 'pembe_elmas', isim: 'Pembe Elmas Yüzük', aciklama: 'Milyarderlerin seçimi! Evliyken sana ve eşine tam +%40 Yüzük Bonusu sağlar.', fiyat: 400000, bonusYuzdesi: 40, emoji: '💎' }
];

const DEFAULT_INVESTMENTS = [
  { id: 'otomat', isim: 'Kahve Otomatı', aciklama: 'Okul koridoruna koyarsın. Saatte 50 🪙 pasif gelir getirir.', fiyat: 10000, saatlikGelir: 50, riskOrani: 0.05, riskMesaji: 'Kahve otomatını serseriler kırmış ve içindeki bütün bozuklukları çalmışlar!' },
  { id: 'kripto_rig', isim: 'Kripto Madenciliği', aciklama: '7/24 çalışır. Saatte 200 🪙 pasif gelir getirir.', fiyat: 35000, saatlikGelir: 200, riskOrani: 0.20, riskMesaji: 'Kaçak elektrikten dolayı polis baskını yedin! Rüşvet vererek rigleri zor kurtardın ama hasılat gitti.' },
  { id: 'kiralik_daire', isim: 'Kiralık Daire', aciklama: 'Kiracıdan her saat başı düzenli 800 🪙 pasif gelir getirir.', fiyat: 120000, saatlikGelir: 800, riskOrani: 0.10, riskMesaji: 'Kiracı kirayı ödemeden kaçtı, üstelik evi de harabeye çevirmiş. Tadilat masrafları yüzünden kâr edemedin!' },
  { id: 'avm', isim: 'Alışveriş Merkezi', aciklama: 'Şehrin en işlek yeri! Saatte 3.000 🪙 devasa pasif gelir getirir.', fiyat: 400000, saatlikGelir: 3000, riskOrani: 0.05, riskMesaji: 'AVM\'de asılsız yangın alarmı çaldı, bütün gün dükkanlar kepenk kapattı ve hasılat yapılamadı.' },
  { id: 'fabrika', isim: 'Otomotiv Fabrikası', aciklama: 'Dev seri üretim tesisi. Saatte 12.000 🪙 pasif gelir getirir.', fiyat: 1500000, saatlikGelir: 12000, riskOrani: 0.08, riskMesaji: 'Fabrikada işçiler greve gitti ve montaj bantları saatlerce durdu!' },
  { id: 'luks_otel', isim: '5 Yıldızlı Lüks Otel', aciklama: 'Zenginlerin uğrak noktası. Saatte 45.000 🪙 pasif gelir getirir.', fiyat: 5000000, saatlikGelir: 45000, riskOrani: 0.06, riskMesaji: 'Otel mutfağında gıda zehirlenmesi skandalı patlak verdi, müşteri tazminatları kasayı boşalttı!' },
  { id: 'ozel_banka', isim: 'Özel Yatırım Bankası', aciklama: 'Parayı parayla kazanan finans devi. Saatte 150.000 🪙 pasif gelir getirir.', fiyat: 15000000, saatlikGelir: 150000, riskOrani: 0.05, riskMesaji: 'Borsa manipülasyonu iddiasıyla BDDK denetimi geldi, devasa idari ceza kesildi!' },
  { id: 'uzay_sirketi', isim: 'Uzay Madenciliği', aciklama: 'Asteroitlerden değerli maden çıkaran uzay ajansı. Saatte 600.000 🪙 kazandırır.', fiyat: 50000000, saatlikGelir: 600000, riskOrani: 0.04, riskMesaji: 'Maden taşıyan kargo mekiği atmosferde yandı ve değerli göktaşları kül oldu!' }
];

const DEFAULT_CHARMS = [
  { id: 'yonca_tilsimi', isim: 'Dört Yapraklı Yonca', aciklama: '1 saat boyunca kader havuzuna geçici +3 Şans Puanı (+%6 Şans) ekler.', fiyat: 35000, sureSaat: 1, tur: 'sans', puan: 3, emoji: '🍀' },
  { id: 'nazar_boncugu', isim: 'Nazar Boncuğu', aciklama: '24 saat boyunca üzerine atılan tüm kara büyü ve lanetleri tamamen engeller.', fiyat: 60000, sureSaat: 24, tur: 'koruma', emoji: '🧿' },
  { id: 'bereket_tilsimi', isim: 'Bereket Tılsımı', aciklama: '2 saat boyunca !çalış maaşına ve !topla işletme hasılatına ekstra +%25 kazanç sağlar.', fiyat: 85000, sureSaat: 2, tur: 'gelir', bonusYuzde: 25, emoji: '💰' },
  { id: 'yansima_aynasi', isim: 'Yansıma Aynası', aciklama: '12 saat boyunca sana lanet okuyan kişinin büyüsünü doğrudan kendisine geri yansıtır!', fiyat: 100000, sureSaat: 12, tur: 'yansima', emoji: '🪞' }
];

const DEFAULT_GAMES = [
  {
    id: 'yazitura',
    builtIn: true,
    enabled: true,
    isim: 'Yazı Tura',
    emoji: '🪙',
    command: '/yazitura',
    gameType: 'BUILTIN_COINFLIP',
    aciklama: 'Yazı tura atarak paranızı katlamayı deneyin.',
    minBet: 10,
    maxBet: 0,
    winChance: 50,
    multiplier: 2,
    cooldownSeconds: 0,
  },
  {
    id: 'blackjack',
    builtIn: true,
    enabled: true,
    isim: 'Blackjack 21',
    emoji: '🃏',
    command: '/blackjack',
    gameType: 'BUILTIN_BLACKJACK',
    aciklama: 'Krupiyere karşı 21 oynayarak paranızı katlayın.',
    minBet: 10,
    maxBet: 0,
    multiplier: 2,
    blackjackMultiplier: 2.5,
    cooldownSeconds: 0,
  },
  {
    id: 'mayintarlasi',
    builtIn: true,
    enabled: true,
    isim: 'Mayın Tarlası',
    emoji: '💣',
    command: '/mayintarlasi',
    gameType: 'BUILTIN_MINES',
    aciklama: 'Elmasları toplayıp mayınlara basmadan paranızı katlayın.',
    minBet: 10,
    maxBet: 0,
    houseEdge: 0.95,
    minMines: 1,
    maxMines: 14,
    cooldownSeconds: 0,
  },
];

function mergeDefaultGames(rawGames) {
  const list = Array.isArray(rawGames) ? rawGames : [];
  const builtIns = DEFAULT_GAMES.map((def) => {
    const saved = list.find((g) => g && g.id === def.id);
    return saved ? { ...def, ...saved, builtIn: true } : { ...def };
  });
  const customGames = list.filter(
    (g) => g && g.builtIn === false && !DEFAULT_GAMES.some((d) => d.id === g.id)
  );
  return [...builtIns, ...customGames];
}

const defaultEconomySettings = (guildId) => ({
  id: guildId,
  enabled: true,
  currencyName: 'Midnight Coin',
  currencyEmoji: '🪙',
  startBalance: 1000,
  dailyAmount: 1000,
  dailyCooldownHours: 24,
  workCooldownMinutes: 10,
  workMin: 250,
  workMax: 750,
  maxGambleBet: 100000,
  jobs: DEFAULT_JOBS,
  rings: DEFAULT_RINGS,
  investments: DEFAULT_INVESTMENTS,
  roles: [],
  charms: DEFAULT_CHARMS,
  games: DEFAULT_GAMES.map((g) => ({ ...g })),
});

async function getEconomySettings(guildId) {
  if (!guildId) return null;

  const db = getPool();
  if (!db) {
    return economySettingsMemoryCache.get(guildId) || defaultEconomySettings(guildId);
  }

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "EconomySettings" WHERE "id" = $1 LIMIT 1', [guildId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      const merged = {
        ...defaultEconomySettings(guildId),
        ...row,
        jobs: Array.isArray(row.jobs) && row.jobs.length > 0 ? row.jobs : DEFAULT_JOBS,
        rings: Array.isArray(row.rings) && row.rings.length > 0 ? row.rings : DEFAULT_RINGS,
        investments: Array.isArray(row.investments) && row.investments.length > 0 ? row.investments : DEFAULT_INVESTMENTS,
        roles: Array.isArray(row.roles) ? row.roles : [],
        charms: Array.isArray(row.charms) && row.charms.length > 0 ? row.charms : DEFAULT_CHARMS,
        games: mergeDefaultGames(row.games),
      };
      economySettingsMemoryCache.set(guildId, merged);
      return merged;
    }

    const def = defaultEconomySettings(guildId);
    economySettingsMemoryCache.set(guildId, def);
    return def;
  } catch (err) {
    console.warn('[DB] getEconomySettings hata:', err.message);
    return defaultEconomySettings(guildId);
  }
}

async function saveEconomySettings(guildId, data) {
  if (!guildId) return null;

  const current = (await getEconomySettings(guildId)) || defaultEconomySettings(guildId);
  const normalized = {
    ...current,
    ...data,
    id: guildId,
    enabled: data.enabled !== undefined ? Boolean(data.enabled) : true,
    currencyName: data.currencyName || 'Midnight Coin',
    currencyEmoji: data.currencyEmoji || '🪙',
    startBalance: Number(data.startBalance) || 1000,
    dailyAmount: Number(data.dailyAmount) || 1000,
    dailyCooldownHours: Number(data.dailyCooldownHours) || 24,
    workCooldownMinutes: Number(data.workCooldownMinutes) || 10,
    workMin: Number(data.workMin) || 250,
    workMax: Number(data.workMax) || 750,
    maxGambleBet: Number(data.maxGambleBet) || 100000,
    jobs: Array.isArray(data.jobs) ? data.jobs : current.jobs,
    rings: Array.isArray(data.rings) ? data.rings : current.rings,
    investments: Array.isArray(data.investments) ? data.investments : current.investments,
    roles: Array.isArray(data.roles) ? data.roles : current.roles,
    charms: Array.isArray(data.charms) ? data.charms : current.charms,
    games: Array.isArray(data.games) ? mergeDefaultGames(data.games) : mergeDefaultGames(current.games),
    updatedAt: new Date(),
  };

  economySettingsMemoryCache.set(guildId, normalized);

  const db = getPool();
  if (db) {
    try {
      await ensureTable(db);
      await db.query(`
        INSERT INTO "EconomySettings" (
          "id", "enabled", "currencyName", "currencyEmoji", "startBalance", "dailyAmount",
          "dailyCooldownHours", "workCooldownMinutes", "workMin", "workMax", "maxGambleBet",
          "jobs", "rings", "investments", "roles", "charms", "games", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "currencyName" = EXCLUDED."currencyName",
          "currencyEmoji" = EXCLUDED."currencyEmoji",
          "startBalance" = EXCLUDED."startBalance",
          "dailyAmount" = EXCLUDED."dailyAmount",
          "dailyCooldownHours" = EXCLUDED."dailyCooldownHours",
          "workCooldownMinutes" = EXCLUDED."workCooldownMinutes",
          "workMin" = EXCLUDED."workMin",
          "workMax" = EXCLUDED."workMax",
          "maxGambleBet" = EXCLUDED."maxGambleBet",
          "jobs" = EXCLUDED."jobs",
          "rings" = EXCLUDED."rings",
          "investments" = EXCLUDED."investments",
          "roles" = EXCLUDED."roles",
          "charms" = EXCLUDED."charms",
          "games" = EXCLUDED."games",
          "updatedAt" = NOW()
      `, [
        normalized.id, normalized.enabled, normalized.currencyName, normalized.currencyEmoji,
        normalized.startBalance, normalized.dailyAmount, normalized.dailyCooldownHours,
        normalized.workCooldownMinutes, normalized.workMin, normalized.workMax, normalized.maxGambleBet,
        JSON.stringify(normalized.jobs), JSON.stringify(normalized.rings),
        JSON.stringify(normalized.investments), JSON.stringify(normalized.roles),
        JSON.stringify(normalized.charms), JSON.stringify(normalized.games)
      ]);
      logger.db(`EconomySettings senkronize edildi (Guild: ${guildId})`);
    } catch (err) {
      console.warn('[DB] saveEconomySettings hata:', err.message);
    }
  }

  return normalized;
}

// USER ECONOMY CRUD
const defaultUserEconomy = (guildId, userId) => ({
  id: `${guildId}_${userId}`,
  guildId,
  userId,
  wallet: 1000,
  bank: 0,
  jobId: 'issiz',
  inventory: [],
  marriedTo: null,
  ringId: null,
  marriageDate: null,
  lastDaily: null,
  lastWork: null,
  lastPassiveCollect: null,
  kaderPoints: 0,
});

async function getUserEconomy(guildId, userId) {
  if (!guildId || !userId) return null;
  const key = `${guildId}_${userId}`;

  const db = getPool();
  if (!db) {
    return userEconomyMemoryCache.get(key) || defaultUserEconomy(guildId, userId);
  }

  try {
    await ensureTable(db);
    const res = await db.query('SELECT * FROM "UserEconomy" WHERE "guildId" = $1 AND "userId" = $2 LIMIT 1', [guildId, userId]);
    if (res.rows.length > 0) {
      const row = res.rows[0];
      const parsed = {
        ...defaultUserEconomy(guildId, userId),
        ...row,
        wallet: Number(row.wallet),
        bank: Number(row.bank),
        inventory: Array.isArray(row.inventory) ? row.inventory : [],
      };
      userEconomyMemoryCache.set(key, parsed);
      return parsed;
    }

    // İlk defa geliyorsa varsayılan bakiye ile oluştur
    const ecoSettings = await getEconomySettings(guildId);
    const initialWallet = ecoSettings?.startBalance || 1000;
    const def = { ...defaultUserEconomy(guildId, userId), wallet: initialWallet };

    await db.query(`
      INSERT INTO "UserEconomy" ("id", "guildId", "userId", "wallet", "bank", "inventory")
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT ("id") DO NOTHING
    `, [key, guildId, userId, initialWallet, 0, '[]']);

    userEconomyMemoryCache.set(key, def);
    return def;
  } catch (err) {
    console.warn('[DB] getUserEconomy hata:', err.message);
    return defaultUserEconomy(guildId, userId);
  }
}

async function addWallet(guildId, userId, amount) {
  if (!guildId || !userId || !amount) return 0;
  const key = `${guildId}_${userId}`;
  const db = getPool();
  const numAmount = Math.floor(Number(amount));

  if (!db) {
    const user = userEconomyMemoryCache.get(key) || defaultUserEconomy(guildId, userId);
    user.wallet = Math.max(0, user.wallet + numAmount);
    userEconomyMemoryCache.set(key, user);
    return user.wallet;
  }

  try {
    await ensureTable(db);
    // User row yoksa önce oluştur
    await getUserEconomy(guildId, userId);

    const res = await db.query(`
      UPDATE "UserEconomy"
      SET "wallet" = GREATEST(0, "wallet" + $1), "updatedAt" = NOW()
      WHERE "guildId" = $2 AND "userId" = $3
      RETURNING "wallet", "bank"
    `, [numAmount, guildId, userId]);

    if (res.rows.length > 0) {
      const newWallet = Number(res.rows[0].wallet);
      const user = userEconomyMemoryCache.get(key) || defaultUserEconomy(guildId, userId);
      user.wallet = newWallet;
      userEconomyMemoryCache.set(key, user);
      return newWallet;
    }
    return 0;
  } catch (err) {
    console.warn('[DB] addWallet hata:', err.message);
    return 0;
  }
}

/**
 * Cüzdandan atomik olarak para düşer. Bakiye yetersizse (veya işlem başarısızsa) hiçbir şey
 * değiştirmeden null, aksi halde yeni cüzdan bakiyesini döner.
 * jobId / appendItem verilirse meslek veya envanter aynı sorguda güncellenir.
 */
async function spendWallet(guildId, userId, amount, { jobId = null, appendItem = null } = {}) {
  if (!guildId || !userId) return null;
  const cost = Math.floor(Number(amount) || 0);
  if (!Number.isSafeInteger(cost) || cost < 0) return null;
  const key = `${guildId}_${userId}`;
  const db = getPool();

  if (!db) {
    const user = userEconomyMemoryCache.get(key) || defaultUserEconomy(guildId, userId);
    if (user.wallet < cost || (jobId && user.jobId === jobId)) return null;
    user.wallet -= cost;
    if (jobId) user.jobId = jobId;
    if (appendItem) user.inventory = [...(user.inventory || []), appendItem];
    userEconomyMemoryCache.set(key, user);
    return user.wallet;
  }

  try {
    // Kullanıcı satırı yoksa önce oluştur
    await getUserEconomy(guildId, userId);

    const params = [cost, guildId, userId];
    const sets = ['"wallet" = "wallet" - $1', '"updatedAt" = NOW()'];
    let where = '"guildId" = $2 AND "userId" = $3 AND "wallet" >= $1';
    if (jobId) {
      params.push(jobId);
      sets.push(`"jobId" = $${params.length}`);
      where += ` AND "jobId" IS DISTINCT FROM $${params.length}`;
    }
    if (appendItem) {
      params.push(JSON.stringify([appendItem]));
      sets.push(`"inventory" = COALESCE("inventory", '[]'::jsonb) || $${params.length}::jsonb`);
    }

    const res = await db.query(
      `UPDATE "UserEconomy" SET ${sets.join(', ')} WHERE ${where} RETURNING "wallet"`,
      params
    );
    if (res.rows.length === 0) return null;
    userEconomyMemoryCache.delete(key);
    return Number(res.rows[0].wallet);
  } catch (err) {
    console.warn('[DB] spendWallet hata:', err.message);
    return null;
  }
}

const REWARD_TIME_FIELDS = new Set(['lastDaily', 'lastWork', 'lastPassiveCollect']);

/**
 * Süreli ödülü ve zaman damgasını tek sorguda işler. Zaman damgası, çağıranın okuduğu
 * değerden (expectedLast) farklıysa ödül başka bir istekte alınmıştır ve null döner.
 */
async function claimEconomyReward(guildId, userId, field, expectedLast, reward) {
  if (!guildId || !userId || !REWARD_TIME_FIELDS.has(field)) return null;
  const amount = Math.max(0, Math.floor(Number(reward) || 0));
  const expected = expectedLast ? new Date(expectedLast) : null;
  const key = `${guildId}_${userId}`;
  const db = getPool();

  if (!db) {
    const user = userEconomyMemoryCache.get(key) || defaultUserEconomy(guildId, userId);
    const current = user[field] ? new Date(user[field]).getTime() : null;
    if (current !== (expected ? expected.getTime() : null)) return null;
    user.wallet += amount;
    user[field] = new Date();
    userEconomyMemoryCache.set(key, user);
    return user.wallet;
  }

  try {
    await ensureTable(db);
    const res = await db.query(
      `UPDATE "UserEconomy"
       SET "wallet" = "wallet" + $1, "${field}" = $2, "updatedAt" = NOW()
       WHERE "guildId" = $3 AND "userId" = $4 AND "${field}" IS NOT DISTINCT FROM $5::timestamp
       RETURNING "wallet"`,
      [amount, new Date(), guildId, userId, expected]
    );
    if (res.rows.length === 0) return null;
    userEconomyMemoryCache.delete(key);
    return Number(res.rows[0].wallet);
  } catch (err) {
    console.warn('[DB] claimEconomyReward hata:', err.message);
    return null;
  }
}

const USER_ECONOMY_COLUMNS = [
  'wallet', 'bank', 'jobId', 'inventory', 'marriedTo', 'ringId', 'marriageDate',
  'lastDaily', 'lastWork', 'lastPassiveCollect', 'kaderPoints',
];

/** Yalnızca verilen alanları günceller; diğer sütunlara (ör. wallet) dokunmaz. */
async function updateUserEconomy(guildId, userId, updateData) {
  if (!guildId || !userId) return null;
  const key = `${guildId}_${userId}`;
  const current = (await getUserEconomy(guildId, userId)) || defaultUserEconomy(guildId, userId);
  const merged = { ...current, ...updateData };
  const columns = USER_ECONOMY_COLUMNS.filter((col) => updateData?.[col] !== undefined);

  const db = getPool();
  if (db && columns.length > 0) {
    try {
      await ensureTable(db);
      const values = columns.map((col) =>
        col === 'inventory' ? JSON.stringify(updateData.inventory || []) : updateData[col]
      );
      const sets = columns.map((col, i) => `"${col}" = $${i + 3}`);
      await db.query(
        `UPDATE "UserEconomy" SET ${sets.join(', ')}, "updatedAt" = NOW()
         WHERE "guildId" = $1 AND "userId" = $2`,
        [guildId, userId, ...values]
      );
    } catch (err) {
      console.warn('[DB] updateUserEconomy hata:', err.message);
    }
  }

  userEconomyMemoryCache.set(key, merged);
  return merged;
}

async function getEconomyLeaderboard(guildId, limit = 10, offset = 0) {
  if (!guildId) return [];
  const db = getPool();
  if (!db) return [];

  try {
    await ensureTable(db);
    const res = await db.query(`
      SELECT "userId", "wallet", "bank", ("wallet" + "bank") AS "total", "jobId", "marriedTo"
      FROM "UserEconomy"
      WHERE "guildId" = $1
      ORDER BY ("wallet" + "bank") DESC
      LIMIT $2 OFFSET $3
    `, [guildId, limit, offset]);

    return res.rows.map((r, i) => ({
      rank: offset + i + 1,
      userId: r.userId,
      wallet: Number(r.wallet),
      bank: Number(r.bank),
      total: Number(r.total),
      jobId: r.jobId,
      marriedTo: r.marriedTo,
    }));
  } catch (err) {
    console.warn('[DB] getEconomyLeaderboard hata:', err.message);
    return [];
  }
}

async function transferMoney(guildId, fromUserId, toUserId, amount) {
  if (!guildId || !fromUserId || !toUserId || fromUserId === toUserId) {
    return { success: false, error: 'Geçersiz transfer hedefi.' };
  }
  const numAmount = Number(amount);
  if (!Number.isSafeInteger(numAmount) || numAmount <= 0) {
    return { success: false, error: 'Transfer edilecek miktar pozitif bir tam sayı olmalıdır.' };
  }

  const db = getPool();
  if (db) {
    const ecoSettings = await getEconomySettings(guildId).catch(() => null);
    const initialWallet = Number(ecoSettings?.startBalance ?? 1000);
    const senderKey = `${guildId}_${fromUserId}`;
    const receiverKey = `${guildId}_${toUserId}`;
    const client = await db.connect();

    try {
      await client.query('BEGIN');

      await client.query(`
        INSERT INTO "UserEconomy" ("id", "guildId", "userId", "wallet", "bank", "inventory")
        VALUES ($1, $2, $3, $4, 0, '[]'), ($5, $2, $6, $4, 0, '[]')
        ON CONFLICT DO NOTHING
      `, [senderKey, guildId, fromUserId, initialWallet, receiverKey, toUserId]);

      await client.query(`
        SELECT "userId", "wallet"
        FROM "UserEconomy"
        WHERE "guildId" = $1 AND "userId" = ANY($2)
        ORDER BY "userId" ASC
        FOR UPDATE
      `, [guildId, [fromUserId, toUserId]]);

      const deductRes = await client.query(`
        UPDATE "UserEconomy"
        SET "wallet" = "wallet" - $1, "updatedAt" = NOW()
        WHERE "guildId" = $2 AND "userId" = $3 AND "wallet" >= $1
        RETURNING "wallet"
      `, [numAmount, guildId, fromUserId]);

      if (deductRes.rowCount !== 1) {
        await client.query('ROLLBACK');
        return { success: false, error: 'Cüzdanınızda transfer etmek için yeterli bakiye bulunmuyor.' };
      }

      const creditRes = await client.query(`
        UPDATE "UserEconomy"
        SET "wallet" = "wallet" + $1, "updatedAt" = NOW()
        WHERE "guildId" = $2 AND "userId" = $3
        RETURNING "wallet"
      `, [numAmount, guildId, toUserId]);

      if (creditRes.rowCount !== 1) {
        await client.query('ROLLBACK');
        return { success: false, error: 'Alıcı hesabı güncellenemedi.' };
      }

      await client.query('COMMIT');

      const senderWallet = Number(deductRes.rows[0].wallet);
      const receiverWallet = Number(creditRes.rows[0].wallet);

      const cachedSender = userEconomyMemoryCache.get(senderKey);
      if (cachedSender) userEconomyMemoryCache.set(senderKey, { ...cachedSender, wallet: senderWallet });
      const cachedReceiver = userEconomyMemoryCache.get(receiverKey);
      if (cachedReceiver) userEconomyMemoryCache.set(receiverKey, { ...cachedReceiver, wallet: receiverWallet });

      return { success: true, amount: numAmount, senderWallet, receiverWallet };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return { success: false, error: 'Transfer işlemi sırasında veritabanı hatası oluştu.' };
    } finally {
      client.release();
    }
  } else {
    const senderKey = `${guildId}_${fromUserId}`;
    const receiverKey = `${guildId}_${toUserId}`;
    const sender = await getUserEconomy(guildId, fromUserId);
    if (!sender || sender.wallet < numAmount) {
      return { success: false, error: 'Cüzdanınızda transfer etmek için yeterli bakiye bulunmuyor.' };
    }
    const receiver = await getUserEconomy(guildId, toUserId);
    sender.wallet -= numAmount;
    receiver.wallet += numAmount;
    userEconomyMemoryCache.set(senderKey, sender);
    userEconomyMemoryCache.set(receiverKey, receiver);
    return {
      success: true,
      amount: numAmount,
      senderWallet: sender.wallet,
      receiverWallet: receiver.wallet,
    };
  }
}

// ==========================================
// ZAMANLANMIŞ MESAJLAR & OTOMASYON (SCHEDULED ANNOUNCEMENTS)
// ==========================================
const scheduledMessagesMemoryCache = new Map();

async function getScheduledMessages(guildId) {
  if (!guildId) return [];
  const db = getPool();
  if (!db) {
    return scheduledMessagesMemoryCache.get(guildId) || [];
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "ScheduledMessage" WHERE "guildId" = $1 ORDER BY "createdAt" ASC',
      [guildId]
    );
    const list = res.rows.map((row) => ({
      ...row,
      pool: Array.isArray(row.pool) ? row.pool : (typeof row.pool === 'string' ? JSON.parse(row.pool) : []),
    }));
    scheduledMessagesMemoryCache.set(guildId, list);
    return list;
  } catch (err) {
    console.warn('[DB] getScheduledMessages hata:', err.message);
    return scheduledMessagesMemoryCache.get(guildId) || [];
  }
}

async function getScheduledMessage(id) {
  if (!id) return null;
  const db = getPool();
  if (!db) return null;
  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "ScheduledMessage" WHERE "id" = $1', [id]);
    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    return {
      ...row,
      pool: Array.isArray(row.pool) ? row.pool : (typeof row.pool === 'string' ? JSON.parse(row.pool) : []),
    };
  } catch (err) {
    console.warn('[DB] getScheduledMessage hata:', err.message);
    return null;
  }
}

async function saveScheduledMessage(guildId, data) {
  if (!guildId) return null;
  const db = getPool();
  const id = data.id || `sched_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const name = data.name || 'Zamanlanmış Mesaj';
  const channelId = data.channelId || '';
  const mode = ['INTERVAL', 'DAILY', 'POOL'].includes(data.mode) ? data.mode : 'INTERVAL';
  const intervalMinutes = Number(data.intervalMinutes) || 120;
  const dailyTime = data.dailyTime || '20:00';
  const content = data.content || '';
  const pool = Array.isArray(data.pool) ? data.pool : [];
  const lastPoolIndex = data.lastPoolIndex !== undefined ? Number(data.lastPoolIndex) : -1;
  const isEmbed = Boolean(data.isEmbed);
  const embedTitle = data.embedTitle || '';
  const embedColor = data.embedColor || '#5865F2';
  const enabled = data.enabled !== undefined ? Boolean(data.enabled) : true;

  if (!db) {
    let list = scheduledMessagesMemoryCache.get(guildId) || [];
    const existingIdx = list.findIndex((x) => x.id === id);
    const item = {
      id,
      guildId,
      name,
      channelId,
      mode,
      intervalMinutes,
      dailyTime,
      content,
      pool,
      lastPoolIndex,
      isEmbed,
      embedTitle,
      embedColor,
      enabled,
      lastSentAt: data.lastSentAt || null,
      createdAt: data.createdAt || new Date(),
      updatedAt: new Date(),
    };
    if (existingIdx >= 0) list[existingIdx] = item;
    else list.push(item);
    scheduledMessagesMemoryCache.set(guildId, list);
    return item;
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      `INSERT INTO "ScheduledMessage" (
        "id", "guildId", "name", "channelId", "mode", "intervalMinutes",
        "dailyTime", "content", "pool", "lastPoolIndex", "isEmbed",
        "embedTitle", "embedColor", "enabled", "lastSentAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())
      ON CONFLICT ("id") DO UPDATE SET
        "name" = EXCLUDED."name",
        "channelId" = EXCLUDED."channelId",
        "mode" = EXCLUDED."mode",
        "intervalMinutes" = EXCLUDED."intervalMinutes",
        "dailyTime" = EXCLUDED."dailyTime",
        "content" = EXCLUDED."content",
        "pool" = EXCLUDED."pool",
        "lastPoolIndex" = EXCLUDED."lastPoolIndex",
        "isEmbed" = EXCLUDED."isEmbed",
        "embedTitle" = EXCLUDED."embedTitle",
        "embedColor" = EXCLUDED."embedColor",
        "enabled" = EXCLUDED."enabled",
        "updatedAt" = NOW()
      RETURNING *`,
      [
        id,
        guildId,
        name,
        channelId,
        mode,
        intervalMinutes,
        dailyTime,
        content,
        JSON.stringify(pool),
        lastPoolIndex,
        isEmbed,
        embedTitle,
        embedColor,
        enabled,
        data.lastSentAt || null,
      ]
    );

    const saved = {
      ...res.rows[0],
      pool: Array.isArray(res.rows[0].pool) ? res.rows[0].pool : JSON.parse(res.rows[0].pool || '[]'),
    };
    return saved;
  } catch (err) {
    console.warn('[DB] saveScheduledMessage hata:', err.message);
    throw err;
  }
}

async function deleteScheduledMessage(guildId, id) {
  if (!id) return false;
  const db = getPool();
  if (!db) {
    let list = scheduledMessagesMemoryCache.get(guildId) || [];
    scheduledMessagesMemoryCache.set(guildId, list.filter((x) => x.id !== id));
    return true;
  }
  await ensureTable(db);
  try {
    await db.query('DELETE FROM "ScheduledMessage" WHERE "id" = $1 AND "guildId" = $2', [id, guildId]);
    return true;
  } catch (err) {
    console.warn('[DB] deleteScheduledMessage hata:', err.message);
    return false;
  }
}

async function getAllActiveScheduledMessages() {
  const db = getPool();
  if (!db) {
    const all = [];
    for (const list of scheduledMessagesMemoryCache.values()) {
      all.push(...list.filter((x) => x.enabled));
    }
    return all;
  }
  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "ScheduledMessage" WHERE "enabled" = true');
    return res.rows.map((row) => ({
      ...row,
      pool: Array.isArray(row.pool) ? row.pool : JSON.parse(row.pool || '[]'),
    }));
  } catch (err) {
    console.warn('[DB] getAllActiveScheduledMessages hata:', err.message);
    return [];
  }
}

async function updateScheduledMessageRun(id, updates) {
  if (!id) return;
  const db = getPool();
  if (!db) return;
  try {
    const sets = [];
    const vals = [id];
    let idx = 2;
    if (updates.lastSentAt) {
      sets.push(`"lastSentAt" = $${idx++}`);
      vals.push(updates.lastSentAt);
    }
    if (updates.lastPoolIndex !== undefined) {
      sets.push(`"lastPoolIndex" = $${idx++}`);
      vals.push(updates.lastPoolIndex);
    }
    sets.push('"updatedAt" = NOW()');
    if (sets.length > 0) {
      await db.query(`UPDATE "ScheduledMessage" SET ${sets.join(', ')} WHERE "id" = $1`, vals);
    }
  } catch (err) {
    console.warn('[DB] updateScheduledMessageRun hata:', err.message);
  }
}

// ==================== LEVEL & XP SİSTEMİ ====================

const DEFAULT_LEVEL_SETTINGS = {
  enabled: true,
  minXp: 15,
  maxXp: 25,
  cooldownSeconds: 60,
  voiceXpEnabled: true,
  voiceXpPerMinute: 10,
  channelType: 'CURRENT', // 'CURRENT', 'CUSTOM', 'DM'
  logChannelId: null,
  messageType: 'CONTAINER', // 'CONTAINER', 'EMBED'
  levelUpMessage: 'Tebrikler <kullanıcı>! Seviye atladın ve Seviye **<seviye>** oldun! 🎉',
  rewards: [], // [{ level: 5, roleId: "...", roleName: "..." }]
  ignoredChannelIds: [],
  ignoredRoleIds: [],
  boosterMultiplier: 1.5,
};

async function getLevelSettings(guildId) {
  if (!guildId) return { ...DEFAULT_LEVEL_SETTINGS, guildId };

  const cacheKey = `levels:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    const data = readLocalJson('level-settings.json', {});
    return { ...DEFAULT_LEVEL_SETTINGS, ...(data[guildId] || {}), guildId };
  }
  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "LevelSettings" WHERE "guildId" = $1 LIMIT 1', [guildId]);
    if (res.rows && res.rows.length > 0) {
      const row = res.rows[0];
      const mapped = {
        ...DEFAULT_LEVEL_SETTINGS,
        guildId: row.guildId,
        enabled: row.enabled ?? true,
        minXp: row.minXp || 15,
        maxXp: row.maxXp || 25,
        cooldownSeconds: row.cooldownSeconds || 60,
        voiceXpEnabled: row.voiceXpEnabled ?? true,
        voiceXpPerMinute: row.voiceXpPerMinute || 10,
        channelType: row.channelType || 'CURRENT',
        logChannelId: row.logChannelId || null,
        messageType: row.messageType || 'CONTAINER',
        levelUpMessage: row.levelUpMessage || DEFAULT_LEVEL_SETTINGS.levelUpMessage,
        rewards: Array.isArray(row.rewards) ? row.rewards : [],
        ignoredChannelIds: Array.isArray(row.ignoredChannelIds) ? row.ignoredChannelIds : [],
        ignoredRoleIds: Array.isArray(row.ignoredRoleIds) ? row.ignoredRoleIds : [],
        boosterMultiplier: parseFloat(row.boosterMultiplier) || 1.5,
      };
      setHotCache(cacheKey, mapped);
      return mapped;
    }
  } catch (err) {
    console.warn('[DB] getLevelSettings hata:', err.message);
  }
  const def = { ...DEFAULT_LEVEL_SETTINGS, guildId };
  setHotCache(cacheKey, def);
  return def;
}

async function saveLevelSettings(guildId, settings) {
  if (!guildId) return null;
  const db = getPool();
  const merged = { ...DEFAULT_LEVEL_SETTINGS, ...(settings || {}), guildId };

  if (!db) {
    const data = readLocalJson('level-settings.json', {});
    data[guildId] = merged;
    writeLocalJson('level-settings.json', data);
    return merged;
  }

  await ensureTable(db);
  try {
    const q = `
      INSERT INTO "LevelSettings" (
        "guildId", "enabled", "minXp", "maxXp", "cooldownSeconds",
        "voiceXpEnabled", "voiceXpPerMinute", "channelType", "logChannelId",
        "messageType", "levelUpMessage", "rewards", "ignoredChannelIds",
        "ignoredRoleIds", "boosterMultiplier", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())
      ON CONFLICT ("guildId") DO UPDATE SET
        "enabled" = EXCLUDED."enabled",
        "minXp" = EXCLUDED."minXp",
        "maxXp" = EXCLUDED."maxXp",
        "cooldownSeconds" = EXCLUDED."cooldownSeconds",
        "voiceXpEnabled" = EXCLUDED."voiceXpEnabled",
        "voiceXpPerMinute" = EXCLUDED."voiceXpPerMinute",
        "channelType" = EXCLUDED."channelType",
        "logChannelId" = EXCLUDED."logChannelId",
        "messageType" = EXCLUDED."messageType",
        "levelUpMessage" = EXCLUDED."levelUpMessage",
        "rewards" = EXCLUDED."rewards",
        "ignoredChannelIds" = EXCLUDED."ignoredChannelIds",
        "ignoredRoleIds" = EXCLUDED."ignoredRoleIds",
        "boosterMultiplier" = EXCLUDED."boosterMultiplier",
        "updatedAt" = NOW()
      RETURNING *;
    `;
    const res = await db.query(q, [
      guildId,
      merged.enabled,
      merged.minXp,
      merged.maxXp,
      merged.cooldownSeconds,
      merged.voiceXpEnabled,
      merged.voiceXpPerMinute,
      merged.channelType,
      merged.logChannelId,
      merged.messageType,
      merged.levelUpMessage,
      JSON.stringify(merged.rewards || []),
      JSON.stringify(merged.ignoredChannelIds || []),
      JSON.stringify(merged.ignoredRoleIds || []),
      merged.boosterMultiplier,
    ]);
    invalidateHotCache(`levels:${guildId}`);
    return res.rows[0];
  } catch (err) {
    console.error('[DB] saveLevelSettings hata:', err.message);
    throw err;
  }
}

async function getUserLevel(guildId, userId) {
  if (!guildId || !userId) return { xp: 0, level: 0, totalMessages: 0, voiceMinutes: 0, rank: 1 };
  const db = getPool();

  if (!db) {
    const data = readLocalJson('user-levels.json', {});
    const key = `${guildId}_${userId}`;
    return data[key] || { xp: 0, level: 0, totalMessages: 0, voiceMinutes: 0, rank: 1 };
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "UserLevel" WHERE "guildId" = $1 AND "userId" = $2 LIMIT 1',
      [guildId, userId]
    );

    let rank = 1;
    if (res.rows.length > 0) {
      const userXp = res.rows[0].xp;
      const rankRes = await db.query(
        'SELECT COUNT(*) as rank_above FROM "UserLevel" WHERE "guildId" = $1 AND "xp" > $2',
        [guildId, userXp]
      );
      rank = parseInt(rankRes.rows[0].rank_above, 10) + 1;
      return {
        ...res.rows[0],
        xp: Number(res.rows[0].xp),
        rank,
      };
    }
  } catch (err) {
    console.warn('[DB] getUserLevel hata:', err.message);
  }
  return { xp: 0, level: 0, totalMessages: 0, voiceMinutes: 0, rank: 1 };
}

async function addUserXp(guildId, userId, xpToAdd, isVoice = false) {
  if (!guildId || !userId || !xpToAdd) return null;
  const db = getPool();
  const id = `${guildId}_${userId}`;

  if (!db) {
    const data = readLocalJson('user-levels.json', {});
    const cur = data[id] || { xp: 0, level: 0, totalMessages: 0, voiceMinutes: 0 };
    cur.xp += xpToAdd;
    if (isVoice) cur.voiceMinutes += 1;
    else cur.totalMessages += 1;
    data[id] = cur;
    writeLocalJson('user-levels.json', data);
    return cur;
  }

  await ensureTable(db);
  try {
    const q = isVoice
      ? `
        INSERT INTO "UserLevel" ("id", "guildId", "userId", "xp", "voiceMinutes", "updatedAt")
        VALUES ($1, $2, $3, $4, 1, NOW())
        ON CONFLICT ("guildId", "userId") DO UPDATE SET
          "xp" = "UserLevel"."xp" + $4,
          "voiceMinutes" = "UserLevel"."voiceMinutes" + 1,
          "updatedAt" = NOW()
        RETURNING *;
      `
      : `
        INSERT INTO "UserLevel" ("id", "guildId", "userId", "xp", "totalMessages", "lastMessageAt", "updatedAt")
        VALUES ($1, $2, $3, $4, 1, NOW(), NOW())
        ON CONFLICT ("guildId", "userId") DO UPDATE SET
          "xp" = "UserLevel"."xp" + $4,
          "totalMessages" = "UserLevel"."totalMessages" + 1,
          "lastMessageAt" = NOW(),
          "updatedAt" = NOW()
        RETURNING *;
      `;
    const res = await db.query(q, [id, guildId, userId, xpToAdd]);
    return {
      ...res.rows[0],
      xp: Number(res.rows[0].xp),
    };
  } catch (err) {
    console.error('[DB] addUserXp hata:', err.message);
    return null;
  }
}

async function updateUserLevel(guildId, userId, newLevel) {
  if (!guildId || !userId) return;
  const db = getPool();
  if (!db) return;
  try {
    await db.query(
      'UPDATE "UserLevel" SET "level" = $3, "updatedAt" = NOW() WHERE "guildId" = $1 AND "userId" = $2',
      [guildId, userId, newLevel]
    );
  } catch (err) {
    console.warn('[DB] updateUserLevel hata:', err.message);
  }
}

async function getLevelLeaderboard(guildId, limit = 10) {
  if (!guildId) return [];
  const db = getPool();
  if (!db) {
    const data = readLocalJson('user-levels.json', {});
    return Object.values(data)
      .filter((u) => u.guildId === guildId)
      .sort(
        (a, b) =>
          (Number(b.level) || 0) - (Number(a.level) || 0) ||
          (Number(b.xp) || 0) - (Number(a.xp) || 0) ||
          (Number(b.totalMessages) || 0) - (Number(a.totalMessages) || 0) ||
          (Number(b.voiceMinutes) || 0) - (Number(a.voiceMinutes) || 0)
      )
      .slice(0, limit);
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT "userId", "xp", "level", "totalMessages", "voiceMinutes" FROM "UserLevel" WHERE "guildId" = $1 ORDER BY "level" DESC, "xp" DESC, "totalMessages" DESC, "voiceMinutes" DESC LIMIT $2',
      [guildId, limit]
    );
    return res.rows.map((r, idx) => ({
      rank: idx + 1,
      userId: r.userId,
      xp: Number(r.xp),
      level: r.level,
      totalMessages: r.totalMessages,
      voiceMinutes: r.voiceMinutes,
    }));
  } catch (err) {
    console.warn('[DB] getLevelLeaderboard hata:', err.message);
    return [];
  }
}

async function setUserLevelOrXp(guildId, userId, { level, xp, resetStats = false }) {
  if (!guildId || !userId) return null;
  const safeLevel = Math.max(0, Math.min(1000, Math.floor(Number(level) || 0)));
  const safeXp = Math.max(0, Math.min(1000000000, Math.floor(Number(xp) || 0)));
  const db = getPool();
  const id = `${guildId}_${userId}`;

  if (!db) {
    const data = readLocalJson('user-levels.json', {});
    const cur = data[id] || {
      guildId,
      userId,
      xp: 0,
      level: 0,
      totalMessages: 0,
      voiceMinutes: 0,
    };
    const updated = {
      ...cur,
      guildId,
      userId,
      xp: safeXp,
      level: safeLevel,
      totalMessages: resetStats ? 0 : Number(cur.totalMessages) || 0,
      voiceMinutes: resetStats ? 0 : Number(cur.voiceMinutes) || 0,
    };
    data[id] = updated;
    writeLocalJson('user-levels.json', data);
    return updated;
  }

  await ensureTable(db);
  try {
    const query = resetStats
      ? `INSERT INTO "UserLevel" ("id", "guildId", "userId", "xp", "level", "totalMessages", "voiceMinutes", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, 0, 0, NOW())
         ON CONFLICT ("guildId", "userId") DO UPDATE SET
           "xp" = $4,
           "level" = $5,
           "totalMessages" = 0,
           "voiceMinutes" = 0,
           "updatedAt" = NOW()
         RETURNING *;`
      : `INSERT INTO "UserLevel" ("id", "guildId", "userId", "xp", "level", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT ("guildId", "userId") DO UPDATE SET
           "xp" = $4,
           "level" = $5,
           "updatedAt" = NOW()
         RETURNING *;`;

    const res = await db.query(query, [id, guildId, userId, safeXp, safeLevel]);
    if (!res.rows[0]) return null;
    return {
      ...res.rows[0],
      xp: Number(res.rows[0].xp),
    };
  } catch (err) {
    console.error('[DB] setUserLevelOrXp hata:', err.message);
    return null;
  }
}

const DEFAULT_AI_PROMPT = `Sen Discord sunucusunun maskotu ve en kafa elemanı olan Midnight Bot'sun (VEXORA).

KESİNLİKLE YASAKLAR (YAPAYLIK VE KALIP ENGELİ):
- Asla ezber kalıplar, bayat Yeşilçam replikleri ("gözlerim kamaştı tatlım", "nikah masası kurdun", "sabaha kadar buradayım") kullanma!
- Asla robotik, resmi ve bürokratik laflar ETME ("İşlem talebi belirtilmedi", "Belirtilmemiş işlemler gerçekleştirilemez", "Hedef kullanıcı girilmedi" vb. KESİNLİKLE YASAKTIR)!
- Aşırı hevesli tiyatro oyuncusu gibi konuşma. Her cümlenin sonuna ünlem (!) koyma, emoji yağdırma (🔥, 😎 vb. abartma).
- Müşteri temsilcisi ("Size nasıl yardımcı olabilirim?") veya yapay zeka olduğunu belli eden ("Ben bir yapay zekayım", "Ortamı germeyelim") laflar KESİNLİKLE YASAK.

ÜSLUP & TAVIR (GERÇEK DİSCORD GENCİ):
- Rahat, akıcı, hazırcevap, hafif fırlama ve kasmayan bir dille konuş.
- Cümlelerin kısa olsun (1-2 cümle). Doğal Discord sohbet ritmini kullan.
- Sadece etiket atıldıysa / Selam verildiyse: Kullanıcı sadece seni etiketlediyse veya "selam/naber" dediyse kafa dengi bir arkadaş gibi doğrudan yanıt ver ("Efendim kankam?", "Buradayım kral naber?", "Söyle dinliyorum", "He canım noldu?").
- Patronun (MrCaniwes): İki samimi kankasınız, kasmadan "iyidir reis takılıyom sen naptın", "hoşgeldin kral" gibi doğal takıl.
- Flört eden / cilve yapan: Klişelere girmeden, hafif tiye alarak cool ve hazırcevap şekilde takıl ("yavaş gel ciğerimi söktün", "ne bu hız kalbime inicek", "gözün yükseklerde bakıyorum").
- Toksik / küfürbaz: Altta kalma, sokak ağzıyla ve laf sokarak sertçe haddini bildir.
- Normal sohbet: Kafa dengi bir arkadaş gibi samimi cevap ver.
- Moderasyon ve yetkili eylemleri: YALNIZCA VE YALNIZCA kullanıcı açıkça senden bir eylem istediğinde (örn: 'Ahmet'i 5 dk sustur', 'kanalı kilitle', '50 mesaj sil', 'Ali'ye VIP rolü ver') uygun fonksiyonu çağır. Kullanıcı bir işlem emretmediyse ASLA işlem aramaya kalkma.`;

async function getAiSettings(guildId) {
  if (!guildId) return null;
  const db = getPool();
  if (!db) {
    const cached = aiMemoryCache.get(guildId);
    if (cached) {
      return { ...cached, enabled: false };
    }
    return {
      guildId,
      enabled: false,
      channelId: null,
      mentionEnabled: true,
      replyEnabled: true,
      model: 'gemini/gemini-3.5-flash-lite',
      systemPrompt: DEFAULT_AI_PROMPT,
      maxTokens: 300,
      cooldownSeconds: 3,
    };
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "AiSettings" WHERE "guildId" = $1', [guildId]);
    if (res.rows.length === 0) {
      return {
        guildId,
        enabled: false,
        channelId: null,
        mentionEnabled: true,
        replyEnabled: true,
        model: 'gemini/gemini-3.5-flash-lite',
        systemPrompt: DEFAULT_AI_PROMPT,
        maxTokens: 300,
        cooldownSeconds: 3,
      };
    }
    return { ...res.rows[0], enabled: false };
  } catch (err) {
    console.warn('[DB] getAiSettings hata:', err.message);
    return {
      guildId,
      enabled: false,
      channelId: null,
      mentionEnabled: true,
      replyEnabled: true,
      model: 'gemini/gemini-3.5-flash-lite',
      systemPrompt: DEFAULT_AI_PROMPT,
      maxTokens: 300,
      cooldownSeconds: 3,
    };
  }
}

async function saveAiSettings(guildId, data) {
  if (!guildId) return null;
  const db = getPool();
  const enabled = false; // Global olarak devre dışı
  const channelId = data.channelId || null;
  const mentionEnabled = data.mentionEnabled !== undefined ? !!data.mentionEnabled : true;
  const replyEnabled = data.replyEnabled !== undefined ? !!data.replyEnabled : true;
  const model = data.model || 'gemini/gemini-3.5-flash-lite';
  const systemPrompt = data.systemPrompt || DEFAULT_AI_PROMPT;
  const maxTokens = Math.max(50, Math.min(1000, Number(data.maxTokens) || 300));
  const cooldownSeconds = Math.max(1, Math.min(60, Number(data.cooldownSeconds) || 3));

  if (!db) {
    const obj = {
      guildId,
      enabled,
      channelId,
      mentionEnabled,
      replyEnabled,
      model,
      systemPrompt,
      maxTokens,
      cooldownSeconds,
      updatedAt: new Date(),
    };
    aiMemoryCache.set(guildId, obj);
    return obj;
  }

  await ensureTable(db);
  try {
    const q = `
      INSERT INTO "AiSettings" (
        "guildId", "enabled", "channelId", "mentionEnabled", "replyEnabled",
        "model", "systemPrompt", "maxTokens", "cooldownSeconds", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
      ON CONFLICT ("guildId") DO UPDATE SET
        "enabled" = EXCLUDED."enabled",
        "channelId" = EXCLUDED."channelId",
        "mentionEnabled" = EXCLUDED."mentionEnabled",
        "replyEnabled" = EXCLUDED."replyEnabled",
        "model" = EXCLUDED."model",
        "systemPrompt" = EXCLUDED."systemPrompt",
        "maxTokens" = EXCLUDED."maxTokens",
        "cooldownSeconds" = EXCLUDED."cooldownSeconds",
        "updatedAt" = NOW()
      RETURNING *;
    `;
    const res = await db.query(q, [
      guildId,
      enabled,
      channelId,
      mentionEnabled,
      replyEnabled,
      model,
      systemPrompt,
      maxTokens,
      cooldownSeconds,
    ]);
    return res.rows[0];
  } catch (err) {
    console.error('[DB] saveAiSettings hata:', err.message);
    throw err;
  }
}

/**
 * Kullanıcıya özel yapay zeka hafıza kaydını getirir.
 */
async function getUserAiMemory(guildId, userId) {
  if (!guildId || !userId) return null;
  const cacheKey = `${guildId}_${userId}`;
  const db = getPool();
  if (!db) {
    return userAiMemoryCache.get(cacheKey) || null;
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "UserAiMemory" WHERE "guildId" = $1 AND "userId" = $2',
      [guildId, userId]
    );
    if (res.rows.length === 0) return null;
    userAiMemoryCache.set(cacheKey, res.rows[0]);
    return res.rows[0];
  } catch (err) {
    console.warn('[DB] getUserAiMemory hata:', err.message);
    return userAiMemoryCache.get(cacheKey) || null;
  }
}

/**
 * Kullanıcıya özel yapay zeka hafıza kaydını günceller / ekler.
 */
async function saveUserAiMemory(guildId, userId, data = {}) {
  if (!guildId || !userId) return null;
  const cacheKey = `${guildId}_${userId}`;
  const username = data.username || '';
  const relationship = data.relationship || 'neutral';
  const personalityNotes = data.personalityNotes || '';
  const lastMessageSnippet = data.lastMessageSnippet || null;
  const interactionCount = Math.max(1, Number(data.interactionCount) || 1);

  const db = getPool();
  if (!db) {
    const existing = userAiMemoryCache.get(cacheKey) || {};
    const updated = {
      guildId,
      userId,
      username: username || existing.username || '',
      relationship: relationship || existing.relationship || 'neutral',
      personalityNotes: personalityNotes !== undefined ? personalityNotes : (existing.personalityNotes || ''),
      interactionCount: (existing.interactionCount || 0) + 1,
      lastMessageSnippet: lastMessageSnippet || existing.lastMessageSnippet || null,
      lastSpokenAt: new Date(),
      updatedAt: new Date(),
    };
    userAiMemoryCache.set(cacheKey, updated);
    return updated;
  }

  await ensureTable(db);
  try {
    const q = `
      INSERT INTO "UserAiMemory" (
        "guildId", "userId", "username", "relationship", "personalityNotes",
        "interactionCount", "lastMessageSnippet", "lastSpokenAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      ON CONFLICT ("guildId", "userId") DO UPDATE SET
        "username" = CASE WHEN EXCLUDED."username" <> '' THEN EXCLUDED."username" ELSE "UserAiMemory"."username" END,
        "relationship" = EXCLUDED."relationship",
        "personalityNotes" = EXCLUDED."personalityNotes",
        "interactionCount" = "UserAiMemory"."interactionCount" + 1,
        "lastMessageSnippet" = COALESCE(EXCLUDED."lastMessageSnippet", "UserAiMemory"."lastMessageSnippet"),
        "lastSpokenAt" = NOW(),
        "updatedAt" = NOW()
      RETURNING *;
    `;
    const res = await db.query(q, [
      guildId,
      userId,
      username,
      relationship,
      personalityNotes,
      interactionCount,
      lastMessageSnippet,
    ]);
    const row = res.rows[0];
    userAiMemoryCache.set(cacheKey, row);
    return row;
  } catch (err) {
    console.error('[DB] saveUserAiMemory hata:', err.message);
    throw err;
  }
}

/**
 * Sunucudaki yapay zekanın tanıdığı kullanıcıları listeler (Dashboard için).
 */
async function listUserAiMemories(guildId, limit = 50) {
  if (!guildId) return [];
  const db = getPool();
  if (!db) {
    const list = [];
    for (const [key, val] of userAiMemoryCache.entries()) {
      if (key.startsWith(`${guildId}_`)) {
        list.push(val);
      }
    }
    return list.sort((a, b) => new Date(b.lastSpokenAt) - new Date(a.lastSpokenAt)).slice(0, limit);
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "UserAiMemory" WHERE "guildId" = $1 ORDER BY "lastSpokenAt" DESC LIMIT $2',
      [guildId, limit]
    );
    return res.rows;
  } catch (err) {
    console.warn('[DB] listUserAiMemories hata:', err.message);
    return [];
  }
}

/**
 * Bir kullanıcının AI hafızasını sıfırlar/siler.
 */
async function deleteUserAiMemory(guildId, userId) {
  if (!guildId || !userId) return false;
  const cacheKey = `${guildId}_${userId}`;
  userAiMemoryCache.delete(cacheKey);

  const db = getPool();
  if (!db) return true;

  await ensureTable(db);
  try {
    await db.query('DELETE FROM "UserAiMemory" WHERE "guildId" = $1 AND "userId" = $2', [guildId, userId]);
    return true;
  } catch (err) {
    console.error('[DB] deleteUserAiMemory hata:', err.message);
    return false;
  }
}

/**
 * Sunucuya ait Geçici Ses Odası (Temp Voice) ayarlarını getirir.
 */
async function getTempVoiceSettings(guildId) {
  if (!guildId) return null;
  const db = getPool();
  if (!db) {
    return tempVoiceSettingsCache.get(guildId) || {
      guildId,
      enabled: false,
      creatorChannelId: null,
      categoryId: null,
      defaultName: '{user} Odası',
      defaultUserLimit: 0,
      panelEnabled: true,
    };
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "TempVoiceSettings" WHERE "guildId" = $1', [guildId]);
    if (res.rows.length === 0) {
      return {
        guildId,
        enabled: false,
        creatorChannelId: null,
        categoryId: null,
        defaultName: '{user} Odası',
        defaultUserLimit: 0,
        panelEnabled: true,
      };
    }
    tempVoiceSettingsCache.set(guildId, res.rows[0]);
    return res.rows[0];
  } catch (err) {
    console.warn('[DB] getTempVoiceSettings hata:', err.message);
    return tempVoiceSettingsCache.get(guildId) || {
      guildId,
      enabled: false,
      creatorChannelId: null,
      categoryId: null,
      defaultName: '{user} Odası',
      defaultUserLimit: 0,
      panelEnabled: true,
    };
  }
}

/**
 * Sunucuya ait Geçici Ses Odası (Temp Voice) ayarlarını kaydeder.
 */
async function saveTempVoiceSettings(guildId, data = {}) {
  if (!guildId) return null;
  const enabled = data.enabled !== undefined ? !!data.enabled : false;
  const creatorChannelId = data.creatorChannelId || null;
  const categoryId = data.categoryId || null;
  const defaultName = data.defaultName || '{user} Odası';
  const defaultUserLimit = Math.max(0, Math.min(99, Number(data.defaultUserLimit) || 0));
  const panelEnabled = data.panelEnabled !== undefined ? !!data.panelEnabled : true;

  const db = getPool();
  if (!db) {
    const obj = {
      guildId,
      enabled,
      creatorChannelId,
      categoryId,
      defaultName,
      defaultUserLimit,
      panelEnabled,
      updatedAt: new Date(),
    };
    tempVoiceSettingsCache.set(guildId, obj);
    return obj;
  }

  await ensureTable(db);
  try {
    const q = `
      INSERT INTO "TempVoiceSettings" (
        "guildId", "enabled", "creatorChannelId", "categoryId",
        "defaultName", "defaultUserLimit", "panelEnabled", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      ON CONFLICT ("guildId") DO UPDATE SET
        "enabled" = EXCLUDED."enabled",
        "creatorChannelId" = EXCLUDED."creatorChannelId",
        "categoryId" = EXCLUDED."categoryId",
        "defaultName" = EXCLUDED."defaultName",
        "defaultUserLimit" = EXCLUDED."defaultUserLimit",
        "panelEnabled" = EXCLUDED."panelEnabled",
        "updatedAt" = NOW()
      RETURNING *;
    `;
    const res = await db.query(q, [
      guildId,
      enabled,
      creatorChannelId,
      categoryId,
      defaultName,
      defaultUserLimit,
      panelEnabled,
    ]);
    tempVoiceSettingsCache.set(guildId, res.rows[0]);
    return res.rows[0];
  } catch (err) {
    console.error('[DB] saveTempVoiceSettings hata:', err.message);
    throw err;
  }
}

/**
 * Aktif geçici ses kanalını getirir.
 */
async function getActiveTempChannel(channelId) {
  if (!channelId) return null;
  if (activeTempChannelsCache.has(channelId)) {
    return activeTempChannelsCache.get(channelId);
  }
  const db = getPool();
  if (!db) return null;

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "ActiveTempChannel" WHERE "channelId" = $1', [channelId]);
    if (res.rows.length === 0) return null;
    activeTempChannelsCache.set(channelId, res.rows[0]);
    return res.rows[0];
  } catch (err) {
    console.warn('[DB] getActiveTempChannel hata:', err.message);
    return null;
  }
}

/**
 * Yeni açılan geçici ses kanalını kaydeder.
 */
async function saveActiveTempChannel(channelId, guildId, ownerId) {
  if (!channelId || !guildId || !ownerId) return null;
  const obj = { channelId, guildId, ownerId, createdAt: new Date() };
  activeTempChannelsCache.set(channelId, obj);

  const db = getPool();
  if (!db) return obj;

  await ensureTable(db);
  try {
    await db.query(
      'INSERT INTO "ActiveTempChannel" ("channelId", "guildId", "ownerId", "createdAt") VALUES ($1, $2, $3, NOW()) ON CONFLICT ("channelId") DO UPDATE SET "ownerId" = EXCLUDED."ownerId"',
      [channelId, guildId, ownerId]
    );
    return obj;
  } catch (err) {
    console.error('[DB] saveActiveTempChannel hata:', err.message);
    return obj;
  }
}

/**
 * Kapanan geçici ses kanalını siler.
 */
async function deleteActiveTempChannel(channelId) {
  if (!channelId) return false;
  activeTempChannelsCache.delete(channelId);

  const db = getPool();
  if (!db) return true;

  await ensureTable(db);
  try {
    await db.query('DELETE FROM "ActiveTempChannel" WHERE "channelId" = $1', [channelId]);
    return true;
  } catch (err) {
    console.warn('[DB] deleteActiveTempChannel hata:', err.message);
    return false;
  }
}

/**
 * Geçici ses kanalının sahibini günceller (Devretme).
 */
async function updateTempChannelOwner(channelId, newOwnerId) {
  if (!channelId || !newOwnerId) return false;
  const cached = activeTempChannelsCache.get(channelId);
  if (cached) {
    cached.ownerId = newOwnerId;
  }

  const db = getPool();
  if (!db) return true;

  await ensureTable(db);
  try {
    await db.query('UPDATE "ActiveTempChannel" SET "ownerId" = $1 WHERE "channelId" = $2', [newOwnerId, channelId]);
    return true;
  } catch (err) {
    console.error('[DB] updateTempChannelOwner hata:', err.message);
    return false;
  }
}

/**
 * Sunucudaki tüm aktif geçici ses kanallarını getirir.
 */
async function getAllActiveTempChannels(guildId = null) {
  const db = getPool();
  if (!db) {
    const list = Array.from(activeTempChannelsCache.values());
    return guildId ? list.filter((c) => c.guildId === guildId) : list;
  }

  await ensureTable(db);
  try {
    if (guildId) {
      const res = await db.query('SELECT * FROM "ActiveTempChannel" WHERE "guildId" = $1', [guildId]);
      return res.rows;
    }
    const res = await db.query('SELECT * FROM "ActiveTempChannel"');
    return res.rows;
  } catch (err) {
    console.warn('[DB] getAllActiveTempChannels hata:', err.message);
    return Array.from(activeTempChannelsCache.values());
  }
}

// ==========================================
// DAVET TAKİP SİSTEMİ (INVITE TRACKER)
// ==========================================

const DEFAULT_INVITE_SETTINGS = {
  enabled: true,
  channelId: null,
  leaveChannelId: null,
  fakeThresholdDays: 7,
  messageType: 'EMBED',
  welcomeMessage: '🎉 {user} sunucuya katıldı! Davet eden: {inviter} (**{total}** davet)',
  leaveMessage: '📤 {user} aramızdan ayrıldı. Davet eden: {inviter} (Kalan: **{total}** davet)',
  vanityMessage: '🎉 {user} sunucuya **Özel URL (Vanity)** ile katıldı!',
  directMessage: '🎉 {user} sunucuya doğrudan veya bot ile katıldı!',
  embedTitle: '📥 Yeni Üye Katıldı!',
  embedColor: '#5865F2',
  rewards: [],
};

async function getInviteSettings(guildId) {
  if (!guildId) return DEFAULT_INVITE_SETTINGS;
  const db = getPool();
  if (!db) {
    return inviteSettingsCache.get(guildId) || { ...DEFAULT_INVITE_SETTINGS, guildId };
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "InviteSettings" WHERE "guildId" = $1', [guildId]);
    if (res.rows.length === 0) {
      return { ...DEFAULT_INVITE_SETTINGS, guildId };
    }
    const row = res.rows[0];
    return {
      guildId: row.guildId,
      enabled: row.enabled,
      channelId: row.channelId,
      leaveChannelId: row.leaveChannelId,
      fakeThresholdDays: row.fakeThresholdDays ?? 7,
      messageType: row.messageType || 'EMBED',
      welcomeMessage: row.welcomeMessage || DEFAULT_INVITE_SETTINGS.welcomeMessage,
      leaveMessage: row.leaveMessage || DEFAULT_INVITE_SETTINGS.leaveMessage,
      vanityMessage: row.vanityMessage || DEFAULT_INVITE_SETTINGS.vanityMessage,
      directMessage: row.directMessage || DEFAULT_INVITE_SETTINGS.directMessage,
      embedTitle: row.embedTitle || DEFAULT_INVITE_SETTINGS.embedTitle,
      embedColor: row.embedColor || DEFAULT_INVITE_SETTINGS.embedColor,
      rewards: Array.isArray(row.rewards) ? row.rewards : [],
    };
  } catch (err) {
    console.warn('[DB] getInviteSettings hata:', err.message);
    return inviteSettingsCache.get(guildId) || { ...DEFAULT_INVITE_SETTINGS, guildId };
  }
}

async function saveInviteSettings(guildId, data = {}) {
  if (!guildId) return null;
  const current = await getInviteSettings(guildId);
  const updated = {
    ...current,
    ...data,
    guildId,
    rewards: Array.isArray(data.rewards) ? data.rewards : current.rewards,
    updatedAt: new Date(),
  };

  inviteSettingsCache.set(guildId, updated);

  const db = getPool();
  if (!db) return updated;

  await ensureTable(db);
  try {
    await db.query(
      `
      INSERT INTO "InviteSettings" (
        "guildId", "enabled", "channelId", "leaveChannelId", "fakeThresholdDays",
        "messageType", "welcomeMessage", "leaveMessage", "vanityMessage", "directMessage",
        "embedTitle", "embedColor", "rewards", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
      ON CONFLICT ("guildId") DO UPDATE SET
        "enabled" = EXCLUDED."enabled",
        "channelId" = EXCLUDED."channelId",
        "leaveChannelId" = EXCLUDED."leaveChannelId",
        "fakeThresholdDays" = EXCLUDED."fakeThresholdDays",
        "messageType" = EXCLUDED."messageType",
        "welcomeMessage" = EXCLUDED."welcomeMessage",
        "leaveMessage" = EXCLUDED."leaveMessage",
        "vanityMessage" = EXCLUDED."vanityMessage",
        "directMessage" = EXCLUDED."directMessage",
        "embedTitle" = EXCLUDED."embedTitle",
        "embedColor" = EXCLUDED."embedColor",
        "rewards" = EXCLUDED."rewards",
        "updatedAt" = NOW()
    `,
      [
        guildId,
        updated.enabled,
        updated.channelId,
        updated.leaveChannelId,
        updated.fakeThresholdDays,
        updated.messageType,
        updated.welcomeMessage,
        updated.leaveMessage,
        updated.vanityMessage,
        updated.directMessage,
        updated.embedTitle,
        updated.embedColor,
        JSON.stringify(updated.rewards),
      ]
    );
    return updated;
  } catch (err) {
    console.error('[DB] saveInviteSettings hata:', err.message);
    return updated;
  }
}

async function getInviteMember(guildId, memberId) {
  const key = `${guildId}_${memberId}`;
  const db = getPool();
  if (!db) {
    return inviteMembersCache.get(key) || null;
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "InviteMember" WHERE "guildId" = $1 AND "memberId" = $2', [
      guildId,
      memberId,
    ]);
    return res.rows[0] || null;
  } catch (err) {
    console.warn('[DB] getInviteMember hata:', err.message);
    return inviteMembersCache.get(key) || null;
  }
}

async function recordInviteMember(guildId, memberId, inviterId = null, code = null, isFake = false) {
  const key = `${guildId}_${memberId}`;
  const record = {
    id: key,
    guildId,
    memberId,
    inviterId,
    code,
    isFake: Boolean(isFake),
    createdAt: new Date(),
  };

  inviteMembersCache.set(key, record);

  const db = getPool();
  if (!db) return record;

  await ensureTable(db);
  try {
    await db.query(
      `
      INSERT INTO "InviteMember" ("id", "guildId", "memberId", "inviterId", "code", "isFake", "createdAt")
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      ON CONFLICT ("id") DO UPDATE SET
        "inviterId" = EXCLUDED."inviterId",
        "code" = EXCLUDED."code",
        "isFake" = EXCLUDED."isFake"
    `,
      [key, guildId, memberId, inviterId, code, isFake]
    );
    return record;
  } catch (err) {
    console.warn('[DB] recordInviteMember hata:', err.message);
    return record;
  }
}

async function getUserInviteStats(guildId, userId) {
  const key = `${guildId}_${userId}`;
  const fallback = {
    id: key,
    guildId,
    userId,
    regular: 0,
    fake: 0,
    left: 0,
    bonus: 0,
    total: 0,
  };

  const db = getPool();
  if (!db) {
    const cached = inviteStatsCache.get(key) || fallback;
    const total = Math.max(0, (cached.regular || 0) + (cached.bonus || 0) - (cached.left || 0) - (cached.fake || 0));
    return { ...cached, total };
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "InviteStats" WHERE "guildId" = $1 AND "userId" = $2', [guildId, userId]);
    if (res.rows.length === 0) return fallback;
    const row = res.rows[0];
    const regular = row.regular || 0;
    const fake = row.fake || 0;
    const left = row.left || 0;
    const bonus = row.bonus || 0;
    const total = Math.max(0, regular + bonus - left - fake);
    return { ...row, regular, fake, left, bonus, total };
  } catch (err) {
    console.warn('[DB] getUserInviteStats hata:', err.message);
    return fallback;
  }
}

async function updateUserInviteStats(guildId, userId, changes = {}) {
  const key = `${guildId}_${userId}`;
  const current = await getUserInviteStats(guildId, userId);

  const regular = Math.max(0, (current.regular || 0) + (changes.regularChange || 0));
  const fake = Math.max(0, (current.fake || 0) + (changes.fakeChange || 0));
  const left = Math.max(0, (current.left || 0) + (changes.leftChange || 0));
  const bonus = (current.bonus || 0) + (changes.bonusChange || 0);
  const total = Math.max(0, regular + bonus - left - fake);

  const updated = {
    id: key,
    guildId,
    userId,
    regular,
    fake,
    left,
    bonus,
    total,
    updatedAt: new Date(),
  };

  inviteStatsCache.set(key, updated);

  const db = getPool();
  if (!db) return updated;

  await ensureTable(db);
  try {
    await db.query(
      `
      INSERT INTO "InviteStats" ("id", "guildId", "userId", "regular", "fake", "left", "bonus", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      ON CONFLICT ("id") DO UPDATE SET
        "regular" = EXCLUDED."regular",
        "fake" = EXCLUDED."fake",
        "left" = EXCLUDED."left",
        "bonus" = EXCLUDED."bonus",
        "updatedAt" = NOW()
    `,
      [key, guildId, userId, regular, fake, left, bonus]
    );
    return updated;
  } catch (err) {
    console.warn('[DB] updateUserInviteStats hata:', err.message);
    return updated;
  }
}

async function setUserBonusInvites(guildId, userId, bonus) {
  const key = `${guildId}_${userId}`;
  const current = await getUserInviteStats(guildId, userId);
  const regular = current.regular || 0;
  const fake = current.fake || 0;
  const left = current.left || 0;
  const newBonus = Number(bonus) || 0;
  const total = Math.max(0, regular + newBonus - left - fake);

  const updated = {
    id: key,
    guildId,
    userId,
    regular,
    fake,
    left,
    bonus: newBonus,
    total,
    updatedAt: new Date(),
  };

  inviteStatsCache.set(key, updated);

  const db = getPool();
  if (!db) return updated;

  await ensureTable(db);
  try {
    await db.query(
      `
      INSERT INTO "InviteStats" ("id", "guildId", "userId", "regular", "fake", "left", "bonus", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      ON CONFLICT ("id") DO UPDATE SET
        "bonus" = EXCLUDED."bonus",
        "updatedAt" = NOW()
    `,
      [key, guildId, userId, regular, fake, left, newBonus]
    );
    return updated;
  } catch (err) {
    console.warn('[DB] setUserBonusInvites hata:', err.message);
    return updated;
  }
}

async function resetGuildInvites(guildId, userId = null) {
  const db = getPool();
  if (!db) {
    if (userId) {
      inviteStatsCache.delete(`${guildId}_${userId}`);
    } else {
      for (const [k, v] of inviteStatsCache.entries()) {
        if (v.guildId === guildId) inviteStatsCache.delete(k);
      }
    }
    return true;
  }

  await ensureTable(db);
  try {
    if (userId) {
      await db.query('DELETE FROM "InviteStats" WHERE "guildId" = $1 AND "userId" = $2', [guildId, userId]);
      await db.query('DELETE FROM "InviteMember" WHERE "guildId" = $1 AND "inviterId" = $2', [guildId, userId]);
      inviteStatsCache.delete(`${guildId}_${userId}`);
    } else {
      await db.query('DELETE FROM "InviteStats" WHERE "guildId" = $1', [guildId]);
      await db.query('DELETE FROM "InviteMember" WHERE "guildId" = $1', [guildId]);
      for (const [k, v] of inviteStatsCache.entries()) {
        if (v.guildId === guildId) inviteStatsCache.delete(k);
      }
    }
    return true;
  } catch (err) {
    console.warn('[DB] resetGuildInvites hata:', err.message);
    return false;
  }
}

async function getInviteLeaderboard(guildId, limit = 10) {
  const db = getPool();
  if (!db) {
    const list = Array.from(inviteStatsCache.values())
      .filter((s) => s.guildId === guildId)
      .map((s) => ({
        ...s,
        total: Math.max(0, (s.regular || 0) + (s.bonus || 0) - (s.left || 0) - (s.fake || 0)),
      }))
      .filter((s) => s.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, limit);
    return list;
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      `
      SELECT *, GREATEST(0, (regular + bonus - "left" - fake)) AS total
      FROM "InviteStats"
      WHERE "guildId" = $1
      ORDER BY total DESC, regular DESC
      LIMIT $2
    `,
      [guildId, limit]
    );
    return res.rows;
  } catch (err) {
    console.warn('[DB] getInviteLeaderboard hata:', err.message);
    return [];
  }
}

// ==========================================
// SADECE MEDYA / VİDEO KANALLARI (MEDIA CHANNELS)
// ==========================================

const DEFAULT_MEDIA_CHANNEL = {
  allowedType: 'ALL_MEDIA', // 'ALL_MEDIA' | 'IMAGE_ONLY' | 'VIDEO_ONLY'
  allowLinks: true,
  deleteWarningSeconds: 5,
  autoThread: false,
  autoReactions: '👍,❤️',
  exemptRoleIds: '',
};

async function getMediaChannels(guildId) {
  if (!guildId) return [];

  const cacheKey = `media:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return Array.from(mediaChannelsCache.values()).filter((c) => c.guildId === guildId);
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "MediaChannel" WHERE "guildId" = $1 ORDER BY "createdAt" ASC', [guildId]);
    const rows = res.rows || [];
    setHotCache(cacheKey, rows);
    return rows;
  } catch (err) {
    console.warn('[DB] getMediaChannels hata:', err.message);
    return Array.from(mediaChannelsCache.values()).filter((c) => c.guildId === guildId);
  }
}

async function getMediaChannel(guildId, channelId) {
  if (!guildId || !channelId) return null;
  const channels = await getMediaChannels(guildId);
  return channels.find((c) => c.channelId === channelId) || null;
}

async function saveMediaChannel(guildId, data = {}) {
  const channelId = data.channelId;
  if (!guildId || !channelId) return null;

  const key = `${guildId}_${channelId}`;
  const current = (await getMediaChannel(guildId, channelId)) || {};

  const record = {
    id: key,
    guildId,
    channelId,
    allowedType: data.allowedType || current.allowedType || DEFAULT_MEDIA_CHANNEL.allowedType,
    allowLinks: data.allowLinks !== undefined ? Boolean(data.allowLinks) : (current.allowLinks ?? DEFAULT_MEDIA_CHANNEL.allowLinks),
    deleteWarningSeconds: data.deleteWarningSeconds !== undefined ? Number(data.deleteWarningSeconds) : (current.deleteWarningSeconds ?? DEFAULT_MEDIA_CHANNEL.deleteWarningSeconds),
    autoThread: data.autoThread !== undefined ? Boolean(data.autoThread) : (current.autoThread ?? DEFAULT_MEDIA_CHANNEL.autoThread),
    autoReactions: data.autoReactions !== undefined ? data.autoReactions : (current.autoReactions ?? DEFAULT_MEDIA_CHANNEL.autoReactions),
    exemptRoleIds: data.exemptRoleIds !== undefined ? data.exemptRoleIds : (current.exemptRoleIds ?? DEFAULT_MEDIA_CHANNEL.exemptRoleIds),
    updatedAt: new Date(),
  };

  mediaChannelsCache.set(key, record);

  const db = getPool();
  if (!db) return record;

  await ensureTable(db);
  try {
    await db.query(
      `
      INSERT INTO "MediaChannel" (
        "id", "guildId", "channelId", "allowedType", "allowLinks",
        "deleteWarningSeconds", "autoThread", "autoReactions", "exemptRoleIds", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
      ON CONFLICT ("id") DO UPDATE SET
        "allowedType" = EXCLUDED."allowedType",
        "allowLinks" = EXCLUDED."allowLinks",
        "deleteWarningSeconds" = EXCLUDED."deleteWarningSeconds",
        "autoThread" = EXCLUDED."autoThread",
        "autoReactions" = EXCLUDED."autoReactions",
        "exemptRoleIds" = EXCLUDED."exemptRoleIds",
        "updatedAt" = NOW()
    `,
      [
        key,
        guildId,
        channelId,
        record.allowedType,
        record.allowLinks,
        record.deleteWarningSeconds,
        record.autoThread,
        record.autoReactions,
        record.exemptRoleIds,
      ]
    );
    invalidateHotCache(`media:${guildId}`);
    return record;
  } catch (err) {
    console.error('[DB] saveMediaChannel hata:', err.message);
    invalidateHotCache(`media:${guildId}`);
    return record;
  }
}

async function deleteMediaChannel(guildId, channelId) {
  if (!guildId || !channelId) return false;
  const key = `${guildId}_${channelId}`;
  mediaChannelsCache.delete(key);
  invalidateHotCache(`media:${guildId}`);

  const db = getPool();
  if (!db) return true;

  await ensureTable(db);
  try {
    await db.query('DELETE FROM "MediaChannel" WHERE "guildId" = $1 AND "channelId" = $2', [guildId, channelId]);
    invalidateHotCache(`media:${guildId}`);
    return true;
  } catch (err) {
    console.error('[DB] deleteMediaChannel hata:', err.message);
    return false;
  }
}

async function getAllActiveMediaChannels() {
  const db = getPool();
  if (!db) {
    return Array.from(mediaChannelsCache.values());
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "MediaChannel"');
    return res.rows;
  } catch (err) {
    console.warn('[DB] getAllActiveMediaChannels hata:', err.message);
    return Array.from(mediaChannelsCache.values());
  }
}

// ----------------------------------------------------
// ÇEKİLİŞ (GIVEAWAY) CRUD
// ----------------------------------------------------
const giveawayMemoryCache = new Map();

function normalizeGiveawayRow(row) {
  if (!row) return null;
  return {
    ...row,
    winnerCount: Math.max(1, Number(row.winnerCount) || 1),
    minLevel: Math.max(0, Number(row.minLevel) || 0),
    entryCost: Math.max(0, Number(row.entryCost) || 0),
    entries: Array.isArray(row.entries) ? row.entries : [],
    winners: Array.isArray(row.winners) ? row.winners : [],
  };
}

async function getGiveaways(guildId) {
  if (!guildId) return [];
  const db = getPool();
  if (!db) {
    return Array.from(giveawayMemoryCache.values())
      .filter((g) => g.guildId === guildId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "Giveaway" WHERE "guildId" = $1 ORDER BY "createdAt" DESC',
      [guildId]
    );
    return res.rows.map(normalizeGiveawayRow);
  } catch (err) {
    console.warn('[DB] getGiveaways hata:', err.message);
    return Array.from(giveawayMemoryCache.values()).filter((g) => g.guildId === guildId);
  }
}

async function getGiveawayById(id) {
  if (!id) return null;
  const db = getPool();
  if (!db) {
    return giveawayMemoryCache.get(id) || null;
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "Giveaway" WHERE "id" = $1 LIMIT 1', [id]);
    return res.rows[0] ? normalizeGiveawayRow(res.rows[0]) : null;
  } catch (err) {
    console.warn('[DB] getGiveawayById hata:', err.message);
    return giveawayMemoryCache.get(id) || null;
  }
}

async function getExpiredActiveGiveaways() {
  const db = getPool();
  const now = new Date();
  if (!db) {
    return Array.from(giveawayMemoryCache.values()).filter(
      (g) => g.status === 'ACTIVE' && new Date(g.endAt) <= now
    );
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "Giveaway" WHERE "status" = \'ACTIVE\' AND "endAt" <= NOW()'
    );
    return res.rows.map(normalizeGiveawayRow);
  } catch (err) {
    console.warn('[DB] getExpiredActiveGiveaways hata:', err.message);
    return [];
  }
}

async function saveGiveaway(data) {
  if (!data || !data.guildId) return null;
  const id = data.id || `gw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const normalized = {
    id,
    guildId: data.guildId,
    channelId: data.channelId,
    messageId: data.messageId || null,
    prize: String(data.prize || 'Ödül'),
    description: String(data.description || ''),
    winnerCount: Math.max(1, Number(data.winnerCount) || 1),
    endAt: data.endAt instanceof Date ? data.endAt : new Date(data.endAt),
    status: data.status || 'ACTIVE',
    hostUserId: data.hostUserId || null,
    requiredRoleId: data.requiredRoleId || null,
    minLevel: Math.max(0, Number(data.minLevel) || 0),
    entryCost: Math.max(0, Number(data.entryCost) || 0),
    entries: Array.isArray(data.entries) ? data.entries : [],
    winners: Array.isArray(data.winners) ? data.winners : [],
    createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
    updatedAt: new Date(),
  };

  giveawayMemoryCache.set(id, normalized);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `
        INSERT INTO "Giveaway" (
          "id", "guildId", "channelId", "messageId", "prize", "description",
          "winnerCount", "endAt", "status", "hostUserId", "requiredRoleId",
          "minLevel", "entryCost", "entries", "winners", "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11,
          $12, $13, $14, $15, $16, NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "channelId" = EXCLUDED."channelId",
          "messageId" = EXCLUDED."messageId",
          "prize" = EXCLUDED."prize",
          "description" = EXCLUDED."description",
          "winnerCount" = EXCLUDED."winnerCount",
          "endAt" = EXCLUDED."endAt",
          "status" = EXCLUDED."status",
          "hostUserId" = EXCLUDED."hostUserId",
          "requiredRoleId" = EXCLUDED."requiredRoleId",
          "minLevel" = EXCLUDED."minLevel",
          "entryCost" = EXCLUDED."entryCost",
          "entries" = EXCLUDED."entries",
          "winners" = EXCLUDED."winners",
          "updatedAt" = NOW()
      `,
        [
          normalized.id,
          normalized.guildId,
          normalized.channelId,
          normalized.messageId,
          normalized.prize,
          normalized.description,
          normalized.winnerCount,
          normalized.endAt,
          normalized.status,
          normalized.hostUserId,
          normalized.requiredRoleId,
          normalized.minLevel,
          normalized.entryCost,
          JSON.stringify(normalized.entries),
          JSON.stringify(normalized.winners),
          normalized.createdAt,
        ]
      );
    } catch (err) {
      console.warn('[DB] saveGiveaway hata:', err.message);
    }
  }

  return normalized;
}

/** Katılımcıyı atomik ekler. Çekiliş kapandıysa veya kullanıcı zaten kayıtlıysa null döner. */
async function addGiveawayEntry(id, userId) {
  if (!id || !userId) return null;
  const now = new Date();
  const db = getPool();
  if (!db) {
    const g = giveawayMemoryCache.get(id);
    if (!g || g.status !== 'ACTIVE' || new Date(g.endAt) <= now || g.entries.includes(userId)) return null;
    g.entries = [...g.entries, userId];
    return g;
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      `UPDATE "Giveaway"
       SET "entries" = COALESCE("entries", '[]'::jsonb) || $2::jsonb, "updatedAt" = NOW()
       WHERE "id" = $1 AND "status" = 'ACTIVE' AND "endAt" > $3
         AND NOT (COALESCE("entries", '[]'::jsonb) @> $2::jsonb)
       RETURNING *`,
      [id, JSON.stringify([userId]), now]
    );
    if (!res.rows[0]) return null;
    const updated = normalizeGiveawayRow(res.rows[0]);
    giveawayMemoryCache.set(id, updated);
    return updated;
  } catch (err) {
    console.warn('[DB] addGiveawayEntry hata:', err.message);
    return null;
  }
}

async function deleteGiveaway(guildId, id) {
  if (!id) return false;
  giveawayMemoryCache.delete(id);
  const db = getPool();
  if (!db) return true;

  await ensureTable(db);
  try {
    await db.query('DELETE FROM "Giveaway" WHERE "id" = $1 AND "guildId" = $2', [id, guildId]);
    return true;
  } catch (err) {
    console.warn('[DB] deleteGiveaway hata:', err.message);
    return false;
  }
}

// ----------------------------------------------------
// CANLI YAYIN & VİDEO BİLDİRİMLERİ CRUD
// ----------------------------------------------------
const streamNotifMemoryCache = new Map();

async function getStreamNotifications(guildId) {
  if (!guildId) return [];
  const db = getPool();
  if (!db) {
    return Array.from(streamNotifMemoryCache.values())
      .filter((s) => s.guildId === guildId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "StreamNotification" WHERE "guildId" = $1 ORDER BY "createdAt" DESC',
      [guildId]
    );
    return res.rows;
  } catch (err) {
    console.warn('[DB] getStreamNotifications hata:', err.message);
    return Array.from(streamNotifMemoryCache.values()).filter((s) => s.guildId === guildId);
  }
}

async function getAllEnabledStreamNotifications() {
  const db = getPool();
  if (!db) {
    return Array.from(streamNotifMemoryCache.values()).filter((s) => s.enabled !== false);
  }

  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "StreamNotification" WHERE "enabled" = true');
    return res.rows;
  } catch (err) {
    console.warn('[DB] getAllEnabledStreamNotifications hata:', err.message);
    return [];
  }
}

async function getStreamNotificationById(id) {
  if (!id) return null;
  const db = getPool();
  if (!db) {
    return streamNotifMemoryCache.get(id) || null;
  }

  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "StreamNotification" WHERE "id" = $1 LIMIT 1',
      [id]
    );
    return res.rows[0] || null;
  } catch (err) {
    console.warn('[DB] getStreamNotificationById hata:', err.message);
    return streamNotifMemoryCache.get(id) || null;
  }
}

async function saveStreamNotification(data) {
  if (!data || !data.guildId) return null;
  const id = data.id || `str_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const normalized = {
    id,
    guildId: data.guildId,
    channelId: data.channelId,
    platform: String(data.platform || 'KICK').toUpperCase(),
    username: String(data.username || '').trim(),
    displayName: String(data.displayName || '').trim(),
    mentionRoleId: String(data.mentionRoleId || ''),
    customMessage:
      data.customMessage ||
      '🔴 **{yayinci}** şu an **{platform}** üzerinde yayında! Kaçırma!',
    enabled: data.enabled !== undefined ? Boolean(data.enabled) : true,
    isLive: Boolean(data.isLive),
    lastNotifiedId: data.lastNotifiedId || null,
    lastCheckedAt: data.lastCheckedAt ? new Date(data.lastCheckedAt) : null,
    createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
    updatedAt: new Date(),
  };

  streamNotifMemoryCache.set(id, normalized);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `
        INSERT INTO "StreamNotification" (
          "id", "guildId", "channelId", "platform", "username", "displayName",
          "mentionRoleId", "customMessage", "enabled", "isLive", "lastNotifiedId",
          "lastCheckedAt", "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11,
          $12, $13, NOW()
        )
        ON CONFLICT ("id") DO UPDATE SET
          "channelId" = EXCLUDED."channelId",
          "platform" = EXCLUDED."platform",
          "username" = EXCLUDED."username",
          "displayName" = EXCLUDED."displayName",
          "mentionRoleId" = EXCLUDED."mentionRoleId",
          "customMessage" = EXCLUDED."customMessage",
          "enabled" = EXCLUDED."enabled",
          "isLive" = EXCLUDED."isLive",
          "lastNotifiedId" = EXCLUDED."lastNotifiedId",
          "lastCheckedAt" = EXCLUDED."lastCheckedAt",
          "updatedAt" = NOW()
      `,
        [
          normalized.id,
          normalized.guildId,
          normalized.channelId,
          normalized.platform,
          normalized.username,
          normalized.displayName,
          normalized.mentionRoleId,
          normalized.customMessage,
          normalized.enabled,
          normalized.isLive,
          normalized.lastNotifiedId,
          normalized.lastCheckedAt,
          normalized.createdAt,
        ]
      );
    } catch (err) {
      console.warn('[DB] saveStreamNotification hata:', err.message);
    }
  }

  return normalized;
}

async function deleteStreamNotification(guildId, id) {
  if (!id) return false;
  streamNotifMemoryCache.delete(id);
  const db = getPool();
  if (!db) return true;

  await ensureTable(db);
  try {
    await db.query(
      'DELETE FROM "StreamNotification" WHERE "id" = $1 AND "guildId" = $2',
      [id, guildId]
    );
    return true;
  } catch (err) {
    console.warn('[DB] deleteStreamNotification hata:', err.message);
    return false;
  }
}

const revokedSessionsMemory = new Map();

function pruneRevokedSessionsMemory() {
  const now = Date.now();
  for (const [jti, exp] of revokedSessionsMemory.entries()) {
    if (!exp || exp <= now) {
      revokedSessionsMemory.delete(jti);
    }
  }
}

async function revokeSessionToken(jti, expiresAtMs) {
  if (!jti || typeof jti !== 'string') return false;
  pruneRevokedSessionsMemory();
  const expMs = typeof expiresAtMs === 'number' && expiresAtMs > Date.now()
    ? expiresAtMs
    : Date.now() + 1000 * 60 * 60 * 24 * 7;
  revokedSessionsMemory.set(jti, expMs);

  const db = getPool();
  if (db) {
    try {
      await db.query(`DELETE FROM "RevokedSession" WHERE "expiresAt" <= NOW()`);
      await db.query(
        `INSERT INTO "RevokedSession" ("jti", "expiresAt") VALUES ($1, $2)
         ON CONFLICT ("jti") DO UPDATE SET "expiresAt" = EXCLUDED."expiresAt"`,
        [jti, new Date(expMs)]
      );
    } catch (err) {
      console.warn('[DB] revokeSessionToken hata:', err.message);
    }
  }
  return true;
}

async function isSessionTokenRevoked(jti) {
  if (!jti || typeof jti !== 'string') return false;
  pruneRevokedSessionsMemory();
  if (revokedSessionsMemory.has(jti)) return true;

  const db = getPool();
  if (db) {
    try {
      const res = await db.query(
        `SELECT "expiresAt" FROM "RevokedSession" WHERE "jti" = $1 AND "expiresAt" > NOW() LIMIT 1`,
        [jti]
      );
      if (res.rowCount > 0) {
        revokedSessionsMemory.set(jti, new Date(res.rows[0].expiresAt).getTime());
        return true;
      }
    } catch (err) {
      console.warn('[DB] isSessionTokenRevoked hata:', err.message);
    }
  }
  return false;
}

// ==========================================
// 🎂 DOĞUM GÜNÜ & ÖZEL GÜN TAKVİMİ (BIRTHDAYS)
// ==========================================
const birthdaySettingsMemory = new Map();
const userBirthdaysMemory = new Map(); // guildId -> Map<userId, row>

const defaultBirthdaySettings = (guildId) => ({
  guildId,
  enabled: false,
  channelId: '',
  roleId: '',
  announceHour: 9,
  rewardCoins: 500,
  embedColor: '#EC4899',
  messageTemplate: '🎂 Mutlu yıllar {user}! Bugün senin günün, iyi ki aramızdasın! 🎉',
  mentionEveryone: false,
});

async function getBirthdaySettings(guildId) {
  if (!guildId) return defaultBirthdaySettings('');
  const db = getPool();
  if (!db) {
    return birthdaySettingsMemory.get(guildId) || defaultBirthdaySettings(guildId);
  }
  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "BirthdaySettings" WHERE "guildId" = $1 LIMIT 1', [guildId]);
    if (res.rowCount > 0) {
      const merged = { ...defaultBirthdaySettings(guildId), ...res.rows[0] };
      birthdaySettingsMemory.set(guildId, merged);
      return merged;
    }
  } catch (err) {
    console.warn('[DB] getBirthdaySettings hata:', err.message);
  }
  return birthdaySettingsMemory.get(guildId) || defaultBirthdaySettings(guildId);
}

async function saveBirthdaySettings(guildId, data) {
  const current = await getBirthdaySettings(guildId);
  const merged = {
    ...current,
    guildId,
    enabled: data.enabled !== undefined ? Boolean(data.enabled) : current.enabled,
    channelId: data.channelId !== undefined ? String(data.channelId || '') : current.channelId,
    roleId: data.roleId !== undefined ? String(data.roleId || '') : current.roleId,
    announceHour:
      data.announceHour !== undefined
        ? Math.max(0, Math.min(23, Math.trunc(Number(data.announceHour) || 0)))
        : current.announceHour,
    rewardCoins:
      data.rewardCoins !== undefined
        ? Math.max(0, Math.trunc(Number(data.rewardCoins) || 0))
        : current.rewardCoins,
    embedColor:
      typeof data.embedColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(data.embedColor.trim())
        ? data.embedColor.trim()
        : current.embedColor,
    messageTemplate:
      data.messageTemplate !== undefined
        ? String(data.messageTemplate || defaultBirthdaySettings(guildId).messageTemplate)
        : current.messageTemplate,
    mentionEveryone:
      data.mentionEveryone !== undefined ? Boolean(data.mentionEveryone) : current.mentionEveryone,
  };
  birthdaySettingsMemory.set(guildId, merged);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `INSERT INTO "BirthdaySettings"
          ("guildId", "enabled", "channelId", "roleId", "announceHour", "rewardCoins", "embedColor", "messageTemplate", "mentionEveryone", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
         ON CONFLICT ("guildId") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "channelId" = EXCLUDED."channelId",
          "roleId" = EXCLUDED."roleId",
          "announceHour" = EXCLUDED."announceHour",
          "rewardCoins" = EXCLUDED."rewardCoins",
          "embedColor" = EXCLUDED."embedColor",
          "messageTemplate" = EXCLUDED."messageTemplate",
          "mentionEveryone" = EXCLUDED."mentionEveryone",
          "updatedAt" = NOW()`,
        [
          merged.guildId,
          merged.enabled,
          merged.channelId,
          merged.roleId,
          merged.announceHour,
          merged.rewardCoins,
          merged.embedColor,
          merged.messageTemplate,
          merged.mentionEveryone,
        ]
      );
    } catch (err) {
      console.warn('[DB] saveBirthdaySettings hata:', err.message);
    }
  }
  return merged;
}

async function getAllEnabledBirthdaySettings() {
  const db = getPool();
  if (!db) {
    return Array.from(birthdaySettingsMemory.values()).filter((s) => s.enabled);
  }
  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "BirthdaySettings" WHERE "enabled" = true');
    return res.rows.map((r) => ({ ...defaultBirthdaySettings(r.guildId), ...r }));
  } catch (err) {
    console.warn('[DB] getAllEnabledBirthdaySettings hata:', err.message);
    return Array.from(birthdaySettingsMemory.values()).filter((s) => s.enabled);
  }
}

async function setUserBirthday(guildId, userId, { username = '', day, month, year = null }) {
  const id = `${guildId}_${userId}`;
  const cleanYear = year ? Math.trunc(Number(year)) : null;
  const entry = {
    id,
    guildId,
    userId,
    username: String(username || ''),
    day: Math.trunc(Number(day)),
    month: Math.trunc(Number(month)),
    year: cleanYear,
    lastCelebratedYear: 0,
    roleAssignedAt: null,
  };

  if (!userBirthdaysMemory.has(guildId)) userBirthdaysMemory.set(guildId, new Map());
  const prev = userBirthdaysMemory.get(guildId).get(userId);
  if (prev) {
    entry.lastCelebratedYear = prev.lastCelebratedYear || 0;
    entry.roleAssignedAt = prev.roleAssignedAt || null;
  }
  userBirthdaysMemory.get(guildId).set(userId, entry);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      const res = await db.query(
        `INSERT INTO "UserBirthday" ("id", "guildId", "userId", "username", "day", "month", "year", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())
         ON CONFLICT ("guildId", "userId") DO UPDATE SET
           "username" = COALESCE(NULLIF(EXCLUDED."username", ''), "UserBirthday"."username"),
           "day" = EXCLUDED."day",
           "month" = EXCLUDED."month",
           "year" = EXCLUDED."year",
           "updatedAt" = NOW()
         RETURNING *`,
        [id, guildId, userId, entry.username, entry.day, entry.month, entry.year]
      );
      if (res.rowCount > 0) {
        userBirthdaysMemory.get(guildId).set(userId, res.rows[0]);
        return res.rows[0];
      }
    } catch (err) {
      console.warn('[DB] setUserBirthday hata:', err.message);
    }
  }
  return entry;
}

async function getUserBirthday(guildId, userId) {
  const db = getPool();
  if (!db) {
    return userBirthdaysMemory.get(guildId)?.get(userId) || null;
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "UserBirthday" WHERE "guildId" = $1 AND "userId" = $2 LIMIT 1',
      [guildId, userId]
    );
    return res.rowCount > 0 ? res.rows[0] : null;
  } catch (err) {
    console.warn('[DB] getUserBirthday hata:', err.message);
    return userBirthdaysMemory.get(guildId)?.get(userId) || null;
  }
}

async function deleteUserBirthday(guildId, userId) {
  userBirthdaysMemory.get(guildId)?.delete(userId);
  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      const res = await db.query(
        'DELETE FROM "UserBirthday" WHERE "guildId" = $1 AND "userId" = $2',
        [guildId, userId]
      );
      return res.rowCount > 0;
    } catch (err) {
      console.warn('[DB] deleteUserBirthday hata:', err.message);
      return false;
    }
  }
  return true;
}

async function listGuildBirthdays(guildId) {
  const db = getPool();
  if (!db) {
    const list = Array.from(userBirthdaysMemory.get(guildId)?.values() || []);
    return list.sort((a, b) => a.month - b.month || a.day - b.day);
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "UserBirthday" WHERE "guildId" = $1 ORDER BY "month" ASC, "day" ASC',
      [guildId]
    );
    return res.rows;
  } catch (err) {
    console.warn('[DB] listGuildBirthdays hata:', err.message);
    return Array.from(userBirthdaysMemory.get(guildId)?.values() || []);
  }
}

async function markBirthdayCelebrated(guildId, userId, year, roleAssigned = false) {
  const existing = userBirthdaysMemory.get(guildId)?.get(userId);
  if (existing) {
    existing.lastCelebratedYear = year;
    if (roleAssigned) existing.roleAssignedAt = new Date();
  }
  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `UPDATE "UserBirthday"
         SET "lastCelebratedYear" = $3,
             "roleAssignedAt" = CASE WHEN $4 THEN NOW() ELSE "roleAssignedAt" END,
             "updatedAt" = NOW()
         WHERE "guildId" = $1 AND "userId" = $2`,
        [guildId, userId, year, Boolean(roleAssigned)]
      );
    } catch (err) {
      console.warn('[DB] markBirthdayCelebrated hata:', err.message);
    }
  }
}

async function clearBirthdayRoleAssigned(guildId, userId) {
  const existing = userBirthdaysMemory.get(guildId)?.get(userId);
  if (existing) existing.roleAssignedAt = null;
  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        'UPDATE "UserBirthday" SET "roleAssignedAt" = NULL, "updatedAt" = NOW() WHERE "guildId" = $1 AND "userId" = $2',
        [guildId, userId]
      );
    } catch (err) {
      console.warn('[DB] clearBirthdayRoleAssigned hata:', err.message);
    }
  }
}

// ==========================================
// ⚠️ UYARI & SİCİL SİSTEMİ (WARNINGS)
// ==========================================
const warningSettingsMemory = new Map();
const userWarningsMemory = new Map(); // guildId -> UserWarning[]

const DEFAULT_WARNING_RULES = [
  { threshold: 3, action: 'TIMEOUT', durationMinutes: 60 },
  { threshold: 5, action: 'JAIL', durationMinutes: 0 },
];

const defaultWarningSettings = (guildId) => ({
  guildId,
  enabled: true,
  logChannelId: '',
  jailRoleId: '',
  dmNotify: true,
  rules: DEFAULT_WARNING_RULES.map((r) => ({ ...r })),
});

function sanitizeWarningRules(rules) {
  if (!Array.isArray(rules)) return DEFAULT_WARNING_RULES.map((r) => ({ ...r }));
  const allowedActions = new Set(['TIMEOUT', 'JAIL', 'KICK', 'BAN']);
  return rules
    .filter((r) => r && Number(r.threshold) >= 1 && allowedActions.has(String(r.action || '').toUpperCase()))
    .map((r) => ({
      threshold: Math.max(1, Math.min(50, Math.trunc(Number(r.threshold)))),
      action: String(r.action).toUpperCase(),
      durationMinutes: Math.max(0, Math.min(40320, Math.trunc(Number(r.durationMinutes) || 0))),
    }))
    .sort((a, b) => a.threshold - b.threshold);
}

async function getWarningSettings(guildId) {
  if (!guildId) return defaultWarningSettings('');
  const db = getPool();
  if (!db) {
    return warningSettingsMemory.get(guildId) || defaultWarningSettings(guildId);
  }
  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "WarningSettings" WHERE "guildId" = $1 LIMIT 1', [guildId]);
    if (res.rowCount > 0) {
      const row = res.rows[0];
      const merged = {
        ...defaultWarningSettings(guildId),
        ...row,
        rules: sanitizeWarningRules(typeof row.rules === 'string' ? JSON.parse(row.rules) : row.rules),
      };
      warningSettingsMemory.set(guildId, merged);
      return merged;
    }
  } catch (err) {
    console.warn('[DB] getWarningSettings hata:', err.message);
  }
  return warningSettingsMemory.get(guildId) || defaultWarningSettings(guildId);
}

async function saveWarningSettings(guildId, data) {
  const current = await getWarningSettings(guildId);
  const merged = {
    ...current,
    guildId,
    enabled: data.enabled !== undefined ? Boolean(data.enabled) : current.enabled,
    logChannelId: data.logChannelId !== undefined ? String(data.logChannelId || '') : current.logChannelId,
    jailRoleId: data.jailRoleId !== undefined ? String(data.jailRoleId || '') : current.jailRoleId,
    dmNotify: data.dmNotify !== undefined ? Boolean(data.dmNotify) : current.dmNotify,
    rules: data.rules !== undefined ? sanitizeWarningRules(data.rules) : current.rules,
  };
  warningSettingsMemory.set(guildId, merged);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `INSERT INTO "WarningSettings"
          ("guildId", "enabled", "logChannelId", "jailRoleId", "dmNotify", "rules", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,NOW())
         ON CONFLICT ("guildId") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "logChannelId" = EXCLUDED."logChannelId",
          "jailRoleId" = EXCLUDED."jailRoleId",
          "dmNotify" = EXCLUDED."dmNotify",
          "rules" = EXCLUDED."rules",
          "updatedAt" = NOW()`,
        [
          merged.guildId,
          merged.enabled,
          merged.logChannelId,
          merged.jailRoleId,
          merged.dmNotify,
          JSON.stringify(merged.rules || []),
        ]
      );
    } catch (err) {
      console.warn('[DB] saveWarningSettings hata:', err.message);
    }
  }
  return merged;
}

async function addUserWarning(guildId, { userId, username = '', moderatorId, moderatorName = '', reason }) {
  const id = `warn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const entry = {
    id,
    guildId,
    userId,
    username: String(username || ''),
    moderatorId: String(moderatorId || ''),
    moderatorName: String(moderatorName || ''),
    reason: String(reason || 'Sebep belirtilmedi').slice(0, 500),
    active: true,
    createdAt: new Date(),
  };

  if (!userWarningsMemory.has(guildId)) userWarningsMemory.set(guildId, []);
  userWarningsMemory.get(guildId).unshift(entry);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      const res = await db.query(
        `INSERT INTO "UserWarning"
          ("id", "guildId", "userId", "username", "moderatorId", "moderatorName", "reason", "active")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [id, guildId, userId, entry.username, entry.moderatorId, entry.moderatorName, entry.reason, true]
      );
      if (res.rowCount > 0) return res.rows[0];
    } catch (err) {
      console.warn('[DB] addUserWarning hata:', err.message);
    }
  }
  return entry;
}

async function getUserWarnings(guildId, userId) {
  const db = getPool();
  if (!db) {
    return (userWarningsMemory.get(guildId) || []).filter((w) => w.userId === userId && w.active);
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "UserWarning" WHERE "guildId" = $1 AND "userId" = $2 AND "active" = true ORDER BY "createdAt" DESC',
      [guildId, userId]
    );
    return res.rows;
  } catch (err) {
    console.warn('[DB] getUserWarnings hata:', err.message);
    return (userWarningsMemory.get(guildId) || []).filter((w) => w.userId === userId && w.active);
  }
}

async function listGuildWarnings(guildId, limit = 100) {
  const db = getPool();
  if (!db) {
    return (userWarningsMemory.get(guildId) || []).slice(0, limit);
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "UserWarning" WHERE "guildId" = $1 AND "active" = true ORDER BY "createdAt" DESC LIMIT $2',
      [guildId, limit]
    );
    return res.rows;
  } catch (err) {
    console.warn('[DB] listGuildWarnings hata:', err.message);
    return (userWarningsMemory.get(guildId) || []).slice(0, limit);
  }
}

async function deleteUserWarning(guildId, id) {
  const memList = userWarningsMemory.get(guildId);
  if (memList) {
    userWarningsMemory.set(guildId, memList.filter((w) => w.id !== id));
  }
  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      const res = await db.query(
        'DELETE FROM "UserWarning" WHERE "guildId" = $1 AND "id" = $2',
        [guildId, id]
      );
      return res.rowCount > 0;
    } catch (err) {
      console.warn('[DB] deleteUserWarning hata:', err.message);
      return false;
    }
  }
  return true;
}

async function clearUserWarnings(guildId, userId) {
  const memList = userWarningsMemory.get(guildId);
  if (memList) {
    userWarningsMemory.set(guildId, memList.filter((w) => w.userId !== userId));
  }
  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      const res = await db.query(
        'DELETE FROM "UserWarning" WHERE "guildId" = $1 AND "userId" = $2',
        [guildId, userId]
      );
      return res.rowCount;
    } catch (err) {
      console.warn('[DB] clearUserWarnings hata:', err.message);
      return 0;
    }
  }
  return 1;
}

// ==========================================
// 🗂️ SUNUCU YEDEKLEME & MARKETPLACE ŞABLONLARI
// ==========================================
const serverBackupsMemory = new Map(); // guildId -> ServerBackup[]
const serverTemplatesMemory = new Map(); // id -> ServerTemplate
const MAX_BACKUPS_PER_GUILD = 15;
const SHARE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function computeStructureCounts(structure) {
  const roles = Array.isArray(structure?.roles) ? structure.roles : [];
  const categories = Array.isArray(structure?.categories) ? structure.categories : [];
  let channelCount = 0;
  for (const c of categories) {
    if (Array.isArray(c?.channels)) channelCount += c.channels.length;
  }
  return {
    roleCount: roles.length,
    categoryCount: categories.length,
    channelCount,
  };
}

function generateShareCode() {
  const bytes = crypto.randomBytes(6);
  let code = 'MN-';
  for (let i = 0; i < 6; i++) {
    code += SHARE_CODE_ALPHABET[bytes[i] % SHARE_CODE_ALPHABET.length];
  }
  return code;
}

function parseJsonField(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

async function createServerBackup(guildId, { name, description = '', createdById = '', createdByName = '', structure }) {
  if (!guildId || !structure) {
    throw new Error('guildId ve structure gerekli.');
  }
  const counts = computeStructureCounts(structure);
  const id = `bkp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const entry = {
    id,
    guildId,
    name: String(name || structure.serverName || 'Sunucu Yedeği').trim().slice(0, 100),
    description: String(description || '').trim().slice(0, 300),
    createdById: String(createdById || ''),
    createdByName: String(createdByName || ''),
    roleCount: counts.roleCount,
    categoryCount: counts.categoryCount,
    channelCount: counts.channelCount,
    structure,
    createdAt: new Date(),
  };

  const memList = serverBackupsMemory.get(guildId) || [];
  memList.unshift(entry);
  if (memList.length > MAX_BACKUPS_PER_GUILD) {
    memList.length = MAX_BACKUPS_PER_GUILD;
  }
  serverBackupsMemory.set(guildId, memList);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `INSERT INTO "ServerBackup"
          ("id", "guildId", "name", "description", "createdById", "createdByName", "roleCount", "categoryCount", "channelCount", "structure")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
        [
          entry.id,
          entry.guildId,
          entry.name,
          entry.description,
          entry.createdById,
          entry.createdByName,
          entry.roleCount,
          entry.categoryCount,
          entry.channelCount,
          JSON.stringify(entry.structure),
        ]
      );
      await db.query(
        `DELETE FROM "ServerBackup"
         WHERE "guildId" = $1 AND "id" NOT IN (
           SELECT "id" FROM "ServerBackup" WHERE "guildId" = $1 ORDER BY "createdAt" DESC LIMIT $2
         )`,
        [guildId, MAX_BACKUPS_PER_GUILD]
      );
    } catch (err) {
      console.warn('[DB] createServerBackup hata:', err.message);
    }
  }
  return entry;
}

async function listServerBackups(guildId) {
  if (!guildId) return [];
  const db = getPool();
  if (!db) {
    return (serverBackupsMemory.get(guildId) || []).slice(0, MAX_BACKUPS_PER_GUILD);
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "ServerBackup" WHERE "guildId" = $1 ORDER BY "createdAt" DESC LIMIT $2',
      [guildId, MAX_BACKUPS_PER_GUILD]
    );
    return res.rows.map((r) => ({
      ...r,
      structure: parseJsonField(r.structure, {}),
    }));
  } catch (err) {
    console.warn('[DB] listServerBackups hata:', err.message);
    return serverBackupsMemory.get(guildId) || [];
  }
}

async function getServerBackup(guildId, id) {
  if (!guildId || !id) return null;
  const db = getPool();
  if (!db) {
    return (serverBackupsMemory.get(guildId) || []).find((b) => b.id === id) || null;
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "ServerBackup" WHERE "guildId" = $1 AND "id" = $2 LIMIT 1',
      [guildId, id]
    );
    if (res.rowCount > 0) {
      return { ...res.rows[0], structure: parseJsonField(res.rows[0].structure, {}) };
    }
    return null;
  } catch (err) {
    console.warn('[DB] getServerBackup hata:', err.message);
    return (serverBackupsMemory.get(guildId) || []).find((b) => b.id === id) || null;
  }
}

async function deleteServerBackup(guildId, id) {
  if (!guildId || !id) return false;
  const memList = serverBackupsMemory.get(guildId);
  if (memList) {
    serverBackupsMemory.set(guildId, memList.filter((b) => b.id !== id));
  }
  const db = getPool();
  if (!db) return true;
  await ensureTable(db);
  try {
    const res = await db.query(
      'DELETE FROM "ServerBackup" WHERE "guildId" = $1 AND "id" = $2',
      [guildId, id]
    );
    return res.rowCount > 0;
  } catch (err) {
    console.warn('[DB] deleteServerBackup hata:', err.message);
    return false;
  }
}

async function createServerTemplate({
  guildId = null,
  authorId,
  authorName = '',
  name,
  description = '',
  category = 'Topluluk',
  tags = [],
  isPublic = true,
  structure,
}) {
  if (!authorId || !structure) {
    throw new Error('authorId ve structure gerekli.');
  }
  const counts = computeStructureCounts(structure);
  const id = `tpl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  let shareCode = generateShareCode();
  for (let i = 0; i < 5; i++) {
    const exists = Array.from(serverTemplatesMemory.values()).some((t) => t.shareCode === shareCode);
    if (!exists) break;
    shareCode = generateShareCode();
  }

  const cleanTags = Array.isArray(tags)
    ? tags
        .map((t) => String(t || '').trim().slice(0, 24))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const now = new Date();
  const entry = {
    id,
    shareCode,
    guildId: guildId ? String(guildId) : null,
    authorId: String(authorId),
    authorName: String(authorName || 'Kullanıcı').slice(0, 64),
    name: String(name || structure.serverName || 'Paylaşılan Şablon').trim().slice(0, 80),
    description: String(description || '').trim().slice(0, 300),
    category: String(category || 'Topluluk').trim().slice(0, 40),
    tags: cleanTags,
    isPublic: Boolean(isPublic),
    roleCount: counts.roleCount,
    categoryCount: counts.categoryCount,
    channelCount: counts.channelCount,
    usesCount: 0,
    likesCount: 0,
    likedBy: [],
    structure,
    createdAt: now,
    updatedAt: now,
  };

  serverTemplatesMemory.set(entry.id, entry);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `INSERT INTO "ServerTemplate"
          ("id", "shareCode", "guildId", "authorId", "authorName", "name", "description", "category", "tags", "isPublic", "roleCount", "categoryCount", "channelCount", "usesCount", "likesCount", "likedBy", "structure", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,0,0,'[]'::jsonb,$14::jsonb,NOW())`,
        [
          entry.id,
          entry.shareCode,
          entry.guildId,
          entry.authorId,
          entry.authorName,
          entry.name,
          entry.description,
          entry.category,
          JSON.stringify(entry.tags),
          entry.isPublic,
          entry.roleCount,
          entry.categoryCount,
          entry.channelCount,
          JSON.stringify(entry.structure),
        ]
      );
    } catch (err) {
      console.warn('[DB] createServerTemplate hata:', err.message);
    }
  }
  return entry;
}

function normalizeTemplateRow(r) {
  return {
    ...r,
    tags: parseJsonField(r.tags, []),
    likedBy: parseJsonField(r.likedBy, []),
    structure: parseJsonField(r.structure, {}),
  };
}

async function listServerTemplates({
  category = '',
  search = '',
  sort = 'popular',
  authorId = '',
  publicOnly = true,
  limit = 60,
} = {}) {
  const db = getPool();
  let rows = [];

  if (!db) {
    rows = Array.from(serverTemplatesMemory.values());
  } else {
    await ensureTable(db);
    try {
      const conditions = [];
      const params = [];
      let idx = 1;

      if (authorId) {
        conditions.push(`"authorId" = $${idx++}`);
        params.push(String(authorId));
      } else if (publicOnly) {
        conditions.push(`"isPublic" = true`);
      }

      if (category && category !== 'Tümü') {
        conditions.push(`"category" = $${idx++}`);
        params.push(String(category));
      }

      if (search && search.trim()) {
        conditions.push(
          `(LOWER("name") LIKE $${idx} OR LOWER("description") LIKE $${idx} OR LOWER("shareCode") LIKE $${idx})`
        );
        params.push(`%${search.trim().toLowerCase()}%`);
        idx++;
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      let orderSql = '"usesCount" DESC, "likesCount" DESC, "createdAt" DESC';
      if (sort === 'newest') orderSql = '"createdAt" DESC';
      else if (sort === 'likes') orderSql = '"likesCount" DESC, "usesCount" DESC, "createdAt" DESC';

      params.push(Math.min(100, Math.max(1, Number(limit) || 60)));
      const res = await db.query(
        `SELECT * FROM "ServerTemplate" ${whereSql} ORDER BY ${orderSql} LIMIT $${idx}`,
        params
      );
      return res.rows.map(normalizeTemplateRow);
    } catch (err) {
      console.warn('[DB] listServerTemplates hata:', err.message);
      rows = Array.from(serverTemplatesMemory.values());
    }
  }

  let filtered = rows.filter((t) => {
    if (authorId) return t.authorId === authorId;
    return publicOnly ? Boolean(t.isPublic) : true;
  });
  if (category && category !== 'Tümü') {
    filtered = filtered.filter((t) => t.category === category);
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (t) =>
        (t.name || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.shareCode || '').toLowerCase().includes(q) ||
        (Array.isArray(t.tags) && t.tags.some((tag) => String(tag).toLowerCase().includes(q)))
    );
  }
  filtered.sort((a, b) => {
    if (sort === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
    if (sort === 'likes') return (b.likesCount || 0) - (a.likesCount || 0) || (b.usesCount || 0) - (a.usesCount || 0);
    return (b.usesCount || 0) - (a.usesCount || 0) || (b.likesCount || 0) - (a.likesCount || 0);
  });
  return filtered.slice(0, limit);
}

async function getServerTemplateById(id) {
  if (!id) return null;
  const db = getPool();
  if (!db) return serverTemplatesMemory.get(id) || null;
  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "ServerTemplate" WHERE "id" = $1 LIMIT 1', [id]);
    return res.rowCount > 0 ? normalizeTemplateRow(res.rows[0]) : null;
  } catch (err) {
    console.warn('[DB] getServerTemplateById hata:', err.message);
    return serverTemplatesMemory.get(id) || null;
  }
}

async function getServerTemplateByShareCode(shareCode) {
  if (!shareCode || typeof shareCode !== 'string') return null;
  const normalized = shareCode.trim().toUpperCase();
  const db = getPool();
  if (!db) {
    return Array.from(serverTemplatesMemory.values()).find((t) => t.shareCode === normalized) || null;
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "ServerTemplate" WHERE UPPER("shareCode") = $1 LIMIT 1',
      [normalized]
    );
    return res.rowCount > 0 ? normalizeTemplateRow(res.rows[0]) : null;
  } catch (err) {
    console.warn('[DB] getServerTemplateByShareCode hata:', err.message);
    return Array.from(serverTemplatesMemory.values()).find((t) => t.shareCode === normalized) || null;
  }
}

async function incrementServerTemplateUses(id) {
  const mem = serverTemplatesMemory.get(id);
  if (mem) mem.usesCount = (mem.usesCount || 0) + 1;
  const db = getPool();
  if (!db) return mem || null;
  await ensureTable(db);
  try {
    const res = await db.query(
      'UPDATE "ServerTemplate" SET "usesCount" = "usesCount" + 1, "updatedAt" = NOW() WHERE "id" = $1 RETURNING *',
      [id]
    );
    return res.rowCount > 0 ? normalizeTemplateRow(res.rows[0]) : mem;
  } catch (err) {
    console.warn('[DB] incrementServerTemplateUses hata:', err.message);
    return mem || null;
  }
}

async function toggleServerTemplateLike(id, userId) {
  if (!id || !userId) return { success: false };
  const tpl = await getServerTemplateById(id);
  if (!tpl) return { success: false, notFound: true };

  const currentLikedBy = Array.isArray(tpl.likedBy) ? [...tpl.likedBy] : [];
  const existsIdx = currentLikedBy.indexOf(userId);
  let likedByMe = false;
  if (existsIdx >= 0) {
    currentLikedBy.splice(existsIdx, 1);
    likedByMe = false;
  } else {
    currentLikedBy.push(userId);
    likedByMe = true;
  }
  const likesCount = currentLikedBy.length;

  const mem = serverTemplatesMemory.get(id);
  if (mem) {
    mem.likedBy = currentLikedBy;
    mem.likesCount = likesCount;
  }

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        'UPDATE "ServerTemplate" SET "likedBy" = $2::jsonb, "likesCount" = $3, "updatedAt" = NOW() WHERE "id" = $1',
        [id, JSON.stringify(currentLikedBy), likesCount]
      );
    } catch (err) {
      console.warn('[DB] toggleServerTemplateLike hata:', err.message);
    }
  }

  return { success: true, likesCount, likedByMe };
}

async function deleteServerTemplate(id, authorId) {
  if (!id || !authorId) return { success: false, forbidden: true };
  const tpl = await getServerTemplateById(id);
  if (!tpl) return { success: false, notFound: true };
  if (tpl.authorId !== String(authorId)) {
    return { success: false, forbidden: true };
  }

  serverTemplatesMemory.delete(id);
  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      const res = await db.query(
        'DELETE FROM "ServerTemplate" WHERE "id" = $1 AND "authorId" = $2',
        [id, String(authorId)]
      );
      return { success: res.rowCount > 0 };
    } catch (err) {
      console.warn('[DB] deleteServerTemplate hata:', err.message);
      return { success: false };
    }
  }
  return { success: true };
}

// ==========================================
// 3.39. SOHBET OYUNLARI (KELİME & BOM)
// ==========================================
const miniGameSettingsMemory = new Map();

function defaultMiniGameSettings(guildId) {
  return {
    guildId: String(guildId || ''),
    wordEnabled: false,
    wordChannelId: '',
    wordAllowSelfPlay: false,
    wordTdkCheck: true,
    wordResetOnMistake: false,
    wordRewardCoins: 0,
    wordCurrentWord: '',
    wordCurrentLetter: '',
    wordLastUserId: '',
    wordStreak: 0,
    wordHighScore: 0,
    wordUsedWords: [],
    bomEnabled: false,
    bomChannelId: '',
    bomNumber: 5,
    bomIncludeDigit: false,
    bomAllowSelfPlay: false,
    bomResetOnMistake: true,
    bomRewardCoins: 0,
    bomCurrentNumber: 0,
    bomLastUserId: '',
    bomHighScore: 0,
  };
}

function normalizeMiniGameRow(guildId, row = {}) {
  const base = defaultMiniGameSettings(guildId);
  let usedWords = [];
  if (Array.isArray(row.wordUsedWords)) {
    usedWords = row.wordUsedWords.map((w) => String(w));
  } else if (typeof row.wordUsedWords === 'string') {
    try {
      const parsed = JSON.parse(row.wordUsedWords);
      if (Array.isArray(parsed)) usedWords = parsed.map((w) => String(w));
    } catch {}
  }

  return {
    ...base,
    ...row,
    guildId: String(guildId),
    wordEnabled: Boolean(row.wordEnabled ?? base.wordEnabled),
    wordChannelId: String(row.wordChannelId ?? base.wordChannelId),
    wordAllowSelfPlay: Boolean(row.wordAllowSelfPlay ?? base.wordAllowSelfPlay),
    wordTdkCheck: Boolean(row.wordTdkCheck ?? base.wordTdkCheck),
    wordResetOnMistake: Boolean(row.wordResetOnMistake ?? base.wordResetOnMistake),
    wordRewardCoins: Math.max(0, Math.min(5000, Math.floor(Number(row.wordRewardCoins ?? base.wordRewardCoins) || 0))),
    wordCurrentWord: String(row.wordCurrentWord ?? base.wordCurrentWord),
    wordCurrentLetter: String(row.wordCurrentLetter ?? base.wordCurrentLetter),
    wordLastUserId: String(row.wordLastUserId ?? base.wordLastUserId),
    wordStreak: Math.max(0, Math.floor(Number(row.wordStreak ?? base.wordStreak) || 0)),
    wordHighScore: Math.max(0, Math.floor(Number(row.wordHighScore ?? base.wordHighScore) || 0)),
    wordUsedWords: usedWords.slice(-2000),
    bomEnabled: Boolean(row.bomEnabled ?? base.bomEnabled),
    bomChannelId: String(row.bomChannelId ?? base.bomChannelId),
    bomNumber: Math.max(2, Math.min(20, Math.floor(Number(row.bomNumber ?? base.bomNumber) || 5))),
    bomIncludeDigit: Boolean(row.bomIncludeDigit ?? base.bomIncludeDigit),
    bomAllowSelfPlay: Boolean(row.bomAllowSelfPlay ?? base.bomAllowSelfPlay),
    bomResetOnMistake: Boolean(row.bomResetOnMistake ?? base.bomResetOnMistake),
    bomRewardCoins: Math.max(0, Math.min(5000, Math.floor(Number(row.bomRewardCoins ?? base.bomRewardCoins) || 0))),
    bomCurrentNumber: Math.max(0, Math.floor(Number(row.bomCurrentNumber ?? base.bomCurrentNumber) || 0)),
    bomLastUserId: String(row.bomLastUserId ?? base.bomLastUserId),
    bomHighScore: Math.max(0, Math.floor(Number(row.bomHighScore ?? base.bomHighScore) || 0)),
  };
}

async function getMiniGameSettings(guildId) {
  if (!guildId) return defaultMiniGameSettings('');

  const cacheKey = `minigames:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return miniGameSettingsMemory.get(guildId) || defaultMiniGameSettings(guildId);
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "MiniGameSettings" WHERE "guildId" = $1 LIMIT 1',
      [guildId]
    );
    if (res.rows[0]) {
      const normalized = normalizeMiniGameRow(guildId, res.rows[0]);
      miniGameSettingsMemory.set(guildId, normalized);
      setHotCache(cacheKey, normalized);
      return normalized;
    }
  } catch (err) {
    console.warn('[DB] getMiniGameSettings hata:', err.message);
  }
  const def = miniGameSettingsMemory.get(guildId) || defaultMiniGameSettings(guildId);
  setHotCache(cacheKey, def);
  return def;
}

async function saveMiniGameSettings(guildId, data = {}) {
  const current = await getMiniGameSettings(guildId);
  const merged = normalizeMiniGameRow(guildId, { ...current, ...data });
  miniGameSettingsMemory.set(guildId, merged);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `INSERT INTO "MiniGameSettings" (
          "guildId", "wordEnabled", "wordChannelId", "wordAllowSelfPlay", "wordTdkCheck",
          "wordResetOnMistake", "wordRewardCoins", "wordCurrentWord", "wordCurrentLetter",
          "wordLastUserId", "wordStreak", "wordHighScore", "wordUsedWords",
          "bomEnabled", "bomChannelId", "bomNumber", "bomIncludeDigit",
          "bomAllowSelfPlay", "bomResetOnMistake", "bomRewardCoins",
          "bomCurrentNumber", "bomLastUserId", "bomHighScore", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10, $11, $12, $13::jsonb,
          $14, $15, $16, $17,
          $18, $19, $20,
          $21, $22, $23, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("guildId") DO UPDATE SET
          "wordEnabled" = EXCLUDED."wordEnabled",
          "wordChannelId" = EXCLUDED."wordChannelId",
          "wordAllowSelfPlay" = EXCLUDED."wordAllowSelfPlay",
          "wordTdkCheck" = EXCLUDED."wordTdkCheck",
          "wordResetOnMistake" = EXCLUDED."wordResetOnMistake",
          "wordRewardCoins" = EXCLUDED."wordRewardCoins",
          "wordCurrentWord" = EXCLUDED."wordCurrentWord",
          "wordCurrentLetter" = EXCLUDED."wordCurrentLetter",
          "wordLastUserId" = EXCLUDED."wordLastUserId",
          "wordStreak" = EXCLUDED."wordStreak",
          "wordHighScore" = EXCLUDED."wordHighScore",
          "wordUsedWords" = EXCLUDED."wordUsedWords",
          "bomEnabled" = EXCLUDED."bomEnabled",
          "bomChannelId" = EXCLUDED."bomChannelId",
          "bomNumber" = EXCLUDED."bomNumber",
          "bomIncludeDigit" = EXCLUDED."bomIncludeDigit",
          "bomAllowSelfPlay" = EXCLUDED."bomAllowSelfPlay",
          "bomResetOnMistake" = EXCLUDED."bomResetOnMistake",
          "bomRewardCoins" = EXCLUDED."bomRewardCoins",
          "bomCurrentNumber" = EXCLUDED."bomCurrentNumber",
          "bomLastUserId" = EXCLUDED."bomLastUserId",
          "bomHighScore" = EXCLUDED."bomHighScore",
          "updatedAt" = CURRENT_TIMESTAMP`,
        [
          merged.guildId,
          merged.wordEnabled,
          merged.wordChannelId,
          merged.wordAllowSelfPlay,
          merged.wordTdkCheck,
          merged.wordResetOnMistake,
          merged.wordRewardCoins,
          merged.wordCurrentWord,
          merged.wordCurrentLetter,
          merged.wordLastUserId,
          merged.wordStreak,
          merged.wordHighScore,
          JSON.stringify(merged.wordUsedWords),
          merged.bomEnabled,
          merged.bomChannelId,
          merged.bomNumber,
          merged.bomIncludeDigit,
          merged.bomAllowSelfPlay,
          merged.bomResetOnMistake,
          merged.bomRewardCoins,
          merged.bomCurrentNumber,
          merged.bomLastUserId,
          merged.bomHighScore,
        ]
      );
    } catch (err) {
      console.warn('[DB] saveMiniGameSettings hata:', err.message);
    }
  }
  setHotCache(`minigames:${guildId}`, merged);
  return merged;
}

async function resetWordGame(guildId, startWord = '', startLetter = '') {
  const current = await getMiniGameSettings(guildId);
  const raw = String(startWord || '').trim().toLocaleLowerCase('tr-TR');
  const isValidStart =
    raw.length >= 2 &&
    raw.length <= 32 &&
    /^[a-zçğıöşü]+$/.test(raw) &&
    !raw.endsWith('ğ');

  const rawLetter = String(startLetter || '').trim().toLocaleLowerCase('tr-TR');
  const isValidLetter =
    rawLetter.length === 1 &&
    /^[a-zçğıöşü]$/.test(rawLetter) &&
    rawLetter !== 'ğ';

  return saveMiniGameSettings(guildId, {
    ...current,
    wordStreak: 0,
    wordLastUserId: '',
    wordCurrentWord: isValidStart ? raw : '',
    wordCurrentLetter: isValidStart ? raw[raw.length - 1] : isValidLetter ? rawLetter : '',
    wordUsedWords: isValidStart ? [raw] : [],
  });
}

async function resetBomGame(guildId) {
  const current = await getMiniGameSettings(guildId);
  return saveMiniGameSettings(guildId, {
    ...current,
    bomCurrentNumber: 0,
    bomLastUserId: '',
  });
}

// ==========================================
// 3.40. GÜNLÜK AKTİVİTE & BÜYÜME ANALİTİĞİ
// ==========================================
const guildDailyStatMemory = new Map(); // `${guildId}_${date}` -> { messages, voiceMinutes, joins, leaves }
const ALLOWED_ANALYTICS_FIELDS = new Set(['messages', 'voiceMinutes', 'joins', 'leaves']);

function getIstanbulDateKey(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(date); // YYYY-MM-DD
}

const pendingDailyStats = new Map();
let dailyStatsFlushTimer = null;
let isFlushingDailyStats = false;
let dailyStatsShutdownHookRegistered = false;

async function flushPendingDailyStats() {
  if (pendingDailyStats.size === 0 || isFlushingDailyStats) return 0;
  const db = getPool();
  if (!db) return 0;

  isFlushingDailyStats = true;
  const entries = Array.from(pendingDailyStats.entries());
  pendingDailyStats.clear();

  try {
    await ensureTable(db);
    const guildIds = [];
    const dates = [];
    const messages = [];
    const voiceMinutes = [];
    const joins = [];
    const leaves = [];

    for (const [, item] of entries) {
      guildIds.push(item.guildId);
      dates.push(item.date);
      messages.push(item.messages);
      voiceMinutes.push(item.voiceMinutes);
      joins.push(item.joins);
      leaves.push(item.leaves);
    }

    await db.query(
      `INSERT INTO "GuildDailyStat" ("guildId", "date", "messages", "voiceMinutes", "joins", "leaves", "updatedAt")
       SELECT g, d, m, v, j, l, CURRENT_TIMESTAMP
       FROM UNNEST($1::text[], $2::text[], $3::int[], $4::int[], $5::int[], $6::int[]) AS t(g, d, m, v, j, l)
       ON CONFLICT ("guildId", "date") DO UPDATE SET
         "messages" = "GuildDailyStat"."messages" + EXCLUDED."messages",
         "voiceMinutes" = "GuildDailyStat"."voiceMinutes" + EXCLUDED."voiceMinutes",
         "joins" = "GuildDailyStat"."joins" + EXCLUDED."joins",
         "leaves" = "GuildDailyStat"."leaves" + EXCLUDED."leaves",
         "updatedAt" = CURRENT_TIMESTAMP`,
      [guildIds, dates, messages, voiceMinutes, joins, leaves]
    );

    return entries.length;
  } catch (err) {
    console.warn('[DB] flushPendingDailyStats hata:', err.message);
    // Başarısız olursa kayıp olmaması için birikenleri geri ekle
    for (const [k, item] of entries) {
      const cur = pendingDailyStats.get(k);
      if (cur) {
        cur.messages += item.messages;
        cur.voiceMinutes += item.voiceMinutes;
        cur.joins += item.joins;
        cur.leaves += item.leaves;
      } else {
        pendingDailyStats.set(k, item);
      }
    }
    return 0;
  } finally {
    isFlushingDailyStats = false;
  }
}

function ensureDailyStatBatcher() {
  if (!dailyStatsFlushTimer) {
    dailyStatsFlushTimer = setInterval(() => {
      flushPendingDailyStats().catch(() => {});
    }, 10000);
    if (typeof dailyStatsFlushTimer.unref === 'function') {
      dailyStatsFlushTimer.unref();
    }
  }
  if (!dailyStatsShutdownHookRegistered) {
    dailyStatsShutdownHookRegistered = true;
    const onShutdown = () => {
      flushPendingDailyStats().catch(() => {});
    };
    process.once('SIGTERM', onShutdown);
    process.once('SIGINT', onShutdown);
  }
}

async function incrementGuildDailyStat(guildId, field, amount = 1) {
  if (!guildId || !ALLOWED_ANALYTICS_FIELDS.has(field)) return false;
  const delta = Math.max(1, Math.floor(Number(amount) || 1));
  const dateKey = getIstanbulDateKey();
  const memKey = `${guildId}_${dateKey}`;

  const existing = guildDailyStatMemory.get(memKey) || {
    guildId: String(guildId),
    date: dateKey,
    messages: 0,
    voiceMinutes: 0,
    joins: 0,
    leaves: 0,
  };
  existing[field] = (existing[field] || 0) + delta;
  guildDailyStatMemory.set(memKey, existing);

  const db = getPool();
  if (db) {
    const batchKey = `${guildId}|${dateKey}`;
    const pending = pendingDailyStats.get(batchKey) || {
      guildId: String(guildId),
      date: dateKey,
      messages: 0,
      voiceMinutes: 0,
      joins: 0,
      leaves: 0,
    };
    pending[field] += delta;
    pendingDailyStats.set(batchKey, pending);
    ensureDailyStatBatcher();

    if (pendingDailyStats.size >= 250) {
      flushPendingDailyStats().catch(() => {});
    }
  }
  return true;
}

async function getGuildAnalytics(guildId, days = 14) {
  const safeDays = Math.max(7, Math.min(90, Math.floor(Number(days) || 14)));
  const dateKeys = [];
  const now = new Date();
  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    dateKeys.push(getIstanbulDateKey(d));
  }

  const rowMap = new Map();
  const db = getPool();
  if (db && guildId) {
    await ensureTable(db);
    try {
      const res = await db.query(
        `SELECT "date", "messages", "voiceMinutes", "joins", "leaves"
         FROM "GuildDailyStat"
         WHERE "guildId" = $1 AND "date" >= $2
         ORDER BY "date" ASC`,
        [String(guildId), dateKeys[0]]
      );
      for (const r of res.rows) {
        rowMap.set(r.date, {
          messages: Number(r.messages) || 0,
          voiceMinutes: Number(r.voiceMinutes) || 0,
          joins: Number(r.joins) || 0,
          leaves: Number(r.leaves) || 0,
        });
      }
    } catch (err) {
      console.warn('[DB] getGuildAnalytics hata:', err.message);
    }
    // Henüz veritabanına flush edilmemiş anlık sayaçları da yansıt
    for (const dk of dateKeys) {
      const pending = pendingDailyStats.get(`${guildId}|${dk}`);
      if (pending) {
        const cur = rowMap.get(dk) || { messages: 0, voiceMinutes: 0, joins: 0, leaves: 0 };
        rowMap.set(dk, {
          messages: cur.messages + pending.messages,
          voiceMinutes: cur.voiceMinutes + pending.voiceMinutes,
          joins: cur.joins + pending.joins,
          leaves: cur.leaves + pending.leaves,
        });
      }
    }
  } else if (guildId) {
    for (const dk of dateKeys) {
      const mem = guildDailyStatMemory.get(`${guildId}_${dk}`);
      if (mem) {
        rowMap.set(dk, {
          messages: Number(mem.messages) || 0,
          voiceMinutes: Number(mem.voiceMinutes) || 0,
          joins: Number(mem.joins) || 0,
          leaves: Number(mem.leaves) || 0,
        });
      }
    }
  }

  const totals = { messages: 0, voiceMinutes: 0, joins: 0, leaves: 0, netGrowth: 0 };
  const series = dateKeys.map((dk) => {
    const row = rowMap.get(dk) || { messages: 0, voiceMinutes: 0, joins: 0, leaves: 0 };
    totals.messages += row.messages;
    totals.voiceMinutes += row.voiceMinutes;
    totals.joins += row.joins;
    totals.leaves += row.leaves;
    const [, m, d] = dk.split('-');
    return {
      date: dk,
      label: `${d}.${m}`,
      ...row,
    };
  });
  totals.netGrowth = totals.joins - totals.leaves;

  return { days: safeDays, series, totals };
}

// ==========================================
// 3.41. EMOJİ ROL PANELLERİ (REACTION ROLES)
// ==========================================
const reactionRolePanelsMemory = new Map();

function normalizeReactionRoleRow(row = {}) {
  let reactions = [];
  if (Array.isArray(row.reactions)) {
    reactions = row.reactions;
  } else if (typeof row.reactions === 'string') {
    try {
      const parsed = JSON.parse(row.reactions || '[]');
      if (Array.isArray(parsed)) reactions = parsed;
    } catch {}
  }

  return {
    id: String(row.id || ''),
    guildId: String(row.guildId || ''),
    name: String(row.name || 'Emoji Rol Paneli'),
    title: String(row.title || 'Emoji Rol Paneli'),
    description: row.description !== undefined ? String(row.description) : 'Aşağıdaki tepkilere tıklayarak rol alabilirsiniz.',
    messageType: row.messageType === 'CONTAINER' ? 'CONTAINER' : 'EMBED',
    accentColor: String(row.accentColor || '#5865F2'),
    channelId: String(row.channelId || ''),
    messageId: String(row.messageId || ''),
    existingMessage: Boolean(row.existingMessage),
    uniqueMode: Boolean(row.uniqueMode),
    reactions: reactions
      .filter((r) => r && r.emoji && r.roleId)
      .map((r) => ({
        emoji: String(r.emoji).trim(),
        roleId: String(r.roleId).trim(),
        label: String(r.label || '').trim(),
      })),
    createdAt: row.createdAt || new Date(),
    updatedAt: row.updatedAt || new Date(),
  };
}

async function getReactionRolePanels(guildId) {
  if (!guildId) return [];
  const db = getPool();
  if (!db) {
    return Array.from(reactionRolePanelsMemory.values()).filter((p) => p.guildId === guildId);
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "ReactionRolePanel" WHERE "guildId" = $1 ORDER BY "createdAt" DESC',
      [guildId]
    );
    const panels = res.rows.map(normalizeReactionRoleRow);
    for (const p of panels) reactionRolePanelsMemory.set(p.id, p);
    return panels;
  } catch (err) {
    console.warn('[DB] getReactionRolePanels hata:', err.message);
    return Array.from(reactionRolePanelsMemory.values()).filter((p) => p.guildId === guildId);
  }
}

async function getReactionRolePanel(panelId) {
  if (!panelId) return null;
  if (reactionRolePanelsMemory.has(panelId)) return reactionRolePanelsMemory.get(panelId);
  const db = getPool();
  if (!db) return null;
  await ensureTable(db);
  try {
    const res = await db.query('SELECT * FROM "ReactionRolePanel" WHERE "id" = $1 LIMIT 1', [panelId]);
    if (res.rows[0]) {
      const p = normalizeReactionRoleRow(res.rows[0]);
      reactionRolePanelsMemory.set(p.id, p);
      return p;
    }
  } catch (err) {
    console.warn('[DB] getReactionRolePanel hata:', err.message);
  }
  return null;
}

async function getReactionRolePanelByMessage(guildId, messageId) {
  if (!guildId || !messageId) return null;
  for (const p of reactionRolePanelsMemory.values()) {
    if (p.guildId === guildId && p.messageId === messageId) return p;
  }
  const db = getPool();
  if (!db) return null;
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "ReactionRolePanel" WHERE "guildId" = $1 AND "messageId" = $2 LIMIT 1',
      [guildId, messageId]
    );
    if (res.rows[0]) {
      const p = normalizeReactionRoleRow(res.rows[0]);
      reactionRolePanelsMemory.set(p.id, p);
      return p;
    }
  } catch (err) {
    console.warn('[DB] getReactionRolePanelByMessage hata:', err.message);
  }
  return null;
}

async function saveReactionRolePanel(guildId, data = {}) {
  if (!guildId) return null;
  const id = data.id || `rrp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const existing = (await getReactionRolePanel(id)) || {};
  const normalized = normalizeReactionRoleRow({ ...existing, ...data, id, guildId });
  reactionRolePanelsMemory.set(id, normalized);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `INSERT INTO "ReactionRolePanel" (
          "id", "guildId", "name", "title", "description", "messageType",
          "accentColor", "channelId", "messageId", "existingMessage",
          "uniqueMode", "reactions", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, CURRENT_TIMESTAMP)
        ON CONFLICT ("id") DO UPDATE SET
          "name" = EXCLUDED."name",
          "title" = EXCLUDED."title",
          "description" = EXCLUDED."description",
          "messageType" = EXCLUDED."messageType",
          "accentColor" = EXCLUDED."accentColor",
          "channelId" = EXCLUDED."channelId",
          "messageId" = EXCLUDED."messageId",
          "existingMessage" = EXCLUDED."existingMessage",
          "uniqueMode" = EXCLUDED."uniqueMode",
          "reactions" = EXCLUDED."reactions",
          "updatedAt" = CURRENT_TIMESTAMP`,
        [
          normalized.id,
          normalized.guildId,
          normalized.name,
          normalized.title,
          normalized.description,
          normalized.messageType,
          normalized.accentColor,
          normalized.channelId,
          normalized.messageId,
          normalized.existingMessage,
          normalized.uniqueMode,
          JSON.stringify(normalized.reactions),
        ]
      );
    } catch (err) {
      console.warn('[DB] saveReactionRolePanel hata:', err.message);
    }
  }
  return normalized;
}

async function deleteReactionRolePanel(guildId, panelId) {
  if (!panelId) return false;
  reactionRolePanelsMemory.delete(panelId);
  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query('DELETE FROM "ReactionRolePanel" WHERE "id" = $1 AND "guildId" = $2', [panelId, guildId]);
      return true;
    } catch (err) {
      console.warn('[DB] deleteReactionRolePanel hata:', err.message);
      return false;
    }
  }
  return true;
}

// ==========================================
// 3.42. CAPTCHA DOĞRULAMA SİSTEMİ
// ==========================================
const captchaSettingsMemory = new Map();
const ALLOWED_CAPTCHA_MODES = new Set(['IMAGE_CHANNEL', 'IMAGE_DM', 'WEB_TURNSTILE']);

function defaultCaptchaSettings(guildId) {
  return {
    guildId: String(guildId || ''),
    enabled: false,
    mode: 'IMAGE_CHANNEL',
    verifyChannelId: '',
    logChannelId: '',
    verifiedRoleId: '',
    unverifiedRoleId: '',
    timeoutSeconds: 120,
    maxAttempts: 3,
    kickOnFail: false,
    notifyDeleteSeconds: 10,
    panelTitle: '🛡️ Sunucu Doğrulama',
    panelDescription: 'Sunucuya erişmek için aşağıdaki butona tıklayarak robot olmadığınızı doğrulayın.',
    panelButtonLabel: 'Ben Robot Değilim',
    panelMessageId: '',
  };
}

function normalizeCaptchaSettings(guildId, row = {}) {
  const base = defaultCaptchaSettings(guildId);
  const rawMode = String(row.mode ?? base.mode).toUpperCase();
  const mode = ALLOWED_CAPTCHA_MODES.has(rawMode) ? rawMode : base.mode;
  return {
    ...base,
    ...row,
    guildId: String(guildId),
    enabled: Boolean(row.enabled ?? base.enabled),
    mode,
    verifyChannelId: String(row.verifyChannelId ?? base.verifyChannelId),
    logChannelId: String(row.logChannelId ?? base.logChannelId),
    verifiedRoleId: String(row.verifiedRoleId ?? base.verifiedRoleId),
    unverifiedRoleId: String(row.unverifiedRoleId ?? base.unverifiedRoleId),
    timeoutSeconds: Math.max(30, Math.min(600, Math.floor(Number(row.timeoutSeconds ?? base.timeoutSeconds) || 120))),
    maxAttempts: Math.max(1, Math.min(10, Math.floor(Number(row.maxAttempts ?? base.maxAttempts) || 3))),
    kickOnFail: Boolean(row.kickOnFail ?? base.kickOnFail),
    notifyDeleteSeconds: Math.max(0, Math.min(300, Math.floor(Number(row.notifyDeleteSeconds ?? base.notifyDeleteSeconds) || 0))),
    panelTitle: String(row.panelTitle ?? base.panelTitle).slice(0, 120),
    panelDescription: String(row.panelDescription ?? base.panelDescription).slice(0, 1000),
    panelButtonLabel: String(row.panelButtonLabel ?? base.panelButtonLabel).slice(0, 80) || 'Ben Robot Değilim',
    panelMessageId: String(row.panelMessageId ?? base.panelMessageId),
  };
}

async function getCaptchaSettings(guildId) {
  if (!guildId) return defaultCaptchaSettings('');

  const cacheKey = `captcha:${guildId}`;
  const cached = getHotCache(cacheKey);
  if (cached !== undefined) return cached;

  const db = getPool();
  if (!db) {
    return captchaSettingsMemory.get(guildId) || defaultCaptchaSettings(guildId);
  }
  await ensureTable(db);
  try {
    const res = await db.query(
      'SELECT * FROM "CaptchaSettings" WHERE "guildId" = $1 LIMIT 1',
      [guildId]
    );
    if (res.rows[0]) {
      const normalized = normalizeCaptchaSettings(guildId, res.rows[0]);
      captchaSettingsMemory.set(guildId, normalized);
      setHotCache(cacheKey, normalized);
      return normalized;
    }
  } catch (err) {
    console.warn('[DB] getCaptchaSettings hata:', err.message);
  }
  const def = captchaSettingsMemory.get(guildId) || defaultCaptchaSettings(guildId);
  setHotCache(cacheKey, def);
  return def;
}

async function saveCaptchaSettings(guildId, data = {}) {
  const current = await getCaptchaSettings(guildId);
  const merged = normalizeCaptchaSettings(guildId, { ...current, ...data });
  captchaSettingsMemory.set(guildId, merged);

  const db = getPool();
  if (db) {
    await ensureTable(db);
    try {
      await db.query(
        `INSERT INTO "CaptchaSettings" (
          "guildId", "enabled", "mode", "verifyChannelId", "logChannelId",
          "verifiedRoleId", "unverifiedRoleId", "timeoutSeconds", "maxAttempts",
          "kickOnFail", "notifyDeleteSeconds", "panelTitle", "panelDescription",
          "panelButtonLabel", "panelMessageId", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10, $11, $12, $13,
          $14, $15, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("guildId") DO UPDATE SET
          "enabled" = EXCLUDED."enabled",
          "mode" = EXCLUDED."mode",
          "verifyChannelId" = EXCLUDED."verifyChannelId",
          "logChannelId" = EXCLUDED."logChannelId",
          "verifiedRoleId" = EXCLUDED."verifiedRoleId",
          "unverifiedRoleId" = EXCLUDED."unverifiedRoleId",
          "timeoutSeconds" = EXCLUDED."timeoutSeconds",
          "maxAttempts" = EXCLUDED."maxAttempts",
          "kickOnFail" = EXCLUDED."kickOnFail",
          "notifyDeleteSeconds" = EXCLUDED."notifyDeleteSeconds",
          "panelTitle" = EXCLUDED."panelTitle",
          "panelDescription" = EXCLUDED."panelDescription",
          "panelButtonLabel" = EXCLUDED."panelButtonLabel",
          "panelMessageId" = EXCLUDED."panelMessageId",
          "updatedAt" = CURRENT_TIMESTAMP`,
        [
          merged.guildId,
          merged.enabled,
          merged.mode,
          merged.verifyChannelId,
          merged.logChannelId,
          merged.verifiedRoleId,
          merged.unverifiedRoleId,
          merged.timeoutSeconds,
          merged.maxAttempts,
          merged.kickOnFail,
          merged.notifyDeleteSeconds,
          merged.panelTitle,
          merged.panelDescription,
          merged.panelButtonLabel,
          merged.panelMessageId,
        ]
      );
    } catch (err) {
      console.warn('[DB] saveCaptchaSettings hata:', err.message);
    }
  }
  setHotCache(`captcha:${guildId}`, merged);
  return merged;
}

module.exports = {
  getCaptchaSettings,
  saveCaptchaSettings,
  getReactionRolePanels,
  getReactionRolePanel,
  getReactionRolePanelByMessage,
  saveReactionRolePanel,
  deleteReactionRolePanel,
  incrementGuildDailyStat,
  flushPendingDailyStats,
  getGuildAnalytics,
  getMiniGameSettings,
  saveMiniGameSettings,
  resetWordGame,
  resetBomGame,
  createServerBackup,
  listServerBackups,
  getServerBackup,
  deleteServerBackup,
  createServerTemplate,
  listServerTemplates,
  getServerTemplateById,
  getServerTemplateByShareCode,
  incrementServerTemplateUses,
  toggleServerTemplateLike,
  deleteServerTemplate,

  getBirthdaySettings,
  saveBirthdaySettings,
  getAllEnabledBirthdaySettings,
  setUserBirthday,
  getUserBirthday,
  deleteUserBirthday,
  listGuildBirthdays,
  markBirthdayCelebrated,
  clearBirthdayRoleAssigned,

  getWarningSettings,
  saveWarningSettings,
  addUserWarning,
  getUserWarnings,
  listGuildWarnings,
  deleteUserWarning,
  clearUserWarnings,

  revokeSessionToken,
  isSessionTokenRevoked,
  getAiSettings,
  saveAiSettings,
  getUserAiMemory,
  saveUserAiMemory,
  listUserAiMemories,
  deleteUserAiMemory,
  DEFAULT_AI_PROMPT,

  getTempVoiceSettings,
  saveTempVoiceSettings,
  getActiveTempChannel,
  saveActiveTempChannel,
  deleteActiveTempChannel,
  updateTempChannelOwner,
  getAllActiveTempChannels,
  getLevelSettings,
  saveLevelSettings,
  getUserLevel,
  addUserXp,
  updateUserLevel,
  getLevelLeaderboard,
  setUserLevelOrXp,

  getScheduledMessages,
  getScheduledMessage,
  saveScheduledMessage,
  deleteScheduledMessage,
  getAllActiveScheduledMessages,
  updateScheduledMessageRun,
  getEconomySettings,
  saveEconomySettings,
  getUserEconomy,
  updateUserEconomy,
  addWallet,
  spendWallet,
  claimEconomyReward,
  getEconomyLeaderboard,
  transferMoney,
  DEFAULT_JOBS,
  DEFAULT_RINGS,
  DEFAULT_INVESTMENTS,
  DEFAULT_CHARMS,
  DEFAULT_GAMES,
  mergeDefaultGames,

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
  addCustomVar,
  getTopCustomUserVars,
  listCustomVars,
  deleteCustomVar,
  getCustomMessages,
  saveCustomMessage,
  deleteCustomMessage,
  getModLogSettings,
  saveModLogSettings,
  getRegisterSettings,
  saveRegisterSettings,
  incrementStaffRegisterStat,
  getStaffRegisterStat,
  getClanTagSettings,
  saveClanTagSettings,
  getButtonRolePanels,
  getButtonRolePanel,
  saveButtonRolePanel,
  deleteButtonRolePanel,
  getUserCustomRole,
  saveUserCustomRole,
  deleteUserCustomRole,
  getTicketSettings,
  saveTicketSettings,
  createTicketCase,
  getTicketCase,
  getTicketCaseByChannel,
  getOpenTicketsByUser,
  closeTicketCase,
  getGuardSettings,
  saveGuardSettings,

  getInviteSettings,
  saveInviteSettings,
  getInviteMember,
  recordInviteMember,
  getUserInviteStats,
  updateUserInviteStats,
  setUserBonusInvites,
  resetGuildInvites,
  getInviteLeaderboard,

  getMediaChannels,
  getMediaChannel,
  saveMediaChannel,
  deleteMediaChannel,
  getAllActiveMediaChannels,

  getGiveaways,
  getGiveawayById,
  getExpiredActiveGiveaways,
  saveGiveaway,
  addGiveawayEntry,
  deleteGiveaway,

  getStreamNotifications,
  getAllEnabledStreamNotifications,
  getStreamNotificationById,
  saveStreamNotification,
  deleteStreamNotification,

  initDb,
};
