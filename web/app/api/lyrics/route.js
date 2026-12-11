import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySession } from '@/lib/session';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

const SPICY_LYRICS_API_URL = 'https://api.spicylyrics.org/v1';

// Helper: Parse LRC timestamp [mm:ss.xx] into milliseconds
function parseLrc(lrcText) {
  if (!lrcText) return [];
  const lines = lrcText.split('\n');
  const result = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;
    const match = raw.match(/^\[(\d{1,2}):(\d{2}(?:\.\d+)?)\](.*)$/);
    if (match) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseFloat(match[2]);
      const startTimeMs = Math.round((minutes * 60 + seconds) * 1000);
      const text = match[3].trim();
      if (text) {
        result.push({
          startTimeMs,
          endTimeMs: startTimeMs + 4000,
          text,
        });
      }
    }
  }

  // Calculate realistic end times and natural breath/instrumental pauses between lines
  for (let i = 0; i < result.length; i++) {
    const curr = result[i];
    const textLen = (curr.text || '').length;
    // Average singing speed: ~80ms per char + 400ms base
    const naturalDur = Math.max(1600, textLen * 80 + 400);

    if (i < result.length - 1) {
      const nextStart = result[i + 1].startTimeMs;
      const gap = nextStart - curr.startTimeMs;

      if (gap <= naturalDur + 600) {
        // Fast transition between lines: leave brief 200ms breath gap
        curr.endTimeMs = Math.max(curr.startTimeMs + 800, nextStart - 200);
      } else {
        // Clear pause / instrumental break between lines
        const dur = Math.min(gap - 600, Math.max(naturalDur, Math.round(gap * 0.65)));
        curr.endTimeMs = curr.startTimeMs + dur;
      }
    } else {
      curr.endTimeMs = curr.startTimeMs + naturalDur;
    }
  }

  return result;
}

// Helper: Clean title from YouTube suffixes (e.g. [Official Video], (Audio), feat. etc.)
function cleanTitle(rawTitle) {
  if (!rawTitle) return '';
  return rawTitle
    .replace(/\[.*?\]|\(.*?\)/g, '')
    .replace(/(official\s*(music\s*)?video|video|audio|lyric\s*video|klip|remix|hd|4k)/gi, '')
    .trim();
}

