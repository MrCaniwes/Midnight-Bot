const cooldownStore = new Map();

function getGameConfig(settings, gameId) {
  const games = Array.isArray(settings?.games) ? settings.games : [];
  return games.find((g) => g && g.id === gameId) || null;
}

function getEffectiveMaxBet(settings, gameConfig) {
  const gameMax = Number(gameConfig?.maxBet) || 0;
  const globalMax = Number(settings?.maxGambleBet) || 100000;
  return gameMax > 0 ? gameMax : globalMax;
}

function getEffectiveMinBet(gameConfig) {
  const minBet = Number(gameConfig?.minBet);
  return Number.isFinite(minBet) && minBet >= 1 ? Math.floor(minBet) : 1;
}

function validateBet(settings, gameConfig, betAmount) {
  if (!settings?.enabled) {
    return {
      ok: false,
      error: '🔒 Bu sunucuda ekonomi sistemi şu anda devre dışı.',
    };
  }

  if (gameConfig && gameConfig.enabled === false) {
    return {
      ok: false,
      error: `🔒 **${gameConfig.isim || 'Bu oyun'}** sunucu yöneticisi tarafından geçici olarak devre dışı bırakılmış.`,
    };
  }

  const minBet = getEffectiveMinBet(gameConfig);
  const maxBet = getEffectiveMaxBet(settings, gameConfig);
  const emoji = settings?.currencyEmoji || '🪙';

  if (betAmount < minBet) {
    return {
      ok: false,
      error: `⚠️ Bu oyun için minimum bahis **${minBet.toLocaleString()} ${emoji}** olmalıdır.`,
    };
  }

  if (betAmount > maxBet) {
    return {
      ok: false,
      error: `⚠️ Bu oyun için maksimum bahis limiti **${maxBet.toLocaleString()} ${emoji}** olarak belirlenmiştir.`,
    };
  }

  return { ok: true, minBet, maxBet };
}

function checkGameCooldown(guildId, userId, gameId, cooldownSeconds) {
  const cd = Number(cooldownSeconds) || 0;
  if (cd <= 0) return { ok: true, remainingSeconds: 0 };

  const key = `${guildId}:${userId}:${gameId}`;
  const lastUsed = cooldownStore.get(key) || 0;
  const elapsedMs = Date.now() - lastUsed;
  const cooldownMs = cd * 1000;

  if (elapsedMs < cooldownMs) {
    const remainingSeconds = Math.ceil((cooldownMs - elapsedMs) / 1000);
    return { ok: false, remainingSeconds };
  }

  return { ok: true, remainingSeconds: 0 };
}

function markGameCooldown(guildId, userId, gameId) {
  const key = `${guildId}:${userId}:${gameId}`;
  cooldownStore.set(key, Date.now());
}

function formatCustomMessage(template, vars = {}) {
  if (!template || typeof template !== 'string') return '';
  return template
    .replace(/<oyuncu>/gi, vars.player || '')
    .replace(/<kazanc>/gi, vars.winText || '')
    .replace(/<bahis>/gi, vars.betText || '')
    .replace(/<carpan>/gi, vars.multiplierText || '')
    .replace(/<para>/gi, vars.currencyEmoji || '🪙');
}

module.exports = {
  getGameConfig,
  getEffectiveMaxBet,
  getEffectiveMinBet,
  validateBet,
  checkGameCooldown,
  markGameCooldown,
  formatCustomMessage,
};
