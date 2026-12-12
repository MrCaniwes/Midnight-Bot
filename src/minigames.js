const Discord = require('discord.js');
const {
  EmbedBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
} = Discord;
const {
  getMiniGameSettings,
  saveMiniGameSettings,
  resetWordGame,
  resetBomGame,
  addWallet,
} = require('./db');

const TURKISH_START_LETTERS = [
  'a', 'b', 'c', 'ç', 'd', 'e', 'f', 'g', 'h',
  'ı', 'i', 'k', 'l', 'm', 'n', 'o', 'ö', 'p',
  'r', 's', 'ş', 't', 'u', 'ü', 'v', 'y', 'z',
];

function pickRandomTurkishLetter() {
  const idx = Math.floor(Math.random() * TURKISH_START_LETTERS.length);
  return TURKISH_START_LETTERS[idx] || 'a';
}

const channelQueues = new Map();
const tdkCache = new Map(); // word -> boolean

function trLower(str) {
  return String(str || '').toLocaleLowerCase('tr-TR');
}

function trUpper(str) {
  return String(str || '').toLocaleUpperCase('tr-TR');
}

function isValidTurkishWordFormat(word) {
  if (!word) return false;
  return word.length >= 2 && word.length <= 32 && /^[a-zçğıöşü]+$/.test(word);
}

function isBomTarget(num, bomNumber = 5, includeDigit = false) {
  const n = Number(num);
  const k = Math.max(2, Math.min(20, Math.floor(Number(bomNumber) || 5)));
  if (!Number.isInteger(n) || n <= 0) return false;
  if (n % k === 0) return true;
  if (includeDigit && String(n).includes(String(k))) return true;
  return false;
}

async function checkTdkWord(word) {
  const normalized = trLower(word);
  if (tdkCache.has(normalized)) {
    return tdkCache.get(normalized);
  }

  let result = true; // TDK erişim sorunlarında oyunu kilitlememek için varsayılan true
  try {
    const res = await fetch(`https://sozluk.gov.tr/gts?ara=${encodeURIComponent(normalized)}`, {
      headers: {
        'User-Agent': 'MidnightBot/2.4 (Discord Turkish Word Game)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(2500),
    });

    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (Array.isArray(data) && data.length > 0) {
        result = true;
      } else if (data && typeof data === 'object' && data.error) {
        result = false;
      }
    }
  } catch {
    return true;
  }

  if (tdkCache.size >= 5000) {
    const firstKey = tdkCache.keys().next().value;
    if (firstKey !== undefined) tdkCache.delete(firstKey);
  }
  tdkCache.set(normalized, result);
  return result;
}

function enqueueChannelTask(channelId, taskFn) {
  const prev = channelQueues.get(channelId) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(taskFn)
    .finally(() => {
      if (channelQueues.get(channelId) === next) {
        channelQueues.delete(channelId);
      }
    });
  channelQueues.set(channelId, next);
  return next;
}

async function handleInvalidGameMove(message, warningText) {
  await message.react('❌').catch(() => {});
  const warnMsg = await message.reply({ content: `⚠️ ${warningText}` }).catch(() => null);
  setTimeout(() => {
    message.delete().catch(() => {});
    if (warnMsg) warnMsg.delete().catch(() => {});
  }, 4000);
}

