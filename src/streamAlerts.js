const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');
const {
  getAllEnabledStreamNotifications,
  saveStreamNotification,
} = require('./db');
const logger = require('./logger');

let streamTicker = null;
const youtubeChannelIdCache = new Map();

const PLATFORM_META = {
  KICK: { name: 'Kick', emoji: '🟢', color: 0x53fc18 },
  TWITCH: { name: 'Twitch', emoji: '🟣', color: 0x9146ff },
  YOUTUBE: { name: 'YouTube', emoji: '🔴', color: 0xff0000 },
  TIKTOK: { name: 'TikTok', emoji: '🎵', color: 0x00f2ea },
};

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function getDefaultChannelUrl(platform, username) {
  const clean = String(username || '').trim();
  if (platform === 'KICK') return `https://kick.com/${clean}`;
  if (platform === 'TWITCH') return `https://twitch.tv/${clean}`;
  if (platform === 'TIKTOK') return `https://www.tiktok.com/@${clean.replace(/^@/, '')}/live`;
  if (clean.startsWith('UC') && clean.length >= 20) {
    return `https://www.youtube.com/channel/${clean}`;
  }
  return `https://www.youtube.com/${clean.startsWith('@') ? clean : `@${clean}`}`;
}

async function checkKick(username) {
  const clean = String(username || '').trim().replace(/^@/, '');
  if (!clean) return { isLive: false };

  const res = await fetch(
    `https://kick.com/api/v2/channels/${encodeURIComponent(clean)}`,
    {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!res.ok) return { isLive: false };

  const data = await res.json().catch(() => null);
  const live = data?.livestream;
  if (!live || !live.is_live) return { isLive: false };

  return {
    isLive: true,
    contentId: String(live.id || live.slug || Date.now()),
    title: live.session_title || `${clean} canlı yayında!`,
    category: live.categories?.[0]?.name || 'Canlı Yayın',
    url: `https://kick.com/${clean}`,
    displayName: data?.user?.username || clean,
    thumbnail:
      live.thumbnail?.url ||
      data?.banner_image?.url ||
      data?.user?.profile_pic ||
      '',
  };
}

async function checkTwitch(username) {
  const clean = String(username || '').trim().replace(/^@/, '');
  if (!clean) return { isLive: false };

  const uptimeRes = await fetch(
    `https://decapi.me/twitch/uptime/${encodeURIComponent(clean)}`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!uptimeRes.ok) return { isLive: false };

  const uptimeText = (await uptimeRes.text()).trim();
  const lower = uptimeText.toLowerCase();
  if (
    !uptimeText ||
    lower.includes('offline') ||
    lower.includes('error') ||
    lower.includes('not found') ||
    lower.includes('unavailable')
  ) {
    return { isLive: false };
  }

  let title = `${clean} canlı yayında!`;
  let category = 'Canlı Yayın';

  try {
    const [tRes, gRes] = await Promise.all([
      fetch(`https://decapi.me/twitch/title/${encodeURIComponent(clean)}`, {
        signal: AbortSignal.timeout(5000),
      }),
      fetch(`https://decapi.me/twitch/game/${encodeURIComponent(clean)}`, {
        signal: AbortSignal.timeout(5000),
      }),
    ]);
    if (tRes.ok) {
      const t = (await tRes.text()).trim();
      if (t && !t.toLowerCase().includes('error')) title = t;
    }
    if (gRes.ok) {
      const g = (await gRes.text()).trim();
      if (g && !g.toLowerCase().includes('error')) category = g;
    }
  } catch (e) {}

  return {
    isLive: true,
    contentId: `twitch_${clean}_${new Date().toISOString().slice(0, 13)}`,
    title,
    category,
    url: `https://twitch.tv/${clean}`,
    displayName: clean,
    thumbnail: `https://static-cdn.jtvnw.net/previews-ttv/live_user_${encodeURIComponent(
      clean.toLowerCase()
    )}-1280x720.jpg?t=${Math.floor(Date.now() / 60000)}`,
  };
}

async function resolveYouTubeChannelId(username) {
  const clean = String(username || '').trim();
  if (!clean) return null;
  if (clean.startsWith('UC') && clean.length >= 20) return clean;
  if (youtubeChannelIdCache.has(clean)) return youtubeChannelIdCache.get(clean);

  const pathPart = clean.startsWith('@') ? clean : `@${clean}`;
  const res = await fetch(`https://www.youtube.com/${pathPart}`, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;

  const html = await res.text();
  const match =
    html.match(/"channelId":"(UC[a-zA-Z0-9_-]{20,})"/) ||
    html.match(/<meta itemprop="identifier" content="(UC[a-zA-Z0-9_-]{20,})"/);

  if (match?.[1]) {
    youtubeChannelIdCache.set(clean, match[1]);
    return match[1];
  }
  return null;
}

async function checkYouTube(username) {
  const channelId = await resolveYouTubeChannelId(username);
  if (!channelId) return { isLive: false };

  const feedRes = await fetch(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!feedRes.ok) return { isLive: false };

  const xml = await feedRes.text();
  const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/);
  if (!entryMatch) return { isLive: false };

  const entry = entryMatch[1];
  const vidMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
  const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
  const authorMatch = xml.match(/<author>[\s\S]*?<name>([^<]+)<\/name>/);

  if (!vidMatch?.[1]) return { isLive: false };

  return {
    isLive: true,
    isVideoFeed: true,
    contentId: vidMatch[1],
    title: decodeXmlEntities(titleMatch?.[1] || 'Yeni YouTube Videosu'),
    category: 'YouTube Video',
    url: `https://www.youtube.com/watch?v=${vidMatch[1]}`,
    displayName: decodeXmlEntities(authorMatch?.[1] || username),
    thumbnail: `https://i.ytimg.com/vi/${vidMatch[1]}/hqdefault.jpg`,
  };
}

async function checkTikTok(username) {
  const clean = String(username || '').trim().replace(/^@/, '');
  if (!clean) return { isLive: false };

  const liveUrl = `https://www.tiktok.com/@${encodeURIComponent(clean)}/live`;
  const res = await fetch(liveUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return { isLive: false };

  const html = await res.text();
  let roomId = '';
  let status = 0;
  let title = '';
  let displayName = clean;
  let thumbnail = '';

  const sigiMatch =
    html.match(/<script id="SIGI_STATE"[^>]*>([\s\S]*?)<\/script>/) ||
    html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);

  if (sigiMatch?.[1]) {
    try {
      const parsed = JSON.parse(sigiMatch[1]);
      const liveRoom =
        parsed?.LiveRoom?.liveRoomUserInfo?.liveRoom ||
        parsed?.__DEFAULT_SCOPE__?.['webapp.live-detail']?.liveRoomUserInfo?.liveRoom ||
        null;
      const userObj =
        parsed?.LiveRoom?.liveRoomUserInfo?.user ||
        parsed?.__DEFAULT_SCOPE__?.['webapp.live-detail']?.liveRoomUserInfo?.user ||
        null;

      if (liveRoom) {
        status = Number(liveRoom.status || 0);
        roomId = String(liveRoom.roomId || userObj?.roomId || '');
        title = String(liveRoom.title || '');
        thumbnail =
          liveRoom.coverUrl ||
          liveRoom.cover?.url_list?.[0] ||
          userObj?.avatarLarger ||
          '';
      }
      if (userObj?.nickname) {
        displayName = String(userObj.nickname);
      }
    } catch {}
  }

  if (status !== 2) {
    const statusMatch = html.match(/"liveRoom":\{[\s\S]*?"status":(\d+)/);
    if (statusMatch?.[1]) status = Number(statusMatch[1]);
  }
  if (!roomId) {
    const ridMatch = html.match(/"roomId":"(\d{10,})"/);
    if (ridMatch?.[1]) roomId = ridMatch[1];
  }

  if (status !== 2 || !roomId) {
    return { isLive: false };
  }

  if (!thumbnail) {
    const ogImg = html.match(/<meta property="og:image" content="([^"]+)"/i);
    if (ogImg?.[1]) thumbnail = decodeXmlEntities(ogImg[1]);
  }

  return {
    isLive: true,
    contentId: roomId,
    title: title || `${displayName} TikTok'ta canlı yayında!`,
    category: 'TikTok Canlı Yayın',
    url: liveUrl,
    displayName,
    thumbnail,
  };
}

async function checkPlatformStatus(alert) {
  const platform = String(alert.platform || 'KICK').toUpperCase();
  if (platform === 'KICK') return checkKick(alert.username);
  if (platform === 'TWITCH') return checkTwitch(alert.username);
  if (platform === 'YOUTUBE') return checkYouTube(alert.username);
  if (platform === 'TIKTOK') return checkTikTok(alert.username);
  return { isLive: false };
}

async function sendStreamNotification(client, alert, info = {}, isTest = false) {
  if (!alert?.guildId || !alert?.channelId) {
    throw new Error('Geçersiz bildirim yapılandırması.');
  }

  const guild =
    client.guilds.cache.get(alert.guildId) ||
    (await client.guilds.fetch(alert.guildId).catch(() => null));
  if (!guild) throw new Error('Sunucu bulunamadı.');

  const channel =
    guild.channels.cache.get(alert.channelId) ||
    (await guild.channels.fetch(alert.channelId).catch(() => null));
  if (!channel || !channel.isTextBased()) {
    throw new Error('Bildirim kanalı bulunamadı.');
  }

  const botMember =
    guild.members.me ||
    (await guild.members.fetch(client.user.id).catch(() => null));
  if (
    botMember &&
    !channel.permissionsFor(botMember)?.has(PermissionFlagsBits.SendMessages)
  ) {
    throw new Error(`Botun #${channel.name} kanalına mesaj gönderme yetkisi yok.`);
  }

  const platformKey = String(alert.platform || 'KICK').toUpperCase();
  const meta = PLATFORM_META[platformKey] || PLATFORM_META.KICK;
  const streamerName =
    alert.displayName?.trim() || info.displayName || alert.username;
  const targetUrl =
    info.url || getDefaultChannelUrl(platformKey, alert.username);
  const streamTitle =
    info.title ||
    (platformKey === 'YOUTUBE'
      ? `${streamerName} yeni bir video paylaştı!`
      : `${streamerName} şu an yayında!`);

  const template =
    alert.customMessage ||
    '🔴 **{yayinci}** şu an **{platform}** üzerinde yayında! Kaçırma!';

  const formattedMsg = template
    .replace(/\{yayinci\}/gi, streamerName)
    .replace(/\{platform\}/gi, meta.name)
    .replace(/\{baslik\}/gi, streamTitle)
    .replace(/\{link\}/gi, targetUrl);

  let mentionPrefix = '';
  if (!isTest && alert.mentionRoleId) {
    if (alert.mentionRoleId === 'everyone') mentionPrefix = '@everyone';
    else if (alert.mentionRoleId === 'here') mentionPrefix = '@here';
    else mentionPrefix = `<@&${alert.mentionRoleId}>`;
  }

  const container = new ContainerBuilder().setAccentColor(meta.color);
  const headerPrefix = isTest ? '🧪 **[TEST BİLDİRİMİ]** ' : '';
  const bodyLines = [];
  if (mentionPrefix) bodyLines.push(mentionPrefix);
  bodyLines.push(`${headerPrefix}${meta.emoji} **${meta.name} Bildirimi**`);
  bodyLines.push(formattedMsg);

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(bodyLines.join('\n'))
  );
  container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `📺 **Yayın / İçerik Başlığı:** ${streamTitle}` +
        (info.category ? `\n🎮 **Kategori:** \`${info.category}\`` : '')
    )
  );

  if (
    info.thumbnail &&
    typeof info.thumbnail === 'string' &&
    /^https?:\/\//i.test(info.thumbnail) &&
    typeof MediaGalleryBuilder !== 'undefined' &&
    typeof MediaGalleryItemBuilder !== 'undefined'
  ) {
    try {
      container.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(info.thumbnail)
        )
      );
    } catch {}
  }

  const btnRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel(platformKey === 'YOUTUBE' ? 'Videoyu İzle' : 'Yayını İzle')
      .setStyle(ButtonStyle.Link)
      .setURL(targetUrl)
      .setEmoji('🔗')
  );
  container.addActionRowComponents(btnRow);

  await channel.send({
    components: [container],
    flags: MessageFlags?.IsComponentsV2 || 1 << 15,
    allowedMentions: isTest ? { parse: [] } : { parse: ['everyone', 'roles'] },
  });

  return true;
}

