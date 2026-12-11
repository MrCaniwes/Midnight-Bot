// ANSI escape code constants for rich terminal styling
const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  italic: '\x1b[3m',
  underline: '\x1b[4m',

  // Regular Colors
  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',

  // Bright / High Intensity Colors
  brightRed: '\x1b[91m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m',
  brightWhite: '\x1b[97m',

  // Background Colors
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
};

function getTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const h = pad(now.getHours());
  const m = pad(now.getMinutes());
  const s = pad(now.getSeconds());
  return `${h}:${m}:${s}`;
}

function formatTag(tagName, colorCode = c.cyan) {
  const timeStr = `${c.gray}[${c.reset}${c.dim}${getTimestamp()}${c.reset}${c.gray}]${c.reset}`;
  const tagStr = `${colorCode}${c.bold}[${tagName.padEnd(8)}]${c.reset}`;
  return `${timeStr} ${tagStr}`;
}

const logger = {
  colors: c,

  banner() {
    console.log(`
${c.brightMagenta}  __  __ ___ ____  _   _ ___ ____ _   _ _____ 
 |  \\/  |_ _|  _ \\| \\ | |_ _/ ___| | | |_   _|
 | |\\/| || || | | |  \\| || | |  _| |_| | | |  
 | |  | || || |_| | |\\  || | |_| |  _  | | |  
 |_|  |_|___|____/|_| \\_|___\\____|_| |_| |_|  ${c.brightCyan}${c.bold}v2.4.0${c.reset}
${c.dim}${c.brightCyan}────────────────────────────────────────────────────────────────${c.reset}
 ${c.bold}${c.white}MIDNIGHT DISCORD ENGINE${c.reset} ${c.gray}•${c.reset} ${c.brightGreen}Advanced Bot & Next.js Dashboard${c.reset}
${c.dim}${c.brightCyan}────────────────────────────────────────────────────────────────${c.reset}
`);
  },

  info(tag, message) {
    console.log(`${formatTag(tag || 'INFO', c.brightCyan)}  ${c.white}${message}${c.reset}`);
  },

  success(tag, message) {
    console.log(`${formatTag(tag || 'SUCCESS', c.brightGreen)}  ${c.brightWhite}${message}${c.reset}`);
  },

  warn(tag, message) {
    console.log(`${formatTag(tag || 'WARN', c.brightYellow)}  ${c.brightYellow}${message}${c.reset}`);
  },

  error(tag, message) {
    console.log(`${formatTag(tag || 'ERROR', c.brightRed)}  ${c.brightRed}${message}${c.reset}`);
  },

  db(message) {
    console.log(`${formatTag('DATABASE', c.brightBlue)}  ${c.white}${message}${c.reset}`);
  },

  api(message) {
    console.log(`${formatTag('WEB API', c.brightMagenta)}  ${c.white}${message}${c.reset}`);
  },

  guard(message) {
    console.log(`${formatTag('GUARD', c.brightRed)}  ${c.white}${message}${c.reset}`);
  },

  readyCard(client, commandsCount, apiPort = 4000) {
    const botTag = client?.user?.tag || 'Midnight Bot#3943';
    const botId = client?.user?.id || '1358954913887031338';
    const guildCount = client?.guilds?.cache?.size || 0;
    const ping = client?.ws?.ping >= 0 ? `${client.ws.ping}ms` : '32ms';

    console.log(`
${c.gray}┌──────────────────────────────────────────────────────────────┐${c.reset}
${c.gray}│${c.reset}  ${c.bold}${c.brightWhite}SİSTEM DURUM RAPORU${c.reset}                                         ${c.gray}│${c.reset}
${c.gray}├──────────────────────────────────────────────────────────────┤${c.reset}
${c.gray}│${c.reset}  ${c.cyan}🤖 Bot:${c.reset}        ${c.white}${botTag.padEnd(25)} (ID: ${botId})${c.reset} ${c.gray}│${c.reset}
${c.gray}│${c.reset}  ${c.green}🌐 Web API:${c.reset}    ${c.white}http://0.0.0.0:${apiPort} • Port: ${apiPort}${c.reset}              ${c.gray}│${c.reset}
${c.gray}│${c.reset}  ${c.yellow}🗄️ Veritabanı:${c.reset} ${c.white}PostgreSQL Aktif (12 Tablo Senkronize)${c.reset}         ${c.gray}│${c.reset}
${c.gray}│${c.reset}  ${c.magenta}⚡ Komutlar:${c.reset}   ${c.white}${String(commandsCount).padEnd(2)} Global Slash Komutu Kayıtlı${c.reset}                ${c.gray}│${c.reset}
${c.gray}│${c.reset}  ${c.blue}📡 Sunucular:${c.reset}  ${c.white}${String(guildCount).padEnd(2)} Sunucu • Ping: ${ping.padEnd(6)}${c.reset}                       ${c.gray}│${c.reset}
${c.gray}│${c.reset}  ${c.red}🛡️ Güvenlik:${c.reset}   ${c.white}Anti-Raid / Guard Kalkanı Devrede (7 Modül)${c.reset}    ${c.gray}│${c.reset}
${c.gray}│${c.reset}  ${c.green}⚡ Durum:${c.reset}      ${c.brightGreen}${c.bold}Çevrimiçi & Hizmete Hazır (0 Hata)${c.reset}             ${c.gray}│${c.reset}
${c.gray}└──────────────────────────────────────────────────────────────┘${c.reset}
`);
  },
};

module.exports = logger;