async function handleWordGameMessage(message, settings) {
  const guildId = message.guild.id;
  const raw = message.content.trim();
  const word = trLower(raw);
  const usedWords = Array.isArray(settings.wordUsedWords) ? settings.wordUsedWords : [];

  let errorReason = '';

  if (!isValidTurkishWordFormat(word)) {
    errorReason = 'Sadece Türkçe harflerden oluşan tek bir kelime (en az 2 harf) yazmalısın.';
  } else if (!settings.wordAllowSelfPlay && settings.wordLastUserId === message.author.id) {
    errorReason = 'Üst üste iki kez kelime yazamazsın! Sıranı bekle.';
  } else if (settings.wordCurrentLetter && word[0] !== settings.wordCurrentLetter) {
    errorReason = `Kelime **${trUpper(settings.wordCurrentLetter)}** harfiyle başlamalı!`;
  } else if (word.endsWith('ğ')) {
    errorReason = 'Son harfi **Ğ** ile biten kelimelerle oyun devam edemez, başka bir kelime yaz!';
  } else if (usedWords.includes(word)) {
    errorReason = `**${word}** kelimesi bu turda zaten kullanıldı!`;
  } else if (settings.wordTdkCheck) {
    const isValidTdk = await checkTdkWord(word);
    if (!isValidTdk) {
      errorReason = `**${word}** TDK sözlüğünde bulunamadı!`;
    }
  }

  if (errorReason) {
    if (settings.wordResetOnMistake) {
      const prevStreak = settings.wordStreak || 0;
      const highScore = Math.max(settings.wordHighScore || 0, prevStreak);
      const nextLetter = pickRandomTurkishLetter();
      await resetWordGame(guildId, '', nextLetter);
      await message.react('💥').catch(() => {});

      const resetEmbed = new EmbedBuilder()
        .setColor('#EF4444')
        .setTitle('💥 Kelime Zinciri Bozuldu!')
        .setDescription(
          `<@${message.author.id}> hatalı hamle yaptığı için tur sıfırlandı.\n\n` +
            `**Sebep:** ${errorReason}\n` +
            `**Bozulan Seri:** ${prevStreak} kelime\n` +
            `**Sunucu Rekoru:** ${highScore} kelime\n\n` +
            `🎯 **Yeni harfimiz:** ${trUpper(nextLetter)}`
        )
        .setTimestamp();

      await message.channel.send({ embeds: [resetEmbed] }).catch(() => {});
    } else {
      await handleInvalidGameMove(message, errorReason);
    }
    return;
  }

  const nextStreak = (settings.wordStreak || 0) + 1;
  const nextHighScore = Math.max(settings.wordHighScore || 0, nextStreak);
  const nextLetter = word[word.length - 1];
  const nextUsedWords = [...usedWords, word].slice(-2000);

  await saveMiniGameSettings(guildId, {
    ...settings,
    wordCurrentWord: word,
    wordCurrentLetter: nextLetter,
    wordLastUserId: message.author.id,
    wordStreak: nextStreak,
    wordHighScore: nextHighScore,
    wordUsedWords: nextUsedWords,
  });

  await message.react('✅').catch(() => {});
  if (nextStreak % 10 === 0) {
    await message.react('🔥').catch(() => {});
  }

  if (settings.wordRewardCoins > 0) {
    addWallet(guildId, message.author.id, settings.wordRewardCoins).catch(() => {});
  }
}

async function handleBomGameMessage(message, settings) {
  const guildId = message.guild.id;
  const raw = message.content.trim();
  const nextNum = (settings.bomCurrentNumber || 0) + 1;
  const bomNumber = settings.bomNumber || 5;
  const expectBom = isBomTarget(nextNum, bomNumber, Boolean(settings.bomIncludeDigit));

  let errorReason = '';

  if (!settings.bomAllowSelfPlay && settings.bomLastUserId === message.author.id) {
    errorReason = 'Üst üste iki kez sayamazsın! Sıranı bekle.';
  } else if (expectBom) {
    if (!/^bom!*$/i.test(raw)) {
      errorReason = `Sıradaki sayı **${nextNum}** olduğu için **BOM** yazman gerekiyordu!`;
    }
  } else {
    if (!/^\d+$/.test(raw) || Number(raw) !== nextNum) {
      errorReason = `Sıradaki doğru sayı **${nextNum}** olmalıydı!`;
    }
  }

  if (errorReason) {
    if (settings.bomResetOnMistake) {
      const highScore = Math.max(settings.bomHighScore || 0, settings.bomCurrentNumber || 0);
      await resetBomGame(guildId);
      await message.react('💥').catch(() => {});

      const resetEmbed = new EmbedBuilder()
        .setColor('#EF4444')
        .setTitle('💥 BOM Patladı!')
        .setDescription(
          `<@${message.author.id}> yanlış hamle yaptı ve sayaç sıfırlandı!\n\n` +
            `**Beklenen:** ${expectBom ? '**BOM**' : `**${nextNum}**`}\n` +
            `**Sebep:** ${errorReason}\n` +
            `**Sunucu Rekoru:** ${highScore}\n\n` +
            `Yeniden başlamak için **1** yazın!`
        )
        .setTimestamp();

      await message.channel.send({ embeds: [resetEmbed] }).catch(() => {});
    } else {
      await handleInvalidGameMove(message, errorReason);
    }
    return;
  }

  const nextHighScore = Math.max(settings.bomHighScore || 0, nextNum);

  await saveMiniGameSettings(guildId, {
    ...settings,
    bomCurrentNumber: nextNum,
    bomLastUserId: message.author.id,
    bomHighScore: nextHighScore,
  });

  await message.react(expectBom ? '💣' : '✅').catch(() => {});

  if (expectBom && settings.bomRewardCoins > 0) {
    addWallet(guildId, message.author.id, settings.bomRewardCoins).catch(() => {});
  }
}

