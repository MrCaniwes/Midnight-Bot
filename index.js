const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, GatewayIntentBits, Partials, Events } = require('discord.js');
const { startApiServer } = require('./src/api');
const { initDb } = require('./src/db');
const { startScheduler } = require('./src/scheduler');
const { startVoiceTracker } = require('./src/levels');
const { startGiveawayTicker } = require('./src/giveaways');
const { startStreamAlertTicker } = require('./src/streamAlerts');
const { startBirthdayTicker } = require('./src/birthdays');
const logger = require('./src/logger');

// Display aesthetic ASCII banner on startup
logger.banner();

const token = process.env.DISCORD_TOKEN;
if (!token) {
  logger.error('AUTH', 'DISCORD_TOKEN ortam değişkeni tanımlı değil! Lütfen .env dosyanızı kontrol edin.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration || GatewayIntentBits.GuildBans,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [
    Partials.GuildMember,
    Partials.User,
    Partials.Channel,
    Partials.Message,
    Partials.Reaction,
  ],
});

client.commands = new Collection();

// 1. Komutları Yükle
const commandsPath = path.join(__dirname, 'src', 'commands');
const commandFiles = fs
  .readdirSync(commandsPath)
  .filter((file) => file.endsWith('.js'));

for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file);
  const command = require(filePath);

  if (!command.data || typeof command.execute !== 'function') {
    throw new Error(`${filePath} geçerli bir komut modülü değil.`);
  }

  client.commands.set(command.data.name, command);
}
logger.success('COMMANDS', `${client.commands.size} adet slash komutu başarıyla yüklendi.`);

// 2. Eventleri Yükle
const eventsPath = path.join(__dirname, 'src', 'events');
const eventFiles = fs
  .readdirSync(eventsPath)
  .filter((file) => file.endsWith('.js'));

for (const file of eventFiles) {
  const filePath = path.join(eventsPath, file);
  const event = require(filePath);

  if (!event.name || typeof event.execute !== 'function') {
    throw new Error(`${filePath} geçerli bir event modülü değil.`);
  }

  const listener = (...args) => event.execute(...args, client);

  if (event.once) {
    client.once(event.name, listener);
  } else {
    client.on(event.name, listener);
  }
}
logger.success('EVENTS', `${eventFiles.length} adet event dinleyicisi başarıyla sisteme bağlandı.`);

// Hata Yakalayıcılar
process.on('unhandledRejection', (error) => {
  logger.error('CRASH', `İşlenmeyen Promise Hatası: ${error?.stack || error?.message || error}`);
});

process.on('uncaughtException', (error) => {
  if (error.code === 'EPIPE' || error.code === 'ECONNRESET' || error.errno === -32) {
    logger.warn('STREAM', 'Ses akış kesintisi (EPIPE/ECONNRESET) güvenle yutuldu, bot çalışmaya devam ediyor.');
    return;
  }
  logger.error('CRASH', `Yakalanmayan Hata: ${error?.stack || error?.message || error}`);
  process.exit(1);
});

// v15 Deprecation Fix: 'ready' yerine Events.ClientReady kullanıldı
client.once(Events.ClientReady, () => {
  const apiPort = process.env.PORT || 4000;
  startApiServer(client, apiPort);
  initDb();
  startScheduler(client);
  startVoiceTracker(client);
  startGiveawayTicker(client);
  startStreamAlertTicker(client);
  startBirthdayTicker(client);
});

client.login(token);
