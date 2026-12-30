const {
  AudioPlayerStatus,
  NoSubscriberBehavior,
  StreamType,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
  VoiceConnectionStatus,
} = require('@discordjs/voice');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  Routes,
} = require('discord.js');
const { spawn, execFile, execSync } = require('child_process');

let emojis = {};
try {
  emojis = require('./emojiler.json');
} catch (e) {
  console.warn('music.js emojiler.json okunamadı:', e.message);
}

try {
  execSync('yt-dlp --version', { stdio: 'ignore' });
} catch {
  console.log('⚙️ yt-dlp ses motoru bulunamadı, otomatik yükleniyor...');
  try {
    execSync('apk add --no-cache py3-pip && pip install --break-system-packages -U "yt-dlp[default]"', { stdio: 'inherit' });
    console.log('✅ yt-dlp ses motoru kuruldu.');
  } catch (err) {
    console.error('❌ yt-dlp kurulum hatası:', err);
  }
}

const queues = new Map();

function cleanProcesses(queue) {
  if (queue.currentYtdl) {
    try {
      if (queue.currentYtdl.stdout) {
        queue.currentYtdl.stdout.unpipe();
        queue.currentYtdl.stdout.destroy();
      }
      queue.currentYtdl.kill('SIGKILL');
    } catch {}
    queue.currentYtdl = null;
  }
  if (queue.currentFfmpeg) {
    try {
      if (queue.currentFfmpeg.stdin) {
        queue.currentFfmpeg.stdin.destroy();
      }
      if (queue.currentFfmpeg.stdout) {
        queue.currentFfmpeg.stdout.destroy();
      }
      queue.currentFfmpeg.kill('SIGKILL');
    } catch {}
    queue.currentFfmpeg = null;
  }
}

function clearQueueTimeouts(queue) {
  if (queue.idleTimeout) {
    clearTimeout(queue.idleTimeout);
    queue.idleTimeout = null;
  }
  if (queue.emptyTimeout) {
    clearTimeout(queue.emptyTimeout);
    queue.emptyTimeout = null;
  }
}

function startIdleTimeout(queue) {
  if (queue.idleTimeout) {
    clearTimeout(queue.idleTimeout);
  }

  // 5 dakika müziksiz bekleme süresi
  const FIVE_MINUTES = 5 * 60 * 1000;
  queue.idleTimeout = setTimeout(() => {
    if (!queue.current && queue.tracks.length === 0) {
      if (queue.textChannel) {
        const clockEmoji = emojis.clockblurple || '🕒';
        const leaveEmoji = emojis.leaveblurple || '🚪';

        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({ name: 'Zaman Aşımı' })
          .setTitle(`${leaveEmoji} Ses Kanalından Ayrılındı`)
          .setDescription(`> ${clockEmoji} **Durum:** \`5 dakika boyunca müzik açılmadığı için odadan otomatik olarak ayrıldım.\``)
          .setTimestamp();

        queue.textChannel.send({ embeds: [embed] }).catch(() => {});
      }
      destroyQueue(queue.guildId);
    }
  }, FIVE_MINUTES);
}

function formatVoiceStatus(track) {
  if (!track) return null;
  const title = track.title || 'Bilinmeyen Şarkı';
  const uploader = track.uploader || 'YouTube';
  let text = `▶️ ${title} - ${uploader}`;
  if (text.length > 100) {
    text = text.slice(0, 97) + '...';
  }
  return text;
}

async function setVoiceChannelStatus(guild, channelId, statusText) {
  if (!guild || !channelId) return;
  try {
    const channel = guild.channels?.cache?.get(channelId);
    if (!channel) return;

    if (typeof channel.setStatus === 'function') {
      await channel.setStatus(statusText || null);
      return;
    }

    const client = channel.client || guild.client;
    if (client?.rest) {
      const route = typeof Routes?.channelVoiceStatus === 'function'
        ? Routes.channelVoiceStatus(channelId)
        : `/channels/${channelId}/voice-status`;

      await client.rest.put(route, {
        body: { status: statusText || null },
      });
    }
  } catch (err) {
    console.warn(`Ses kanalı durumu güncellenemedi (${channelId}):`, err.message);
  }
}

function createMusicButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('music_pause_resume')
      .setEmoji('⏯️')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('music_skip')
      .setEmoji('⏭️')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('music_loop')
      .setEmoji('🔁')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('music_queue')
      .setEmoji('📋')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('music_stop')
      .setEmoji('⏹️')
      .setStyle(ButtonStyle.Danger),
  );
}

function createQueue(voiceChannel, textChannel = null) {
  const connection = joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId: voiceChannel.guild.id,
    adapterCreator: voiceChannel.guild.voiceAdapterCreator,
    selfDeaf: true,
  });

  const player = createAudioPlayer({
    behaviors: {
      noSubscriber: NoSubscriberBehavior.Play,
    },
  });

  const queue = {
    guildId: voiceChannel.guild.id,
    guild: voiceChannel.guild,
    channelId: voiceChannel.id,
    textChannel,
    connection,
    player,
    tracks: [],
    current: null,
    resource: null,
    currentYtdl: null,
    currentFfmpeg: null,
    advancing: false,
    loopMode: 'off',
    volume: 100,
    seekOffset: 0,
    idleTimeout: null,
    emptyTimeout: null,
  };

  connection.subscribe(player);

  player.on(AudioPlayerStatus.Playing, () => {
    try { queue.connection.setSpeaking(true); } catch {}
  });

  player.on(AudioPlayerStatus.Idle, () => {
    try { queue.connection.setSpeaking(false); } catch {}
    cleanProcesses(queue);

    if (queue.current) {
      if (queue.loopMode === 'track') {
        queue.tracks.unshift(queue.current);
      } else if (queue.loopMode === 'queue') {
        queue.tracks.push(queue.current);
      }
    }

    queue.current = null;
    queue.resource = null;
    void playNext(queue, true);
  });

  player.on('error', (error) => {
    console.error(
      `Ses oynatıcı hatası (${queue.guildId}):`,
      error.resource?.metadata?.title ?? error.message,
    );
    try { queue.connection.setSpeaking(false); } catch {}
    cleanProcesses(queue);
    queue.current = null;
    queue.resource = null;
    void playNext(queue, true);
  });

  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
      ]);
    } catch {
      destroyQueue(queue.guildId);
    }
  });

  queues.set(queue.guildId, queue);
  return queue;
}

const ALLOWED_MUSIC_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);
const MAX_CONCURRENT_YTDLP_SEARCHES = 4;
const YTDLP_SEARCH_TIMEOUT_MS = 30_000;
// Arama yalnızca başlık/süre gibi bilgileri okur; ses formatlarını çözmez.
// Böylece hem hızlı kalır hem de format hatası aramayı düşürmez.
const YTDLP_SEARCH_ARGS = [
  '--print', '%(title)s\t%(id)s\t%(duration_string)s\t%(webpage_url)s\t%(uploader)s',
  '--flat-playlist',
  '--ignore-no-formats-error',
  '--no-playlist',
  '--no-warnings',
  '--socket-timeout', '10',
  '--extractor-args', 'youtube:player_skip=js',
];
let activeYtDlpSearches = 0;

function isAllowedMusicUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_MUSIC_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function searchTrack(query) {
  return new Promise((resolve) => {
    if (!query || typeof query !== 'string') return resolve(null);
    const trimmed = query.trim();
    const isUrl = /^(?:https?|file|ftp|rtmp):/i.test(trimmed) || trimmed.includes('://');
    if (isUrl && !isAllowedMusicUrl(trimmed)) {
      console.warn('Güvenlik: İzin verilmeyen müzik URL engellendi:', trimmed);
      return resolve(null);
    }
    if (activeYtDlpSearches >= MAX_CONCURRENT_YTDLP_SEARCHES) {
      return resolve(null);
    }

    const searchArg = isUrl ? trimmed : `ytsearch1:${trimmed}`;
    activeYtDlpSearches += 1;

    execFile('yt-dlp', [
      ...YTDLP_SEARCH_ARGS,
      '--',
      searchArg
    ], { timeout: YTDLP_SEARCH_TIMEOUT_MS, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      activeYtDlpSearches = Math.max(0, activeYtDlpSearches - 1);
      if (err || !stdout.trim()) {
        console.error('yt-dlp arama hatası:', err, stderr);
        return resolve(null);
      }
      const parts = stdout.trim().split('\n')[0].split('\t');
      const title = parts[0] || 'Bilinmeyen Şarkı';
      const id = parts[1] || '';
      const duration = parts[2] || 'Bilinmiyor';
      const url = parts[3] || (id ? `https://www.youtube.com/watch?v=${id}` : trimmed);
      const uploader = parts[4] || 'YouTube';
      const thumbnail = id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;

      resolve({
        title,
        id,
        duration,
        url,
        uploader,
        thumbnail,
      });
    });
  });
}

function searchMultipleTracks(query, count = 5) {
  return new Promise((resolve) => {
    if (!query || typeof query !== 'string') return resolve([]);
    const trimmed = query.trim();
    const isUrl = /^(?:https?|file|ftp|rtmp):/i.test(trimmed) || trimmed.includes('://');
    if (isUrl && !isAllowedMusicUrl(trimmed)) {
      console.warn('Güvenlik: İzin verilmeyen çoklu müzik URL engellendi:', trimmed);
      return resolve([]);
    }
    if (activeYtDlpSearches >= MAX_CONCURRENT_YTDLP_SEARCHES) {
      return resolve([]);
    }

    const searchArg = isUrl ? trimmed : `ytsearch${count}:${trimmed}`;
    activeYtDlpSearches += 1;

    execFile('yt-dlp', [
      ...YTDLP_SEARCH_ARGS,
      '--',
      searchArg
    ], { timeout: YTDLP_SEARCH_TIMEOUT_MS, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      activeYtDlpSearches = Math.max(0, activeYtDlpSearches - 1);
      if (err || !stdout.trim()) {
        console.error('yt-dlp çoklu arama hatası:', err, stderr);
        return resolve([]);
      }

      const lines = stdout.trim().split('\n').filter((l) => l.trim().length > 0);
      const results = lines.map((line) => {
        const parts = line.split('\t');
        const title = parts[0] || 'Bilinmeyen Şarkı';
        const id = parts[1] || '';
        const duration = parts[2] || 'Bilinmiyor';
        const url = parts[3] || (id ? `https://www.youtube.com/watch?v=${id}` : trimmed);
        const uploader = parts[4] || 'YouTube';
        const thumbnail = id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;

        return {
          title,
          id,
          duration,
          url,
          uploader,
          thumbnail,
        };
      });

      resolve(results.slice(0, count));
    });
  });
}