async function handleMiniGameMessage(message) {
  if (!message || !message.guild || message.author?.bot || !message.content) {
    return false;
  }

  const initialSettings = await getMiniGameSettings(message.guild.id);
  const isWordChannel =
    initialSettings.wordEnabled &&
    initialSettings.wordChannelId &&
    message.channel.id === initialSettings.wordChannelId;
  const isBomChannel =
    initialSettings.bomEnabled &&
    initialSettings.bomChannelId &&
    message.channel.id === initialSettings.bomChannelId;

  if (!isWordChannel && !isBomChannel) {
    return false;
  }

  await enqueueChannelTask(message.channel.id, async () => {
    const fresh = await getMiniGameSettings(message.guild.id);
    if (fresh.wordEnabled && fresh.wordChannelId === message.channel.id) {
      await handleWordGameMessage(message, fresh);
    } else if (fresh.bomEnabled && fresh.bomChannelId === message.channel.id) {
      await handleBomGameMessage(message, fresh);
    }
  });

  return true;
}

function buildStartContainerPayload(titleText, rulesLines, targetLine, footerText, accentHex = 0xF59E0B) {
  const rulesBlock = `**Kurallar:**\n${rulesLines.join('\n')}`;
  const bottomBlock = `${targetLine}\n\n-# ${footerText}`;

  if (
    typeof ContainerBuilder !== 'undefined' &&
    typeof TextDisplayBuilder !== 'undefined' &&
    typeof SeparatorBuilder !== 'undefined'
  ) {
    try {
      const container = new ContainerBuilder()
        .setAccentColor(accentHex)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(titleText))
        .addSeparatorComponents(
          new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
        )
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(rulesBlock))
        .addSeparatorComponents(
          new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
        )
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(bottomBlock));

      return {
        components: [container],
        flags: MessageFlags?.IsComponentsV2 ?? 32768,
      };
    } catch {}
  }

  const embed = new EmbedBuilder()
    .setColor(accentHex)
    .setTitle(titleText.replace(/^#+\s*/, ''))
    .setDescription(`${rulesBlock}\n\n${targetLine}`)
    .setFooter({ text: footerText })
    .setTimestamp();

  return { embeds: [embed] };
}

function buildWordGameStartPayload(settings = {}) {
  const rules = [
    `1️⃣ Her kelime, bir önceki kelimenin son harfi ile başlamalıdır. ${
      settings.wordAllowSelfPlay
        ? 'Aynı kişi üst üste kelime yazabilir.'
        : 'Aynı kişi üst üste kelime yazamaz.'
    }`,
    settings.wordTdkCheck !== false
      ? '2️⃣ Kelimeler **TDK** onaylı Türkçe kelimeler olmalıdır.'
      : '2️⃣ Yalnızca Türkçe harflerden oluşan tek kelimeler kabul edilir (TDK doğrulaması kapalı).',
    '3️⃣ Aynı kelime aynı tur içinde iki defa kullanılamaz.',
    '4️⃣ Son harfi **Ğ** ile biten kelimeler yazılamaz.',
    settings.wordResetOnMistake
      ? '5️⃣ Hatalı hamlede kelime zinciri bozulur ve tur sıfırlanır!'
      : '5️⃣ Hatalı mesajlar 4 saniye içinde otomatik silinir, oyun kaldığı yerden devam eder.',
  ];

  if (Number(settings.wordRewardCoins) > 0) {
    rules.push(`6️⃣ **Ödül:** Her doğru kelime için **+${Number(settings.wordRewardCoins)} Coin** kazanırsınız!`);
  }

  const activeLetter = trUpper(settings.wordCurrentLetter || 'A');
  const targetLine = settings.wordCurrentWord
    ? `🎯 **Başlangıç kelimesi:** ${settings.wordCurrentWord} • **Sıradaki harf: ${activeLetter}**`
    : `🎯 **İlk harfimiz: ${activeLetter}**`;

  return buildStartContainerPayload(
    '### 🎮 Kelime Oyunu Başladı!',
    rules,
    targetLine,
    'Oyunu sıfırlamak veya durumu görmek için /oyun komutlarını kullanabilirsiniz.',
    0xF59E0B
  );
}

function buildBomGameStartPayload(settings = {}) {
  const bomNum = Math.max(2, Math.min(20, Number(settings.bomNumber) || 5));
  const rules = [
    `1️⃣ Saymaya **1**'den başlayın ve sırayla +1 artırarak devam edin. ${
      settings.bomAllowSelfPlay
        ? 'Aynı kişi üst üste sayı yazabilir.'
        : 'Aynı kişi üst üste sayı yazamaz.'
    }`,
    `2️⃣ **${bomNum}** ve **${bomNum}** sayısının tam katlarında sayı yerine **BOM** yazın.`,
    settings.bomIncludeDigit
      ? `3️⃣ İçinde **${bomNum}** rakamı geçen sayılarda da **BOM** yazmalısınız (örn: ${bomNum}1, 1${bomNum}).`
      : `3️⃣ Yalnızca **${bomNum}**'in tam katlarında **BOM** yazılır.`,
    settings.bomResetOnMistake !== false
      ? '4️⃣ Hatalı hamlede **BOM patlar** ve sayaç **1**\'den yeniden başlar!'
      : '4️⃣ Hatalı mesajlar 4 saniye içinde otomatik silinir, sayaç kaldığı yerden devam eder.',
  ];

  if (Number(settings.bomRewardCoins) > 0) {
    rules.push(`5️⃣ **Ödül:** Her doğru **BOM** hamlesinde **+${Number(settings.bomRewardCoins)} Coin** kazanırsınız!`);
  }

  return buildStartContainerPayload(
    '### 💣 BOM Oyunu Başladı!',
    rules,
    '🎯 **İlk sayımız: 1**',
    'Oyunu sıfırlamak veya durumu görmek için /oyun komutlarını kullanabilirsiniz.',
    0xF59E0B
  );
}

async function sendGameChannelAnnouncement(client, guildId, channelId, payload) {
  if (!client || !guildId || !channelId || !payload) return false;
  try {
    const guild =
      client.guilds.cache.get(guildId) ||
      (await client.guilds.fetch(guildId).catch(() => null));
    if (!guild) return false;

    const channel =
      guild.channels.cache.get(channelId) ||
      (await guild.channels.fetch(channelId).catch(() => null));
    if (!channel || channel.guildId !== guild.id || !channel.isTextBased()) {
      return false;
    }

    await channel.send(payload);
    return true;
  } catch {
    return false;
  }
}

async function sendWordGameAnnouncement(client, guildId, settingsOverride = null) {
  const settings = settingsOverride || (await getMiniGameSettings(guildId));
  if (!settings?.wordEnabled || !settings?.wordChannelId) return false;
  const payload = buildWordGameStartPayload(settings);
  return sendGameChannelAnnouncement(client, guildId, settings.wordChannelId, payload);
}

async function sendBomGameAnnouncement(client, guildId, settingsOverride = null) {
  const settings = settingsOverride || (await getMiniGameSettings(guildId));
  if (!settings?.bomEnabled || !settings?.bomChannelId) return false;
  const payload = buildBomGameStartPayload(settings);
  return sendGameChannelAnnouncement(client, guildId, settings.bomChannelId, payload);
}

module.exports = {
  handleMiniGameMessage,
  trLower,
  trUpper,
  isValidTurkishWordFormat,
  isBomTarget,
  pickRandomTurkishLetter,
  buildWordGameStartPayload,
  buildBomGameStartPayload,
  sendWordGameAnnouncement,
  sendBomGameAnnouncement,
};