// Helper: Automatically resolve Spotify Track ID via search for YouTube tracks
async function resolveSpotifyTrackId(title, artist) {
  try {
    const cleanT = cleanTitle(title);
    const cleanA = artist && artist !== 'YouTube' && artist !== 'Midnight Engine' ? artist : '';
    const q = encodeURIComponent(`site:open.spotify.com/track ${cleanT} ${cleanA}`.trim());
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${q}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timeout);
    const html = await res.text();
    const match = html.match(/open\.spotify\.com\/track\/([A-Za-z0-9]{22})/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

// Helper: Ensure word/syllable-level karaoke timings for any line
function enrichLinesWithWordTimings(lines) {
  if (!Array.isArray(lines)) return [];
  return lines.map((line) => {
    // If syllables already exist, preserve them
    if (Array.isArray(line.syllables) && line.syllables.length > 0) {
      return line;
    }

    const text = (line.text || '').trim();
    if (!text) return line;

    const tokens = text.split(/(\s+)/).filter(Boolean);
    const lineDuration = Math.max(800, line.endTimeMs - line.startTimeMs);
    let totalWeight = 0;
    const list = [];

    for (const token of tokens) {
      const isSpace = /^\s+$/.test(token);
      const weight = isSpace ? 0.3 : Math.max(1, token.length);
      totalWeight += weight;
      list.push({ text: token, weight });
    }

    let elapsed = 0;
    const syllables = list.map((item) => {
      const dur = Math.round((item.weight / totalWeight) * lineDuration);
      const start = line.startTimeMs + elapsed;
      const end = start + dur;
      elapsed += dur;
      return {
        text: item.text,
        startTimeMs: start,
        endTimeMs: end,
      };
    });

    return {
      ...line,
      syllables,
    };
  });
}

export async function GET(request) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  const user = await verifySession(session?.value);

  if (!user || !user.id) {
    return NextResponse.json(
      { success: false, error: 'Şarkı sözlerini görüntülemek için Discord ile giriş yapmalısınız.' },
      { status: 401 }
    );
  }

  const clientIp = getClientIp(request);
  const userLimit = checkRateLimit('lyrics_user', user.id, { windowMs: 60_000, max: 30 });
  const ipLimit = checkRateLimit('lyrics_ip', clientIp, { windowMs: 60_000, max: 60 });
  if (!userLimit.allowed || !ipLimit.allowed) {
    const retryAfter = Math.max(userLimit.retryAfterSec, ipLimit.retryAfterSec);
    return NextResponse.json(
      { success: false, error: 'Çok fazla şarkı sözü isteği gönderildi. Lütfen biraz bekleyin.' },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } }
    );
  }

  const { searchParams } = new URL(request.url);
  let spotifyId = searchParams.get('spotifyId') || '';
  const title = searchParams.get('title') || '';
  const artist = searchParams.get('artist') || '';
  const apiKey = process.env.SPICY_LYRICS_API_KEY || '';

  // 1. SPICY LYRICS API (Spotify ID yoksa otomatik bul ve çağır)
  if (apiKey && !spotifyId && (title || artist)) {
    spotifyId = await resolveSpotifyTrackId(title, artist);
  }

  if (spotifyId && apiKey) {
    try {
      const res = await fetch(`${SPICY_LYRICS_API_URL}/lyrics/${encodeURIComponent(spotifyId)}`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        cache: 'no-store',
      });

      if (res.ok) {
        const data = await res.json();
        const body = data.Body;

        if (body && Array.isArray(body.Content) && body.Content.length > 0) {
          const rawLines = body.Content.map((item) => {
            const lead = item.Lead || item;
            const startTimeMs = Math.round((lead.StartTime || 0) * 1000);
            const endTimeMs = Math.round((lead.EndTime || 0) * 1000);

            let text = lead.Text || '';
            let syllables = null;

            if (Array.isArray(lead.Syllables) && lead.Syllables.length > 0) {
              syllables = lead.Syllables.map((s) => ({
                text: s.Text,
                startTimeMs: Math.round((s.StartTime || 0) * 1000),
                endTimeMs: Math.round((s.EndTime || 0) * 1000),
              }));
              if (!text) {
                text = syllables.map((s) => s.text).join('');
              }
            }

            return {
              startTimeMs,
              endTimeMs,
              text: text.trim(),
              syllables,
            };
          }).filter((l) => l.text.length > 0);

          const lines = enrichLinesWithWordTimings(rawLines);
          const maker = body.Maker || body.maker || null;
          const uploader = body.Uploader || body.uploader || null;
          const providerName = body.Provider || body.provider || 'Spicy Lyrics';
          const sourceName = body.source || body.Source || 'spicy_lyrics';

          return NextResponse.json({
            success: true,
            provider: 'spicy_lyrics',
            providerName,
            type: body.Type || 'Syllable',
            source: sourceName,
            maker: maker ? {
              name: maker.Name || maker.name || maker.Username || maker.username || (typeof maker === 'string' ? maker : 'Topluluk Senkronizatörü'),
              url: maker.Url || maker.url || (maker.Id ? `https://spicylyrics.org/user/${maker.Id}` : null),
            } : null,
            uploader: uploader ? {
              name: uploader.Name || uploader.name || uploader.Username || uploader.username || (typeof uploader === 'string' ? uploader : 'Topluluk Yükleyicisi'),
              url: uploader.Url || uploader.url || (uploader.Id ? `https://spicylyrics.org/user/${uploader.Id}` : null),
            } : null,
            songwriters: body.SongWriters || body.songwriters || [],
            lines,
          });
        }
      }
    } catch (err) {
      console.warn('[Lyrics API] Spicy Lyrics hatası:', err.message);
    }
  }

  // 2. LRCLIB FALLBACK (100% Ücretsiz & Açık Eşzamanlı Şarkı Sözleri)
  const searchQuery = cleanTitle(title);
  if (searchQuery || artist) {
    try {
      // Önce doğrudan track_name ve artist_name ile dene
      let lrcUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(searchQuery || title)}`;
      if (artist && artist !== 'YouTube') {
        lrcUrl += `&artist_name=${encodeURIComponent(artist)}`;
      }

      let res = await fetch(lrcUrl, { cache: 'no-store' });
      let data = await res.json();

      // Bulunamazsa genel arama ile dene
      if (!data?.syncedLyrics && !data?.plainLyrics) {
        const generalSearchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${artist && artist !== 'YouTube' ? artist + ' ' : ''}${searchQuery || title}`)}`;
        const searchRes = await fetch(generalSearchUrl, { cache: 'no-store' });
        if (searchRes.ok) {
          const list = await searchRes.json();
          if (Array.isArray(list) && list.length > 0) {
            // syncedLyrics olan ilk sonucu tercih et
            const matched = list.find((item) => item.syncedLyrics) || list[0];
            data = matched;
          }
        }
      }

      if (data?.syncedLyrics) {
        const rawLines = parseLrc(data.syncedLyrics);
        const lines = enrichLinesWithWordTimings(rawLines);
        return NextResponse.json({
          success: true,
          provider: 'lrclib_synced',
          type: 'Syllable',
          source: 'LRCLIB (Synced)',
          trackName: data.trackName,
          artistName: data.artistName,
          lines,
        });
      }

      if (data?.plainLyrics) {
        const plainLines = data.plainLyrics
          .split('\n')
          .map((t, idx) => ({
            startTimeMs: idx * 4000,
            endTimeMs: (idx + 1) * 4000,
            text: t.trim(),
          }))
          .filter((l) => l.text.length > 0);

        return NextResponse.json({
          success: true,
          provider: 'plain',
          type: 'Static',
          source: 'LRCLIB (Static)',
          trackName: data.trackName,
          artistName: data.artistName,
          lines: plainLines,
        });
      }
    } catch (err) {
      console.warn('[Lyrics API] LRCLIB hatası:', err.message);
    }
  }

  return NextResponse.json(
    {
      success: false,
      error: 'Bu şarkı için eşzamanlı sözler bulunamadı.',
      hint: 'Spotify şarkı bağlantısıyla veya farklı bir şarkı adıyla tekrar aramayı deneyebilirsiniz.',
    },
    { status: 404 }
  );
}