function startAudioStream(queue, track, seekSeconds = 0) {
  cleanProcesses(queue);

  if (!isAllowedMusicUrl(track?.url)) {
    throw new Error('İzin verilmeyen veya geçersiz ses akışı URL adresi.');
  }

  const ffmpegArgs = [];
  if (seekSeconds > 0) {
    ffmpegArgs.push('-ss', String(Math.floor(seekSeconds)));
  }
  ffmpegArgs.push(
    '-i', 'pipe:0',
    '-f', 's16le',
    '-ar', '48000',
    '-ac', '2',
    'pipe:1'
  );

  const ytdl = spawn('yt-dlp', [
    '-o', '-',
    '-q',
    '-f', 'ba/b',
    '--no-playlist',
    '--max-filesize', '150M',
    '--socket-timeout', '15',
    // YouTube imzalarını çözmek için gerekli (yt-dlp en az Node 22 ister)
    '--js-runtimes', 'node',
    '--',
    track.url
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  const ffmpeg = spawn('/usr/bin/ffmpeg', ffmpegArgs, { stdio: ['pipe', 'pipe', 'ignore'] });

  // stderr okunmazsa çalma hataları sessizce kaybolur
  let ytdlError = '';
  ytdl.stderr.on('data', (chunk) => {
    ytdlError = (ytdlError + chunk).slice(-2000);
  });
  ytdl.on('error', (err) => {
    console.error('yt-dlp başlatılamadı:', err.message);
  });
  ytdl.on('close', (code) => {
    // Şarkı geçilince süreç sinyalle kapatılır (code null), o hata değildir
    if (code && queue.currentYtdl === ytdl) {
      console.error(`yt-dlp çalma hatası (${track.url}):`, ytdlError.trim());
    }
  });

  ytdl.stdout.on('error', (err) => {
    if (err.code === 'EPIPE' || err.code === 'ERR_STREAM_PREMATURE_CLOSE') return;
    console.warn('yt-dlp stdout hata:', err.message);
  });

  ffmpeg.stdin.on('error', (err) => {
    if (err.code === 'EPIPE' || err.code === 'ERR_STREAM_PREMATURE_CLOSE') return;
    console.warn('ffmpeg stdin hata:', err.message);
  });

  ffmpeg.stdout.on('error', (err) => {
    if (err.code === 'EPIPE' || err.code === 'ERR_STREAM_PREMATURE_CLOSE') return;
    console.warn('ffmpeg stdout hata:', err.message);
  });

  ytdl.stdout.pipe(ffmpeg.stdin);

  queue.currentYtdl = ytdl;
  queue.currentFfmpeg = ffmpeg;
  queue.seekOffset = (seekSeconds || 0) * 1000;

  const resource = createAudioResource(ffmpeg.stdout, {
    inputType: StreamType.Raw,
    inlineVolume: true,
    metadata: track,
  });

  if (resource.volume) {
    resource.volume.setVolume((queue.volume ?? 100) / 100);
  }

  queue.resource = resource;
  queue.connection.subscribe(queue.player);
  queue.player.play(resource);
  try { queue.connection.setSpeaking(true); } catch {}
}

async function playNext(queue, isAutoAdvance = false) {
  if (queue.advancing || queue.current) {
    return;
  }

  queue.advancing = true;

  try {
    while (!queue.current && queue.tracks.length > 0) {
      const track = queue.tracks.shift();

      try {
        if (!track?.url) {
          throw new Error('Şarkı için geçerli bir kaynak URL bulunamadı.');
        }

        cleanProcesses(queue);

        if (queue.connection.state.status !== VoiceConnectionStatus.Ready) {
          try {
            await entersState(queue.connection, VoiceConnectionStatus.Ready, 15_000);
          } catch (connErr) {
            console.error('Ses bağlantısı Ready durumuna geçemedi:', connErr);
          }
        }

        if (queue.idleTimeout) {
          clearTimeout(queue.idleTimeout);
          queue.idleTimeout = null;
        }

        queue.current = track;
        queue.seekOffset = 0;
        startAudioStream(queue, track, 0);


        // Ses kanalı durumunu güncelle (▶️ müzik ismi - kanal)
        setVoiceChannelStatus(queue.guild, queue.channelId, formatVoiceStatus(track));

        // Şarkı geçildikten (/skip) veya bir önceki şarkı bittikten sonra "Şimdi Çalıyor" Embed'i gönder
        if (isAutoAdvance && queue.textChannel) {
          try {
            const playEmoji = emojis.play || '▶️';
            const userEmoji = emojis.humanblurple || '👤';
            const clockEmoji = emojis.clockblurple || '🕒';
            const ytEmoji = emojis.youtubeblurple || '▶️';
            const listEmoji = emojis.listblurple || '🎵';

            const requesterUser = track.requestedBy;

            const description = [
              `> ${userEmoji} **İsteyen:** ${requesterUser ? `<@${requesterUser.id}>` : '`Bilinmiyor`'}`,
              `> ${clockEmoji} **Süre:** \`${track.duration || 'Bilinmiyor'}\``,
              `> ${ytEmoji} **Kanal:** \`${track.uploader || 'YouTube'}\``,
              `> ${listEmoji} **Sırada:** \`${queue.tracks.length} şarkı bekliyor\``,
            ].join('\n');

            const embed = new EmbedBuilder()
              .setColor(0x5865F2)
              .setAuthor({ name: 'Şimdi Çalıyor' })
              .setTitle(`${playEmoji} ${track.title}`)
              .setURL(track.url || 'https://www.youtube.com')
              .setDescription(description)
              .setFooter({
                text: `İsteyen: ${requesterUser?.username || 'Bilinmiyor'}`,
                iconURL: requesterUser ? requesterUser.displayAvatarURL() : undefined,
              })
              .setTimestamp();

            if (track.thumbnail) {
              embed.setThumbnail(track.thumbnail);
            }

            queue.textChannel.send({
              embeds: [embed],
              components: [createMusicButtons()],
            }).catch(console.error);
          } catch (embedErr) {
            console.error('Şimdi çalıyor embed gönderim hatası:', embedErr);
          }
        }
      } catch (error) {
        console.error(`Şarkı açılamadı: ${track.title}`, error);
        cleanProcesses(queue);
        queue.current = null;
        queue.resource = null;
      }
    }
  } finally {
    queue.advancing = false;
    if (!queue.current && queue.tracks.length === 0) {
      setVoiceChannelStatus(queue.guild, queue.channelId, null);
      startIdleTimeout(queue);
    }
  }
}

function seek(guildId, seconds) {
  const queue = queues.get(guildId);
  if (!queue || !queue.current) return false;

  const targetSec = Math.max(0, Math.floor(seconds));
  startAudioStream(queue, queue.current, targetSec);
  return true;
}

async function enqueueTrack(voiceChannel, track, requestedBy = null, textChannel = null) {
  let queue = queues.get(voiceChannel.guild.id);

  if (queue && queue.channelId !== voiceChannel.id) {
    throw new Error('Bot başka bir ses kanalında kullanılıyor.');
  }

  track.requestedBy = requestedBy;

  if (!queue) {
    queue = createQueue(voiceChannel, textChannel);
  } else if (textChannel) {
    queue.textChannel = textChannel;
  }

  if (queue.idleTimeout) {
    clearTimeout(queue.idleTimeout);
    queue.idleTimeout = null;
  }

  const isCurrentlyPlaying = !!queue.current;
  queue.tracks.push(track);
  void playNext(queue, false);

  return {
    track,
    position: isCurrentlyPlaying ? queue.tracks.length : 0,
    waiting: queue.tracks.length,
  };
}

async function enqueue(voiceChannel, query, requestedBy = null, textChannel = null) {
  const track = await searchTrack(query);
  if (!track) {
    return null;
  }
  return enqueueTrack(voiceChannel, track, requestedBy, textChannel);
}

function skip(guildId) {
  const queue = queues.get(guildId);

  if (!queue?.current) {
    return false;
  }

  if (queue.loopMode === 'queue') {
    queue.tracks.push(queue.current);
  }

  queue.current = null;
  cleanProcesses(queue);
  queue.resource = null;
  queue.player.stop(true);
  return true;
}

function destroyQueue(guildId) {
  const queue = queues.get(guildId);

  if (!queue) {
    return false;
  }

  setVoiceChannelStatus(queue.guild, queue.channelId, null);
  clearQueueTimeouts(queue);
  queues.delete(guildId);
  queue.tracks.length = 0;
  queue.current = null;
  queue.resource = null;

  cleanProcesses(queue);
  queue.player.stop(true);

  if (queue.connection.state.status !== VoiceConnectionStatus.Destroyed) {
    queue.connection.destroy();
  }

  return true;
}

function getNowPlaying(guildId) {
  const queue = queues.get(guildId);

  if (!queue?.current) {
    return null;
  }

  const playbackDuration = (queue.seekOffset || 0) + (queue.resource?.playbackDuration || queue.player?.state?.playbackDuration || 0);

  return {
    track: queue.current,
    waiting: queue.tracks.length,
    channelId: queue.channelId,
    loopMode: queue.loopMode || 'off',
    playbackDuration,
  };
}

function removeTrack(guildId, index) {
  const queue = queues.get(guildId);
  if (!queue || !queue.tracks || queue.tracks.length === 0) {
    return { success: false, reason: 'EMPTY_QUEUE' };
  }
  const trackIndex = index - 1;
  if (trackIndex < 0 || trackIndex >= queue.tracks.length) {
    return { success: false, reason: 'INVALID_INDEX', count: queue.tracks.length };
  }
  const [removedTrack] = queue.tracks.splice(trackIndex, 1);
  return { success: true, track: removedTrack, remaining: queue.tracks.length };
}

function setLoop(guildId, mode) {
  const queue = queues.get(guildId);
  if (!queue?.current) return { success: false, reason: 'NO_MUSIC' };
  if (!['off', 'track', 'queue'].includes(mode)) return { success: false, reason: 'INVALID_MODE' };

  queue.loopMode = mode;
  return {
    success: true,
    mode,
    track: queue.current,
    queueCount: queue.tracks.length + 1,
  };
}

function getQueue(guildId) {
  const queue = queues.get(guildId);
  if (!queue?.current) return null;
  return {
    current: queue.current,
    tracks: queue.tracks.slice(),
    channelId: queue.channelId,
  };
}

function pause(guildId) {
  const queue = queues.get(guildId);
  if (!queue?.current || !queue.player) return false;
  const success = queue.player.pause();
  if (success) {
    try { queue.connection.setSpeaking(false); } catch {}
  }
  return success;
}

function resume(guildId) {
  const queue = queues.get(guildId);
  if (!queue?.current || !queue.player) return false;
  const success = queue.player.unpause();
  if (success) {
    try { queue.connection.setSpeaking(true); } catch {}
  }
  return success;
}

function shuffleQueue(guildId) {
  const queue = queues.get(guildId);
  if (!queue?.current) {
    return { success: false, reason: 'NO_MUSIC' };
  }
  if (!queue.tracks || queue.tracks.length < 2) {
    return { success: false, reason: 'NOT_ENOUGH_TRACKS', count: queue.tracks?.length || 0 };
  }

  for (let i = queue.tracks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue.tracks[i], queue.tracks[j]] = [queue.tracks[j], queue.tracks[i]];
  }

  return { success: true, count: queue.tracks.length };
}

function clearQueue(guildId) {
  const queue = queues.get(guildId);
  if (!queue?.current) {
    return { success: false, reason: 'NO_MUSIC' };
  }
  if (!queue.tracks || queue.tracks.length === 0) {
    return { success: false, reason: 'EMPTY_QUEUE' };
  }

  const count = queue.tracks.length;
  queue.tracks.length = 0;
  return { success: true, count };
}

function setVolume(guildId, volumePercent) {
  const queue = queues.get(guildId);
  if (!queue?.current) {
    return { success: false, reason: 'NO_MUSIC' };
  }

  const vol = Math.max(1, Math.min(100, Math.round(volumePercent)));
  queue.volume = vol;
  if (queue.resource?.volume) {
    queue.resource.volume.setVolume(vol / 100);
  }
  return { success: true, volume: vol };
}

function getVolume(guildId) {
  const queue = queues.get(guildId);
  return queue ? (queue.volume ?? 100) : 100;
}

function handleVoiceState(oldState, newState) {
  const guild = oldState.guild || newState.guild;
  const guildId = guild?.id;
  if (!guildId) return;

  const queue = queues.get(guildId);
  if (!queue) return;

  const clientUser = oldState.client?.user || newState.client?.user;
  const botId = clientUser?.id;

  // Bot kanaldan atıldıysa veya bağlantısı koptuysa
  if (oldState.id === botId && !newState.channelId) {
    destroyQueue(guildId);
    return;
  }

  // Bot başka bir kanala taşındıysa
  if (oldState.id === botId && newState.channelId) {
    setVoiceChannelStatus(guild, oldState.channelId, null);
    queue.channelId = newState.channelId;
    if (queue.current) {
      setVoiceChannelStatus(guild, newState.channelId, formatVoiceStatus(queue.current));
    }
  }

  const currentChannelId = queue.channelId;
  const voiceChannel = guild.channels.cache.get(currentChannelId);
  if (!voiceChannel) return;

  // Botun bu kanalda olduğundan emin ol
  if (botId && !voiceChannel.members.has(botId)) return;

  // Kanaldaki bot olmayan üyeleri say
  const humanMembers = voiceChannel.members.filter((m) => !m.user.bot);

  if (humanMembers.size === 0) {
    // Odada insan kalmadı, zamanlayıcı yoksa başlat (20 saniye tolerans)
    if (!queue.emptyTimeout) {
      queue.emptyTimeout = setTimeout(() => {
        const recheckChannel = guild.channels.cache.get(currentChannelId);
        const recheckHumans = recheckChannel
          ? recheckChannel.members.filter((m) => !m.user.bot).size
          : 0;

        if (recheckHumans === 0) {
          if (queue.textChannel) {
            const leaveEmoji = emojis.leaveblurple || '🚪';
            const userEmoji = emojis.humanblurple || '👤';

            const embed = new EmbedBuilder()
              .setColor(0x5865F2)
              .setAuthor({ name: 'Kanal Boşaldı' })
              .setTitle(`${leaveEmoji} Ses Kanalından Ayrılındı`)
              .setDescription(`> ${userEmoji} **Durum:** \`Ses kanalında kimse kalmadığı için odadan otomatik olarak ayrıldım.\``)
              .setTimestamp();

            queue.textChannel.send({ embeds: [embed] }).catch(() => {});
          }
          destroyQueue(guildId);
        } else {
          queue.emptyTimeout = null;
        }
      }, 20_000);
    }
  } else {
    // Kanala biri girdi veya odada insan var, zamanlayıcıyı iptal et
    if (queue.emptyTimeout) {
      clearTimeout(queue.emptyTimeout);
      queue.emptyTimeout = null;
    }
  }
}

function getFullQueueState(guildId) {
  const queue = queues.get(guildId);
  if (!queue) return null;
  return {
    guildId: queue.guildId,
    channelId: queue.channelId,
    current: queue.current,
    tracks: queue.tracks.slice(),
    volume: queue.volume ?? 100,
    loopMode: queue.loopMode || 'off',
    isPaused: queue.player?.state?.status === AudioPlayerStatus.Paused,
    playbackDuration: (queue.seekOffset || 0) + (queue.resource?.playbackDuration || queue.player?.state?.playbackDuration || 0),
  };
}

function getAllActiveGuilds() {
  return Array.from(queues.keys());
}

module.exports = {
  isAllowedMusicUrl,
  destroyQueue,
  enqueue,
  enqueueTrack,
  searchMultipleTracks,
  createMusicButtons,
  getNowPlaying,
  skip,
  seek,
  getQueue,
  getFullQueueState,
  getAllActiveGuilds,
  removeTrack,
  setLoop,
  pause,
  resume,
  shuffleQueue,
  clearQueue,
  setVolume,
  getVolume,
  handleVoiceState,
};