function startStreamAlertTicker(client) {
  if (streamTicker) clearInterval(streamTicker);

  const tick = async () => {
    try {
      const alerts = await getAllEnabledStreamNotifications();
      for (const alert of alerts) {
        try {
          const info = await checkPlatformStatus(alert);
          const now = new Date();

          if (info.isVideoFeed) {
            // YouTube RSS: ilk kontrolde eski videoyu spamlememek için sessizce kaydet
            if (!alert.lastNotifiedId) {
              await saveStreamNotification({
                ...alert,
                lastNotifiedId: info.contentId,
                lastCheckedAt: now,
              });
            } else if (info.contentId && info.contentId !== alert.lastNotifiedId) {
              await sendStreamNotification(client, alert, info, false);
              await saveStreamNotification({
                ...alert,
                lastNotifiedId: info.contentId,
                lastCheckedAt: now,
              });
            } else {
              await saveStreamNotification({
                ...alert,
                lastCheckedAt: now,
              });
            }
          } else {
            // Kick / Twitch canlı yayın mantığı
            if (info.isLive) {
              const shouldNotify =
                !alert.isLive ||
                (info.contentId &&
                  alert.platform === 'KICK' &&
                  info.contentId !== alert.lastNotifiedId);

              if (shouldNotify) {
                await sendStreamNotification(client, alert, info, false);
              }

              await saveStreamNotification({
                ...alert,
                isLive: true,
                lastNotifiedId: info.contentId || alert.lastNotifiedId,
                lastCheckedAt: now,
              });
            } else if (alert.isLive || !alert.lastCheckedAt) {
              await saveStreamNotification({
                ...alert,
                isLive: false,
                lastCheckedAt: now,
              });
            }
          }
        } catch (itemErr) {
          logger.warn(
            'STREAM-ALERT',
            `Yayın kontrol hatası (${alert.platform}/${alert.username}): ${itemErr.message}`
          );
        }
      }
    } catch (err) {
      logger.warn('STREAM-ALERT', `Ticker genel hatası: ${err.message}`);
    }
  };

  // İlk kontrolü açılıştan 20sn sonra başlat, sonra 120sn'de bir çalıştır
  setTimeout(tick, 20000);
  streamTicker = setInterval(tick, 120000);
  logger.success(
    'STREAM-ALERT',
    'Canlı yayın & video bildirim zamanlayıcısı başlatıldı (120sn döngü).'
  );
}

module.exports = {
  checkPlatformStatus,
  sendStreamNotification,
  startStreamAlertTicker,
};
