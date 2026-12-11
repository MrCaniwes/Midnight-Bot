const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const {
  getAllActiveScheduledMessages,
  updateScheduledMessageRun,
  getScheduledMessage,
} = require('./db');
const logger = require('./logger');

let schedulerInterval = null;

function replaceVariables(text, guild) {
  if (!text) return '';
  const now = new Date();
  const dateStr = now.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });
  const timeStr = now.toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });

  return text
    .replace(/\{sunucu\}/gi, guild?.name || 'Sunucu')
    .replace(/\{uye_sayisi\}/gi, guild?.memberCount?.toLocaleString() || '0')
    .replace(/\{tarih\}/gi, dateStr)
    .replace(/\{saat\}/gi, timeStr);
}

async function triggerScheduledMessage(client, sched, isTest = false) {
  if (!sched || !sched.channelId) {
    throw new Error('Geçersiz zamanlanmış mesaj konfigürasyonu.');
  }

  const guild = client.guilds.cache.get(sched.guildId) || await client.guilds.fetch(sched.guildId).catch(() => null);
  if (!guild) {
    throw new Error('Sunucu bulunamadı veya bot sunucudan çıkarılmış.');
  }

  const channel = guild.channels.cache.get(sched.channelId) || await guild.channels.fetch(sched.channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    throw new Error('Hedef metin kanalı bulunamadı veya silinmiş.');
  }

  // Yetki kontrolü
  const botMember = guild.members.me || await guild.members.fetch(client.user.id).catch(() => null);
  if (botMember && !channel.permissionsFor(botMember)?.has(PermissionFlagsBits.SendMessages)) {
    throw new Error(`Botun #${channel.name} kanalına mesaj gönderme yetkisi yok.`);
  }

  let textToSend = '';
  let nextPoolIndex = sched.lastPoolIndex;

  // 1. Mod Ayrımı & Mesaj Belirleme
  if (sched.mode === 'POOL') {
    const pool = Array.isArray(sched.pool)
      ? sched.pool.filter((p) => typeof p === 'string' && p.trim().length > 0)
      : [];

    if (pool.length === 0) {
      throw new Error('Mesaj havuzunda gönderilecek hiçbir mesaj bulunamadı.');
    }

    if (pool.length === 1) {
      nextPoolIndex = 0;
      textToSend = pool[0];
    } else {
      // AYNI MESAJ ÜST ÜSTE GİTMEYECEK KURALI
      const candidates = pool.map((_, idx) => idx).filter((idx) => idx !== sched.lastPoolIndex);
      const chosenIdx = candidates[Math.floor(Math.random() * candidates.length)];
      nextPoolIndex = chosenIdx;
      textToSend = pool[chosenIdx];
    }
  } else {
    // INTERVAL veya DAILY
    textToSend = sched.content || '';
    if (!textToSend.trim()) {
      throw new Error('Gönderilecek mesaj içeriği boş.');
    }
  }

  // Değişkenleri doldur
  textToSend = replaceVariables(textToSend, guild);

  // 2. Mesajı Gönder (Embed veya Düz Metin)
  if (sched.isEmbed) {
    const rawColor = sched.embedColor || '#5865F2';
    const colorInt = parseInt(rawColor.replace('#', ''), 16) || 0x5865f2;

    const embed = new EmbedBuilder()
      .setColor(colorInt)
      .setDescription(textToSend)
      .setFooter({
        text: isTest
          ? '🧪 Test Mesajı • Midnight Otomasyon'
          : 'Midnight Zamanlanmış Duyuru Sistemi',
      })
      .setTimestamp();

    if (sched.embedTitle && sched.embedTitle.trim()) {
      embed.setTitle(replaceVariables(sched.embedTitle, guild));
    }

    await channel.send({ embeds: [embed] });
  } else {
    const prefix = isTest ? '🧪 **[TEST MESAJI]**\n' : '';
    await channel.send({ content: `${prefix}${textToSend}` });
  }

  // 3. Veritabanını Güncelle (Test değilse)
  if (!isTest) {
    await updateScheduledMessageRun(sched.id, {
      lastSentAt: new Date(),
      lastPoolIndex: nextPoolIndex,
    });
  }

  return { success: true, channelName: channel.name, textSent: textToSend };
}

async function checkSchedules(client) {
  try {
    const activeSchedules = await getAllActiveScheduledMessages();
    if (activeSchedules.length === 0) return;

    const now = new Date();
    const nowMs = now.getTime();
    const nowTimeStr = now.toLocaleTimeString('tr-TR', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const todayStr = now.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });

    for (const sched of activeSchedules) {
      if (!sched.enabled) continue;

      let shouldTrigger = false;

      // MOD 1: INTERVAL (Klasik zamanlı X dakikada bir)
      if (sched.mode === 'INTERVAL') {
        const intervalMs = (sched.intervalMinutes || 120) * 60 * 1000;
        const lastSent = sched.lastSentAt ? new Date(sched.lastSentAt).getTime() : 0;
        if (nowMs - lastSent >= intervalMs) {
          shouldTrigger = true;
        }
      }

      // MOD 2: DAILY (Her gün belirli bir saatte, örn: "20:00")
      else if (sched.mode === 'DAILY') {
        const targetDailyTime = sched.dailyTime || '20:00';
        const lastSentStr = sched.lastSentAt
          ? new Date(sched.lastSentAt).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })
          : '';

        if (nowTimeStr === targetDailyTime && todayStr !== lastSentStr) {
          shouldTrigger = true;
        }
      }

      // MOD 3: POOL (Mesaj Havuzu Rotasyonu)
      else if (sched.mode === 'POOL') {
        // Pool modu intervalMinutes aralığıyla çalışır (örn: her 1 saatte bir havuzdan yeni mesaj)
        const intervalMs = (sched.intervalMinutes || 60) * 60 * 1000;
        const lastSent = sched.lastSentAt ? new Date(sched.lastSentAt).getTime() : 0;
        if (nowMs - lastSent >= intervalMs) {
          shouldTrigger = true;
        }
      }

      if (shouldTrigger) {
        try {
          const res = await triggerScheduledMessage(client, sched, false);
          logger.success(
            'SCHEDULER',
            `"${sched.name}" (${sched.mode}) duyurusu #${res.channelName} kanalına gönderildi.`
          );
        } catch (err) {
          console.warn(`[Scheduler] "${sched.name}" gönderilemedi:`, err.message);
        }
      }
    }
  } catch (err) {
    console.error('[Scheduler] Kontrol döngüsünde hata:', err.message);
  }
}

function startScheduler(client) {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
  }

  // İlk kontrolü 5 saniye sonra başlat, ardından her 30 saniyede bir tara
  setTimeout(() => checkSchedules(client), 5000);
  schedulerInterval = setInterval(() => checkSchedules(client), 30000);
  logger.success('SCHEDULER', 'Zamanlanmış Mesajlar & Otomasyon arka plan servisi (30s) başlatıldı.');
}

module.exports = {
  startScheduler,
  triggerScheduledMessage,
};
