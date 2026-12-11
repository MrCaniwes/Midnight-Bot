'use client';

import { useState, useEffect, useRef } from 'react';

function formatDuration(ms) {
  if (!ms || isNaN(ms)) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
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

function getRequesterName(requestedBy) {
  if (!requestedBy) return null;
  if (typeof requestedBy === 'string') return requestedBy;
  if (typeof requestedBy === 'object') {
    return requestedBy.global_name || requestedBy.globalName || requestedBy.username || requestedBy.tag || requestedBy.name || null;
  }
  return null;
}

export default function SpotifyPlayer() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const [userVoice, setUserVoice] = useState(null);
  const [selectedGuildId, setSelectedGuildId] = useState(null);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  // Progress & Seeking state
  const [localProgress, setLocalProgress] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverSeekSec, setHoverSeekSec] = useState(null);
  const progressBarRef = useRef(null);

  // Lyrics state (Spicy Lyrics & LRCLIB Fallback)
  const [isLyricsOpen, setIsLyricsOpen] = useState(false);
  const [lyricsData, setLyricsData] = useState(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsError, setLyricsError] = useState(null);
  const [spicyApiKey, setSpicyApiKey] = useState('');
  const [tempApiKey, setTempApiKey] = useState('');
  const [showLyricsApiKeyModal, setShowLyricsApiKeyModal] = useState(false);
  const [lyricsOffsetMs, setLyricsOffsetMs] = useState(0); // Natural zero-lag baseline
  const lyricsContainerRef = useRef(null);
  const activeLineRef = useRef(null);

  const updateLyricsOffset = (newOffset) => {
    setLyricsOffsetMs(newOffset);
    if (typeof window !== 'undefined') {
      localStorage.setItem('LYRICS_OFFSET_MS', newOffset.toString());
      if (status?.current?.title) {
        localStorage.setItem(`LYRICS_OFFSET_${status.current.title.trim().toLowerCase()}`, newOffset.toString());
      }
    }
  };

  // Tek tıkla o anki müzik saniyesini tıklanan satırın başına eşitler (YouTube klip introları için)
  const syncLineToCurrentTime = (lineStartTimeMs) => {
    const newOffset = lineStartTimeMs - localProgress;
    updateLyricsOffset(newOffset);
  };

  // Şarkı değiştiğinde şarkıya özel kaydedilmiş senkron ayarını yükle
  useEffect(() => {
    const title = status?.current?.title;
    if (!title || typeof window === 'undefined') return;
    const songKey = `LYRICS_OFFSET_${title.trim().toLowerCase()}`;
    const saved = localStorage.getItem(songKey);
    if (saved !== null) {
      const parsed = parseInt(saved, 10);
      if (!isNaN(parsed)) {
        setLyricsOffsetMs(parsed);
        return;
      }
    }
    const storedOffset = localStorage.getItem('LYRICS_OFFSET_MS');
    if (storedOffset !== null) {
      const parsed = parseInt(storedOffset, 10);
      if (!isNaN(parsed)) {
        setLyricsOffsetMs(parsed);
        return;
      }
    }
    setLyricsOffsetMs(0);
  }, [status?.current?.title]);

  // Load saved Spicy Lyrics API key & offset from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('SPICY_LYRICS_API_KEY') || '';
      setSpicyApiKey(stored);
      setTempApiKey(stored);
      const storedOffset = localStorage.getItem('LYRICS_OFFSET_MS');
      if (storedOffset !== null) {
        const parsed = parseInt(storedOffset, 10);
        if (!isNaN(parsed)) setLyricsOffsetMs(parsed);
      }
    }
  }, []);

  // 1. Mandatory Discord Auth Check
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('auth_warning') === 'need_secret') {
        setAuthError('Discord OAuth2 için Coolify ortam değişkenlerine DISCORD_CLIENT_SECRET eklenmelidir.');
      } else if (urlParams.get('auth_error')) {
        setAuthError(`Discord giriş hatası: ${urlParams.get('auth_error')}`);
      }
    }

    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
        }
      } catch (err) {
        console.error('Kullanıcı oturum hatası:', err);
      } finally {
        setAuthLoading(false);
      }
    }
    checkAuth();
  }, []);

  // 2. Fetch User's Active Voice Channel & Guild
  useEffect(() => {
    if (!user?.id) return;

    async function fetchVoiceChannel() {
      try {
        const res = await fetch(`/api/player?action=guilds&userId=${encodeURIComponent(user.id)}`);
        const data = await res.json();

        if (data.userVoice) {
          setUserVoice(data.userVoice);
          setSelectedGuildId(data.userVoice.guildId);
        } else if (data.selectedGuildId) {
          setSelectedGuildId(data.selectedGuildId);
        }
      } catch (err) {
        console.error('Ses kanalı tespit hatası:', err);
      }
    }

    fetchVoiceChannel();
  }, [user]);

  // 3. Polling for player state
  useEffect(() => {
    if (!user?.id) return;

    let interval;
    async function fetchStatus() {
      try {
        const url = selectedGuildId
          ? `/api/player?guildId=${selectedGuildId}&userId=${encodeURIComponent(user.id)}`
          : `/api/player?userId=${encodeURIComponent(user.id)}`;
        
        const res = await fetch(url);
        const data = await res.json();

        if (data.userVoice) {
          setUserVoice(data.userVoice);
          if (data.userVoice.guildId && data.userVoice.guildId !== selectedGuildId) {
            setSelectedGuildId(data.userVoice.guildId);
          }
        }

        const st = data.state || data;
        setStatus(st);
        if (!isScrubbing) {
          const pb = (st?.current?.playbackDuration ?? st?.playbackDuration ?? data.playbackDuration) || 0;
          setLocalProgress((prev) => {
            // Sadece gerçek sarma (seek) veya yeni şarkı durumunda sıfırla, aksi halde akıcı ilerlemeyi koru
            if (Math.abs(prev - pb) > 3000 || pb === 0) {
              return pb;
            }
            return Math.max(prev, pb);
          });
        }
        setLoading(false);
      } catch (err) {
        console.error('Durum çekme hatası:', err);
      }
    }

    fetchStatus();
    interval = setInterval(fetchStatus, 1500);
    return () => clearInterval(interval);
  }, [selectedGuildId, isScrubbing, user]);

  // 4. Smooth local progress bar timer (100ms ticks for fluid syllable-level karaoke)
  useEffect(() => {
    if (!status?.current || status?.isPaused || isScrubbing) return;

    const intervalMs = 100;
    const timer = setInterval(() => {
      setLocalProgress((prev) => {
        const max = status.current?.durationMs || parseDurationToMs(status.current?.duration) || 0;
        if (max > 0 && prev >= max) return max;
        return prev + intervalMs;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [status?.current, status?.isPaused, isScrubbing]);

  // 5. Fetch Synced Lyrics (Spicy Lyrics & LRCLIB)
  useEffect(() => {
    const title = status?.current?.title;
    if (!title) {
      setLyricsData(null);
      setLyricsError(null);
      return;
    }

    let isMounted = true;
    async function fetchLyrics() {
      setLyricsLoading(true);
      setLyricsError(null);
      try {
        const params = new URLSearchParams({
          title,
          artist: status?.current?.channel || '',
        });
        if (spicyApiKey) params.set('apiKey', spicyApiKey);
        if (status?.current?.spotifyId) params.set('spotifyId', status.current.spotifyId);

        const res = await fetch(`/api/lyrics?${params.toString()}`);
        const data = await res.json();
        if (!isMounted) return;

        if (res.ok && data.success && Array.isArray(data.lines) && data.lines.length > 0) {
          setLyricsData(data);
          setLyricsError(null);
        } else {
          setLyricsData(null);
          setLyricsError(data?.error || 'Bu şarkı için senkronize söz bulunamadı.');
        }
      } catch (err) {
        if (isMounted) {
          setLyricsData(null);
          setLyricsError('Şarkı sözleri alınırken bir hata oluştu.');
        }
      } finally {
        if (isMounted) setLyricsLoading(false);
      }
    }

    fetchLyrics();
    return () => {
      isMounted = false;
    };
  }, [status?.current?.title, spicyApiKey]);

  // Compute active & focused lyric line based on current playback progress
  const currentLyricTime = localProgress + lyricsOffsetMs;
  let activeLineIndex = -1;
  let focusedLineIndex = -1;

  if (lyricsData?.lines?.length) {
    for (let i = 0; i < lyricsData.lines.length; i++) {
      const line = lyricsData.lines[i];
      if (currentLyricTime >= line.startTimeMs && currentLyricTime <= line.endTimeMs) {
        activeLineIndex = i;
        focusedLineIndex = i;
        break;
      } else if (currentLyricTime < line.startTimeMs) {
        // Gelecek satıra yaklaşıldığında (1.2 saniye kala) yumuşak odaklan, ama erken başlatma
        focusedLineIndex = i > 0 ? (currentLyricTime >= line.startTimeMs - 1200 ? i : i - 1) : 0;
        break;
      } else {
        focusedLineIndex = i;
      }
    }
  }

  // Smoothly center the focused lyric line
  useEffect(() => {
    if (isLyricsOpen && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [focusedLineIndex, isLyricsOpen]);

  // Player action handler
  const handleAction = async (action, extraData = {}) => {
    if (!selectedGuildId && !userVoice?.guildId) return;
    const targetGuild = selectedGuildId || userVoice?.guildId;
    setActionLoading(true);

    try {
      await fetch('/api/player', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guildId: targetGuild,
          userId: user?.id,
          username: user?.username || user?.global_name,
          action,
          ...extraData,
        }),
      });

      // Optimistic refresh
      setTimeout(async () => {
        const res = await fetch(`/api/player?guildId=${targetGuild}&userId=${user?.id || ''}`);
        const data = await res.json();
        const st = data.state || data;
        setStatus(st);
        if (data.userVoice) setUserVoice(data.userVoice);
        if (!isScrubbing) {
          const pb = (st?.current?.playbackDuration ?? st?.playbackDuration ?? data.playbackDuration) || 0;
          setLocalProgress((prev) => {
            // Sadece gerçek sarma (seek) veya yeni şarkı durumunda sıfırla, aksi halde akıcı ilerlemeyi koru
            if (Math.abs(prev - pb) > 3000 || pb === 0) {
              return pb;
            }
            return Math.max(prev, pb);
          });
        }
        setActionLoading(false);
      }, 300);
    } catch (err) {
      console.error('Aksiyon hatası:', err);
      setActionLoading(false);
    }
  };

  // Search handler
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setShowSearchDropdown(true);
    try {
      const res = await fetch(`/api/player?action=search&query=${encodeURIComponent(searchQuery)}`);
      const data = await res.json();
      setSearchResults(data.results || []);
    } catch (err) {
      console.error('Arama hatası:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const handlePlaySearchTrack = async (track) => {
    setShowSearchDropdown(false);
    setSearchQuery('');
    await handleAction('play', { query: track.url });
  };

  // Click-to-seek logic
  const handleProgressClick = (e) => {
    const totalMs = status?.current?.durationMs || parseDurationToMs(status?.current?.duration) || 0;
    if (!totalMs || !progressBarRef.current) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    const targetMs = percentage * totalMs;
    const targetSeconds = Math.floor(targetMs / 1000);

    setLocalProgress(targetMs);
    handleAction('seek', { seconds: targetSeconds });
  };

  const handleProgressMouseMove = (e) => {
    const totalMs = status?.current?.durationMs || parseDurationToMs(status?.current?.duration) || 0;
    if (!totalMs || !progressBarRef.current) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const hoverX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, hoverX / rect.width));
    setHoverSeekSec(percentage * totalMs);
  };

  const queueList = status?.queue || status?.tracks || [];
  const currentDurationMs = status?.current?.durationMs || parseDurationToMs(status?.current?.duration) || 0;
  const progressPercent = currentDurationMs > 0
    ? Math.min(100, Math.max(0, (localProgress / currentDurationMs) * 100))
    : 0;

  // ========================================================
  // 1. MANDATORY LOGIN GATE (WHEN USER IS NOT LOGGED IN)
  // ========================================================
  if (authLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#07090e] font-sans text-gray-100 select-none">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-blurple to-indigo-500 flex items-center justify-center shadow-xl shadow-blurple/30 animate-pulse">
            <span className="text-2xl">🌙</span>
          </div>
          <p className="text-sm font-bold text-gray-400">Oturum doğrulanıyor...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative min-h-screen w-screen flex flex-col items-center justify-center bg-[#07090e] font-sans text-gray-100 select-none px-4 overflow-hidden">
        
        {/* Ambient Lights */}
        <div className="pointer-events-none absolute -top-40 left-1/4 h-[550px] w-[550px] rounded-full bg-blurple/20 blur-[150px]" />
        <div className="pointer-events-none absolute -bottom-40 right-1/4 h-[550px] w-[550px] rounded-full bg-indigo-600/15 blur-[160px]" />

        {/* Login Gate Box */}
        <div className="relative z-10 glass-panel max-w-md w-full rounded-3xl p-8 flex flex-col items-center text-center shadow-2xl border border-white/10">
          
          {/* Logo */}
          <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-blurple via-indigo-500 to-purple-600 shadow-2xl shadow-blurple/40 mb-6 group">
            <span className="text-4xl">🌙</span>
            <span className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500"></span>
            </span>
          </div>

          <h1 className="text-2xl font-black text-white tracking-tight">
            Midnight <span className="text-blurple-light">Web Player</span>
          </h1>

          <p className="text-xs text-gray-400 mt-2.5 leading-relaxed font-semibold">
            Müziği canlı kontrol etmek ve botun bulunduğun ses odasına otomatik bağlanması için Discord ile giriş yapmalısın.
          </p>

          {/* Error Message if any */}
          {authError && (
            <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-semibold text-left w-full">
              ⚠️ {authError}
            </div>
          )}

          {/* Features Pills */}
          <div className="my-6 w-full flex flex-col gap-2 text-left">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/5">
              <span className="text-lg">🎧</span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-white">Otomatik Ses Odası Tespiti</p>
                <p className="text-[11px] text-gray-400">Sunucu seçmekle uğraşma; bulunduğun oda anında algılanır.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/5">
              <span className="text-lg">⚡</span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-white">Canlı Spotify Deneyimi</p>
                <p className="text-[11px] text-gray-400">Şarkı arama, tıkla-sar, ses ayarı ve sıra yönetimi.</p>
              </div>
            </div>
          </div>

          {/* Big Mandatory Login Button */}
          <a
            href="/api/auth/login"
            className="w-full py-3.5 px-6 rounded-full bg-blurple hover:bg-blurple-hover text-white font-black text-sm flex items-center justify-center gap-3 shadow-xl shadow-blurple/35 transition-all hover:scale-[1.02] active:scale-95"
          >
            <svg className="w-5 h-5 fill-white" viewBox="0 0 24 24">
              <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.894.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
            </svg>
            <span>Discord ile Giriş Yap</span>
          </a>

          <a href="/" className="mt-4 text-xs font-bold text-gray-500 hover:text-gray-300 transition-colors">
            ← Ana Sayfaya Dön
          </a>

        </div>

      </div>
    );
  }

  // ========================================================
  // 2. MAIN PLAYER APPLICATION (AUTHENTICATED)
  // ========================================================
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#07090e] font-sans text-gray-100 select-none">
      
      {/* Dynamic Ambient Background Lights */}
      <div className="pointer-events-none absolute -top-40 left-1/3 h-96 w-96 rounded-full bg-blurple/15 blur-[120px]" />
      <div className="pointer-events-none absolute top-1/4 -right-20 h-96 w-96 rounded-full bg-indigo-600/10 blur-[140px]" />

      {/* MAIN 3-PANEL APPLICATION CONTAINER */}
      <div className="flex flex-1 overflow-hidden p-2.5 gap-2.5">
        
        {/* ======================================================== */}
        {/* 1. LEFT SIDEBAR (CLEAN SPOTIFY LIBRARY - NO SERVER PICKER) */}
        {/* ======================================================== */}
        <aside className="w-64 flex-shrink-0 flex flex-col gap-2.5">
          
          {/* Brand Box */}
          <div className="glass-panel rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blurple to-indigo-500 shadow-lg shadow-blurple/30">
                <span className="text-xl">🌙</span>
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                </span>
              </div>
              <div className="min-w-0">
                <h1 className="font-extrabold text-base tracking-wide text-white truncate">Midnight Bot</h1>
                <p className="text-[11px] font-semibold text-gray-400">Canlı Müzik Çalar</p>
              </div>
            </div>

            {/* Navigation Pills */}
            <nav className="flex flex-col gap-1 text-sm font-semibold text-gray-300 mt-1">
              <button className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.08] text-white font-bold transition-all shadow-sm">
                <svg className="w-5 h-5 text-blurple" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z"/>
                </svg>
                <span>Canlı Çalar</span>
              </button>
              <a
                href="/dashboard"
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-gray-400 hover:text-white hover:bg-white/[0.05] transition-all"
              >
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>Yönetim Paneli</span>
              </a>
              <a
                href="/"
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-gray-400 hover:text-white hover:bg-white/[0.05] transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h7"/>
                </svg>
                <span>Ana Sayfa</span>
              </a>
            </nav>
          </div>

          {/* Voice Status & Quick Controls Box */}
          <div className="glass-panel flex-1 rounded-2xl p-4 flex flex-col justify-between overflow-hidden">
            
            {/* Top: Auto-Detected Voice State */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Ses Odası Bağlantısı
                </span>
                <span className={`h-2 w-2 rounded-full ${userVoice ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              </div>

              {userVoice ? (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col gap-1.5 shadow-sm">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-emerald-400">
                    <span>🟢 Otomatik Bağlandı</span>
                  </div>
                  <p className="text-sm font-extrabold text-white truncate tracking-tight">{userVoice.guildName}</p>
                  <p className="text-xs font-bold text-emerald-300 truncate">🔊 #{userVoice.channelName}</p>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-amber-400">
                    <span>⚠️ Ses Odası Bekleniyor</span>
                  </div>
                  <p className="text-xs font-semibold text-gray-300 leading-relaxed">
                    Discord'da herhangi bir ses kanalına katıldığınızda çalar otomatik bağlanacaktır.
                  </p>
                </div>
              )}
            </div>

            {/* Bottom: Quick Actions */}
            <div className="pt-3 border-t border-white/[0.06] flex flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Hızlı Eylemler</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleAction('shuffle')}
                  className="px-3 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-bold text-gray-200 transition-all flex items-center justify-center gap-2 border border-white/5 active:scale-95"
                >
                  <span>🔀</span> Karıştır
                </button>
                <button
                  onClick={() => handleAction('clear')}
                  className="px-3 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-xs font-bold text-rose-300 transition-all flex items-center justify-center gap-2 border border-rose-500/20 active:scale-95"
                >
                  <span>🗑️</span> Temizle
                </button>
              </div>
            </div>

          </div>

        </aside>

        {/* ======================================================== */}
        {/* 2. CENTER PANEL (SEARCH, HERO BANNER, QUEUE LIST)         */}
        {/* ======================================================== */}
        <main className="flex-1 flex flex-col glass-panel rounded-2xl overflow-hidden relative">
          
          {/* Top Bar with Search & User Profile */}
          <header className="h-16 px-6 flex items-center justify-between border-b border-white/[0.06] bg-midnight-950/40 backdrop-blur-md z-20">
            
            {/* Search Input */}
            <div className="relative w-96">
              <form onSubmit={handleSearch} className="relative flex items-center">
                <span className="absolute left-3.5 text-gray-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                  </svg>
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => searchResults.length > 0 && setShowSearchDropdown(true)}
                  placeholder="Ne çalmak istiyorsun? (Şarkı veya sanatçı adı)"
                  className="w-full h-10 pl-10 pr-10 rounded-full bg-white/[0.06] hover:bg-white/[0.09] focus:bg-midnight-900 border border-white/10 focus:border-blurple focus:ring-2 focus:ring-blurple/30 text-xs font-semibold text-white placeholder-gray-400 transition-all outline-none"
                />
                {isSearching && (
                  <span className="absolute right-3.5 animate-spin text-blurple text-xs">⟳</span>
                )}
              </form>

              {/* Search Results Dropdown */}
              {showSearchDropdown && searchResults.length > 0 && (
                <div className="absolute top-12 left-0 w-full glass-panel rounded-2xl p-2 shadow-2xl border border-white/10 z-50 max-h-80 overflow-y-auto">
                  <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-bold text-gray-400 uppercase">
                    <span>Arama Sonuçları</span>
                    <button
                      onClick={() => setShowSearchDropdown(false)}
                      className="text-gray-400 hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
                  {searchResults.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => handlePlaySearchTrack(item)}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.08] transition-all text-left group"
                    >
                      <img
                        src={item.thumbnail || 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=100'}
                        alt=""
                        className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white truncate group-hover:text-blurple-light">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-gray-400 truncate">{item.channel}</p>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blurple text-white opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                        Çal
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* User Profile & Logout */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-3 bg-white/[0.05] border border-white/10 px-3.5 py-1.5 rounded-full shadow-sm">
                <img
                  src={user.avatar}
                  alt={user.username}
                  className="w-7 h-7 rounded-full object-cover border border-white/20"
                />
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-extrabold text-white leading-tight">{user.global_name || user.username}</p>
                  <p className="text-[10px] text-emerald-400 font-semibold">
                    {userVoice ? `🔊 #${userVoice.channelName}` : 'Discord Bağlı'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
                    window.location.href = '/login';
                  }}
                  title="Oturumu Kapat"
                  className="ml-1 text-gray-400 hover:text-rose-400 p-1 text-xs transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

          </header>

          {/* Main Content Area: EITHER Synchronized Lyrics OR (Scrollable Hero + Queue List) */}
          {isLyricsOpen ? (
            <div className="flex-1 flex flex-col h-full overflow-hidden bg-gradient-to-b from-[#120e1f]/70 via-midnight-950 to-midnight-950">
              {/* Lyrics Top Header Bar */}
              <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between bg-black/20 backdrop-blur-md z-10 flex-shrink-0">
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    onClick={() => setIsLyricsOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-gray-200 transition-all border border-white/5 active:scale-95"
                  >
                    <span>←</span>
                    <span>Kuyruğa Dön</span>
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                      {status?.current?.title || 'Şarkı Sözleri'}
                    </h2>
                    <p className="text-xs text-gray-400 font-semibold truncate">
                      {status?.current?.channel || 'Midnight Engine'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Sync Offset Quick Tuner */}
                  <div className="flex items-center gap-1 bg-white/[0.05] px-2 py-1 rounded-xl border border-white/10 text-xs font-bold shadow-sm">
                    <span className="text-gray-400 text-[11px] hidden md:inline flex items-center gap-1 mr-0.5">
                      <span>⏱️</span>
                    </span>
                    <button
                      onClick={() => updateLyricsOffset(lyricsOffsetMs - 5000)}
                      className="px-1.5 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-gray-300 hover:text-white transition-all text-[10px] font-mono"
                      title="Sözleri 5 saniye geciktir (-5s)"
                    >
                      -5s
                    </button>
                    <button
                      onClick={() => updateLyricsOffset(lyricsOffsetMs - 1000)}
                      className="px-1.5 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-gray-300 hover:text-white transition-all text-[10px] font-mono"
                      title="Sözleri 1 saniye geciktir (-1s)"
                    >
                      -1s
                    </button>
                    <button
                      onClick={() => updateLyricsOffset(lyricsOffsetMs - 250)}
                      className="w-5 h-5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center transition-all active:scale-90 font-mono text-xs"
                      title="Sözleri 250ms geciktir (-250ms)"
                    >
                      -
                    </button>
                    <span
                      onClick={() => updateLyricsOffset(0)}
                      className="px-1 text-amber-300 font-mono text-[11px] min-w-[55px] text-center cursor-pointer hover:underline"
                      title="Sıfırlamak için tıklayın (0ms)"
                    >
                      {lyricsOffsetMs > 0 ? `+${lyricsOffsetMs}ms` : `${lyricsOffsetMs}ms`}
                    </span>
                    <button
                      onClick={() => updateLyricsOffset(lyricsOffsetMs + 250)}
                      className="w-5 h-5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center transition-all active:scale-90 font-mono text-xs"
                      title="Sözleri 250ms öne al (+250ms)"
                    >
                      +
                    </button>
                    <button
                      onClick={() => updateLyricsOffset(lyricsOffsetMs + 1000)}
                      className="px-1.5 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-gray-300 hover:text-white transition-all text-[10px] font-mono"
                      title="Sözleri 1 saniye öne al (+1s)"
                    >
                      +1s
                    </button>
                    <button
                      onClick={() => updateLyricsOffset(lyricsOffsetMs + 5000)}
                      className="px-1.5 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-gray-300 hover:text-white transition-all text-[10px] font-mono"
                      title="Sözleri 5 saniye öne al (+5s)"
                    >
                      +5s
                    </button>
                  </div>

                  {/* Provider Badge */}
                  {lyricsData && (
                    <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border border-white/10 bg-white/[0.04]">
                      {lyricsData.provider === 'spicy_lyrics' ? (
                        <span className="text-orange-400 font-extrabold flex items-center gap-1">
                          <span>🌶️</span> Spicy Lyrics ({lyricsData.type || 'Syllable'})
                        </span>
                      ) : lyricsData.provider === 'lrclib_synced' ? (
                        <span className="text-emerald-400 font-bold flex items-center gap-1">
                          <span>🎵</span> LRCLIB (Senkronize)
                        </span>
                      ) : (
                        <span className="text-gray-300 font-medium">📄 Düz Metin</span>
                      )}
                    </span>
                  )}

                  {/* Settings Modal Button */}
                  <button
                    onClick={() => {
                      setTempApiKey(spicyApiKey);
                      setShowLyricsApiKeyModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-bold text-gray-300 transition-all border border-white/5"
                    title="Spicy Lyrics API Ayarları"
                  >
                    <span>⚙️</span>
                    <span className="hidden md:inline">Spicy Ayarları</span>
                  </button>
                </div>
              </div>

              {/* Lyrics Scrollable Body */}
              <div
                ref={lyricsContainerRef}
                className="flex-1 overflow-y-auto px-6 sm:px-16 py-12 scroll-smooth select-none"
              >
                {lyricsLoading ? (
                  <div className="flex flex-col items-center justify-center h-full gap-4 text-center py-24">
                    <div className="h-10 w-10 rounded-full border-2 border-orange-500 border-t-transparent animate-spin"></div>
                    <p className="text-sm font-bold text-gray-200">Şarkı sözleri yükleniyor...</p>
                    <p className="text-xs text-gray-500">Spicy Lyrics ve açık veritabanları taranıyor</p>
                  </div>
                ) : lyricsError ? (
                  <div className="flex flex-col items-center justify-center h-full gap-4 text-center max-w-md mx-auto py-20">
                    <div className="h-16 w-16 rounded-2xl bg-orange-500/10 border border-orange-500/25 flex items-center justify-center text-3xl shadow-lg shadow-orange-500/10">
                      🌶️
                    </div>
                    <h3 className="text-base font-extrabold text-white">Sözler Bulunamadı</h3>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      {lyricsError}
                    </p>
                    <div className="flex items-center gap-3 mt-3">
                      <button
                        onClick={() => {
                          setTempApiKey(spicyApiKey);
                          setShowLyricsApiKeyModal(true);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white text-xs font-bold shadow-lg shadow-orange-500/20 active:scale-95 transition-all"
                      >
                        Spicy Lyrics API Anahtarı Gir
                      </button>
                      <button
                        onClick={() => setIsLyricsOpen(false)}
                        className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-white text-xs font-bold transition-all"
                      >
                        Kuyruğa Dön
                      </button>
                    </div>
                  </div>
                ) : lyricsData?.lines?.length > 0 ? (
                  <div className="max-w-4xl mx-auto space-y-8 py-20 px-4">
                    {lyricsData.lines.map((line, idx) => {
                      const isSinging = idx === activeLineIndex;
                      const isFinished = currentLyricTime > line.endTimeMs;
                      const isUpcoming = currentLyricTime < line.startTimeMs;

                      return (
                        <div
                          key={idx}
                          ref={idx === focusedLineIndex ? activeLineRef : null}
                          className={`transition-all duration-300 rounded-3xl p-4 -mx-4 select-none group flex items-start justify-between gap-4 ${
                            isSinging
                              ? 'text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight scale-[1.03] origin-left bg-white/[0.05] shadow-lg shadow-black/40'
                              : isFinished
                              ? 'text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white/30 hover:text-white/60 hover:bg-white/[0.02]'
                              : 'text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white/40 hover:text-white/75 hover:bg-white/[0.02]'
                          }`}
                        >
                          <div
                            onClick={() => {
                              const sec = Math.floor(line.startTimeMs / 1000);
                              setLocalProgress(line.startTimeMs);
                              handleAction('seek', { seconds: sec });
                            }}
                            className="flex-1 cursor-pointer"
                          >
                            {line.syllables && line.syllables.length > 0 ? (
                              <span>
                                {line.syllables.map((syl, sIdx) => {
                                  const isWordCurrent = isSinging && currentLyricTime >= syl.startTimeMs && currentLyricTime < syl.endTimeMs;
                                  const isWordPassed = isFinished || (isSinging && currentLyricTime >= syl.endTimeMs);

                                  return (
                                    <span
                                      key={sIdx}
                                      className={`transition-all duration-150 ${
                                        isSinging
                                          ? isWordCurrent
                                            ? 'text-white font-black drop-shadow-[0_0_18px_rgba(255,255,255,1)] scale-[1.05] inline-block'
                                            : isWordPassed
                                            ? 'text-white font-black drop-shadow-[0_2px_10px_rgba(255,255,255,0.4)]'
                                            : 'text-white/25 font-bold'
                                          : isFinished
                                          ? 'text-white/30 font-extrabold'
                                          : 'text-inherit font-extrabold'
                                      }`}
                                    >
                                      {syl.text}
                                    </span>
                                  );
                                })}
                              </span>
                            ) : (
                              <span className={isSinging ? 'text-white drop-shadow-[0_4px_24px_rgba(255,255,255,0.3)]' : 'text-inherit'}>
                                {line.text}
                              </span>
                            )}
                          </div>

                          {/* Quick 1-Click Sync Alignment Button */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              syncLineToCurrentTime(line.startTimeMs);
                            }}
                            title={`Şarkının şu anki saniyesini (${formatDuration(localProgress)}) bu satıra senkronla`}
                            className="opacity-0 group-hover:opacity-100 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-amber-500/25 text-gray-400 hover:text-amber-300 text-xs font-bold transition-all border border-white/5 active:scale-95 flex-shrink-0 flex items-center gap-1.5 self-center"
                          >
                            <span>🎯</span>
                            <span className="text-[11px] hidden sm:inline">Buraya Eşitle</span>
                          </button>
                        </div>
                      );
                    })}
                    {/* Attribution & Community Credits (Spicy Lyrics TOS Compliant) */}
                    <div className="pt-10 pb-8 border-t border-white/[0.08] mt-12 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-gray-300 flex items-center gap-1">
                          {lyricsData.source === 'spicy_lyrics' ? '🌶️ Spicy Lyrics' : (lyricsData.source || 'LRCLIB')}
                        </span>
                        
                        {/* When source is spicy_lyrics: link maker and uploader conditionally */}
                        {lyricsData.source === 'spicy_lyrics' && lyricsData.maker && (
                          <>
                            <span className="text-gray-600">•</span>
                            <span>
                              Senkronize Eden:{' '}
                              {lyricsData.maker.url ? (
                                <a
                                  href={lyricsData.maker.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-amber-400 font-bold hover:underline"
                                >
                                  @{lyricsData.maker.name}
                                </a>
                              ) : (
                                <span className="text-amber-400 font-bold">@{lyricsData.maker.name}</span>
                              )}
                            </span>
                          </>
                        )}

                        {lyricsData.source === 'spicy_lyrics' && lyricsData.uploader && (
                          <>
                            <span className="text-gray-600">•</span>
                            <span>
                              Yükleyen:{' '}
                              {lyricsData.uploader.url ? (
                                <a
                                  href={lyricsData.uploader.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-orange-400 font-bold hover:underline"
                                >
                                  @{lyricsData.uploader.name}
                                </a>
                              ) : (
                                <span className="text-orange-400 font-bold">@{lyricsData.uploader.name}</span>
                              )}
                            </span>
                          </>
                        )}
                      </div>

                      {lyricsData.songwriters && lyricsData.songwriters.length > 0 && (
                        <div className="text-[11px] text-gray-500 truncate max-w-sm">
                          Yazarlar: {lyricsData.songwriters.join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-24 text-center">
                    <p className="text-sm font-bold text-gray-400">Şarkı sözü bulunamadı.</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto">
            
            {/* Spotify Hero Banner */}
            <div className="relative p-6 bg-gradient-to-b from-blurple/25 via-midnight-900/60 to-transparent flex items-end gap-6 border-b border-white/[0.04]">
              
              {/* Hero Big Cover */}
              <div className="relative group h-44 w-44 flex-shrink-0 rounded-2xl overflow-hidden shadow-2xl shadow-black/80 border border-white/10 bg-midnight-800">
                <img
                  src={
                    status?.current?.thumbnail ||
                    'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=500'
                  }
                  alt={status?.current?.title || 'Albüm Kapağı'}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {status?.current && !status?.isPaused && (
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                    <div className="flex items-end gap-1 h-6">
                      <div className="w-1 bg-white rounded-full animate-equalizer-1"></div>
                      <div className="w-1 bg-white rounded-full animate-equalizer-2"></div>
                      <div className="w-1 bg-white rounded-full animate-equalizer-3"></div>
                      <div className="w-1 bg-white rounded-full animate-equalizer-4"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Hero Meta Info */}
              <div className="flex-1 min-w-0 flex flex-col justify-end">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-black uppercase tracking-widest text-blurple-light">
                    {status?.current ? 'Şu Anda Çalıyor' : 'Müzik Sırası Bekleniyor'}
                  </span>
                  {userVoice && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                      🔊 {userVoice.channelName}
                    </span>
                  )}
                </div>

                <h2 className="text-2xl sm:text-3xl font-black text-white mb-2 truncate tracking-tight drop-shadow-md">
                  {status?.current?.title || 'Sırada Şarkı Yok'}
                </h2>
                
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-300">
                  <span className="text-white font-bold">{status?.current?.channel || 'Midnight Engine'}</span>
                  <span>•</span>
                  <span>{queueList.length} şarkı sırada</span>
                  <span>•</span>
                  <span>Durum: {status?.current ? (status.isPaused ? '⏸️ Duraklatıldı' : '▶️ Canlı') : 'Boşta'}</span>
                </div>

                {/* Big Spotify-Style Play Button & Controls Bar */}
                <div className="flex items-center gap-4 mt-4">
                  <button
                    onClick={() => handleAction(status?.isPaused ? 'resume' : 'pause')}
                    disabled={!status?.current}
                    className="h-12 w-12 rounded-full bg-blurple hover:bg-blurple-light text-white flex items-center justify-center shadow-lg shadow-blurple/40 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                  >
                    {status?.isPaused ? (
                      <svg className="w-6 h-6 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    ) : (
                      <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                      </svg>
                    )}
                  </button>

                  <button
                    onClick={() => handleAction('skip')}
                    disabled={!status?.current}
                    title="Sonraki Şarkı"
                    className="h-10 w-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 disabled:opacity-40"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                    </svg>
                  </button>

                  <button
                    onClick={() => handleAction('loop', {
                      mode: status?.loopMode === 'off' ? 'queue' : status?.loopMode === 'queue' ? 'track' : 'off'
                    })}
                    className={`h-10 px-3.5 rounded-full text-xs font-bold transition-all flex items-center gap-2 border ${
                      status?.loopMode && status.loopMode !== 'off'
                        ? 'bg-blurple/20 text-blurple-light border-blurple/50'
                        : 'bg-white/[0.06] text-gray-400 border-white/5 hover:text-white'
                    }`}
                  >
                    <span>🔁</span>
                    <span>{status?.loopMode === 'track' ? 'Tek Şarkı Döngüsü' : status?.loopMode === 'queue' ? 'Tüm Sıra Döngüsü' : 'Döngü Kapalı'}</span>
                  </button>

                  <button
                    onClick={() => setIsLyricsOpen(!isLyricsOpen)}
                    disabled={!status?.current}
                    className={`h-10 px-3.5 rounded-full text-xs font-bold transition-all flex items-center gap-2 border disabled:opacity-40 ${
                      isLyricsOpen
                        ? 'bg-gradient-to-r from-orange-500/25 to-rose-500/25 text-orange-300 border-orange-500/40 shadow-lg shadow-orange-500/10'
                        : 'bg-white/[0.06] text-gray-300 border-white/5 hover:text-white hover:bg-white/[0.1]'
                    }`}
                  >
                    <span>🌶️</span>
                    <span>{isLyricsOpen ? 'Sırayı Göster' : 'Şarkı Sözleri'}</span>
                  </button>
                </div>

              </div>

            </div>

            {/* Queue Table Header */}
            <div className="px-6 py-4">
              <div className="grid grid-cols-12 gap-4 px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-400 border-b border-white/[0.06]">
                <div className="col-span-1 text-center">#</div>
                <div className="col-span-6">Başlık</div>
                <div className="col-span-3">Kanal</div>
                <div className="col-span-2 text-right">Süre</div>
              </div>

              {/* Queue List Items */}
              <div className="mt-2 space-y-1">
                {/* Currently playing track row */}
                {status?.current && (
                  <div className="grid grid-cols-12 gap-4 px-4 py-3 rounded-xl bg-blurple/10 border border-blurple/30 items-center text-sm font-semibold transition-all shadow-sm">
                    <div className="col-span-1 flex items-center justify-center text-blurple-light">
                      {!status.isPaused ? (
                        <div className="flex items-end gap-0.5 h-3.5">
                          <span className="w-0.5 bg-blurple rounded-full animate-equalizer-1"></span>
                          <span className="w-0.5 bg-blurple rounded-full animate-equalizer-2"></span>
                          <span className="w-0.5 bg-blurple rounded-full animate-equalizer-3"></span>
                        </div>
                      ) : (
                        <span className="text-xs font-black">▶</span>
                      )}
                    </div>
                    <div className="col-span-6 flex items-center gap-3 min-w-0">
                      <img
                        src={status.current.thumbnail || 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=100'}
                        alt=""
                        className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate text-xs sm:text-sm text-blurple-light">
                          {status.current.title}
                        </p>
                        <p className="text-[11px] text-gray-400 truncate">
                          {getRequesterName(status.current.requestedBy)
                            ? `${getRequesterName(status.current.requestedBy)} ekledi`
                            : 'Canlı Yayın'}
                        </p>
                      </div>
                    </div>
                    <div className="col-span-3 text-xs text-gray-300 truncate">
                      {status.current.channel}
                    </div>
                    <div className="col-span-2 text-right text-xs font-mono font-bold text-blurple-light">
                      {status.current.duration}
                    </div>
                  </div>
                )}

                {/* Remaining Queue Items */}
                {queueList && queueList.length > 0 ? (
                  queueList.map((track, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-4 px-4 py-2.5 rounded-xl hover:bg-white/[0.05] items-center text-sm font-medium transition-all group"
                    >
                      <div className="col-span-1 text-center text-xs font-bold text-gray-500 group-hover:text-white">
                        {idx + 1}
                      </div>
                      <div className="col-span-6 flex items-center gap-3 min-w-0">
                        <img
                          src={track.thumbnail || 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=100'}
                          alt=""
                          className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-gray-200 group-hover:text-white truncate text-xs sm:text-sm">
                            {track.title}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate">
                            {getRequesterName(track.requestedBy)
                              ? `${getRequesterName(track.requestedBy)} ekledi`
                              : 'Sırada'}
                          </p>
                        </div>
                      </div>
                      <div className="col-span-3 text-xs text-gray-400 truncate">
                        {track.channel}
                      </div>
                      <div className="col-span-2 flex items-center justify-end gap-2 text-right">
                        <span className="text-xs font-mono text-gray-400">{track.duration}</span>
                        <button
                          onClick={() => handleAction('remove', { index: idx })}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-rose-500/20 text-rose-400 transition-all text-xs"
                          title="Sıradan Çıkar"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  !status?.current && (
                    <div className="py-16 text-center">
                      <p className="text-sm font-bold text-gray-400">Şu anda çalma sırası boş.</p>
                      <p className="text-xs text-gray-600 mt-1">Yukarıdaki arama çubuğundan müzik arayıp anında çalabilirsiniz.</p>
                    </div>
                  )
                )}
              </div>
            </div>

          </div>
          )}

        </main>

        {/* ======================================================== */}
        {/* 3. RIGHT SIDEBAR (NOW PLAYING EXPANDED ART & INFO)        */}
        {/* ======================================================== */}
        <aside className="w-80 flex-shrink-0 glass-panel rounded-2xl p-5 flex flex-col gap-4 overflow-y-auto">
          
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
            <h3 className="text-sm font-extrabold text-white tracking-wide">Şimdi Çalıyor</h3>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/[0.06] text-gray-300">
              {status?.current ? 'Aktif' : 'Beklemede'}
            </span>
          </div>

          {/* Large Album Art with depth */}
          <div className="relative rounded-2xl overflow-hidden aspect-square w-full shadow-2xl shadow-black/80 border border-white/10 bg-midnight-950 group">
            <img
              src={
                status?.current?.thumbnail ||
                'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=600'
              }
              alt=""
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-midnight-950/80 via-transparent to-transparent"></div>
            <div className="absolute bottom-3 left-3 right-3">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blurple/80 text-white backdrop-blur-sm">
                YouTube HD Audio
              </span>
            </div>
          </div>

          {/* Song Details */}
          <div>
            <h4 className="font-extrabold text-base text-white leading-snug line-clamp-2">
              {status?.current?.title || 'Şarkı seçilmedi'}
            </h4>
            <p className="text-xs font-bold text-gray-400 mt-1">
              {status?.current?.channel || 'Midnight Engine'}
            </p>
          </div>

          {/* Audio Engine Spec Card */}
          <div className="glass-panel-subtle rounded-xl p-3 flex flex-col gap-2 border border-white/5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Yayın Bilgisi</span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white/[0.03] p-2 rounded-lg">
                <p className="text-[10px] text-gray-500 font-bold">SES KALİTESİ</p>
                <p className="font-bold text-gray-200">48kHz / Opus</p>
              </div>
              <div className="bg-white/[0.03] p-2 rounded-lg">
                <p className="text-[10px] text-gray-500 font-bold">SES SEVİYESİ</p>
                <p className="font-bold text-blurple-light">%{status?.volume ?? 100}</p>
              </div>
            </div>
          </div>

          {/* Spicy Lyrics Action Card */}
          <button
            onClick={() => setIsLyricsOpen(!isLyricsOpen)}
            disabled={!status?.current}
            className={`w-full p-3 rounded-xl flex items-center justify-between transition-all border text-xs font-bold disabled:opacity-40 group ${
              isLyricsOpen
                ? 'bg-gradient-to-r from-orange-500/20 to-rose-500/20 border-orange-500/40 text-orange-300 shadow-lg shadow-orange-500/10'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/5 text-gray-300 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-base group-hover:scale-110 transition-transform">🌶️</span>
              <div className="text-left">
                <p className="font-extrabold">{isLyricsOpen ? 'Şarkı Sözleri Açık' : 'Spicy Lyrics Sözleri'}</p>
                <p className="text-[10px] text-gray-400 font-semibold">
                  {lyricsLoading ? 'Yükleniyor...' : lyricsData ? 'Eşzamanlı Hazır' : 'Sözleri Görüntüle'}
                </p>
              </div>
            </div>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
              isLyricsOpen
                ? 'bg-orange-500 text-white'
                : 'bg-white/[0.08] text-gray-300'
            }`}>
              {isLyricsOpen ? 'Açık' : 'Aç'}
            </span>
          </button>

          {/* Up Next Card */}
          <div className="mt-auto pt-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
              Sıradaki Parça
            </span>
            {queueList && queueList[0] ? (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.04] border border-white/5">
                <img
                  src={queueList[0].thumbnail || 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=100'}
                  alt=""
                  className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">{queueList[0].title}</p>
                  <p className="text-[11px] text-gray-400 truncate">{queueList[0].channel || queueList[0].uploader || 'YouTube'}</p>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 text-center text-xs text-gray-500">
                Sırada başka şarkı yok.
              </div>
            )}
          </div>

        </aside>

      </div>

      {/* ======================================================== */}
      {/* 4. BOTTOM PERSISTENT PLAYER BAR (AUTHENTIC SPOTIFY STYLE) */}
      {/* ======================================================== */}
      <footer className="h-24 px-6 bg-[#0c0f18]/95 backdrop-blur-2xl border-t border-white/[0.08] flex items-center justify-between z-30 shadow-[0_-10px_35px_rgba(0,0,0,0.6)] relative select-none">
        
        {/* Left Track Info */}
        <div className="flex items-center gap-3.5 w-[30%] min-w-[220px]">
          {status?.current ? (
            <>
              <div className="relative group h-14 w-14 rounded-xl overflow-hidden shadow-lg border border-white/10 flex-shrink-0 bg-midnight-950">
                <img
                  src={status.current.thumbnail}
                  alt={status.current.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-white truncate hover:underline cursor-pointer tracking-tight">
                  {status.current.title}
                </p>
                <p className="text-xs font-semibold text-gray-400 truncate hover:text-gray-200 transition-colors mt-0.5">
                  {status.current.channel}
                </p>
              </div>
              <button
                className="p-2 text-gray-400 hover:text-rose-400 hover:scale-110 active:scale-95 transition-all flex-shrink-0"
                title="Beğen"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-white/[0.04] border border-white/5 flex items-center justify-center text-gray-500 shadow-inner">
                <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
              </div>
              <div>
                <p className="text-xs font-extrabold text-gray-300">Sırada Müzik Yok</p>
                <p className="text-[11px] font-semibold text-gray-500">Arama yaparak şarkı ekleyin</p>
              </div>
            </div>
          )}
        </div>

        {/* Center Playback Controls & Precision Scrub Bar */}
        <div className="flex flex-col items-center gap-1.5 w-[40%] max-w-2xl">
          
          {/* Main Spotify Controls Row */}
          <div className="flex items-center gap-4">
            
            {/* Shuffle */}
            <button
              onClick={() => handleAction('shuffle')}
              title="Karıştır"
              className="text-gray-400 hover:text-white transition-all p-2 hover:scale-110 active:scale-95"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/>
              </svg>
            </button>

            {/* Jump Back 10s */}
            <button
              onClick={() => {
                const target = Math.max(0, Math.floor((localProgress - 10000) / 1000));
                handleAction('seek', { seconds: target });
              }}
              title="-10 Saniye Sar"
              className="relative text-gray-400 hover:text-white transition-all p-1.5 hover:scale-110 active:scale-95 flex items-center justify-center group"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0019 16V8a1 1 0 00-1.6-.8l-5.334 4zM4.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0011 16V8a1 1 0 00-1.6-.8l-5.334 4z" />
              </svg>
              <span className="absolute -bottom-2 text-[8px] font-black text-gray-400 group-hover:text-white">10</span>
            </button>

            {/* Iconic Big Play/Pause Button */}
            <button
              onClick={() => handleAction(status?.isPaused ? 'resume' : 'pause')}
              disabled={!status?.current}
              className="h-11 w-11 rounded-full bg-white hover:bg-gray-100 text-black flex items-center justify-center shadow-xl shadow-white/20 transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100 mx-1"
              title={status?.isPaused ? 'Oynat' : 'Duraklat'}
            >
              {status?.isPaused || !status?.current ? (
                <svg className="w-5 h-5 translate-x-0.5 fill-black" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 fill-black" viewBox="0 0 24 24">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                </svg>
              )}
            </button>

            {/* Skip / Next */}
            <button
              onClick={() => handleAction('skip')}
              disabled={!status?.current}
              title="Sonraki Parçaya Geç"
              className="text-gray-400 hover:text-white transition-all p-2 hover:scale-110 active:scale-95 disabled:opacity-40"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>

            {/* Jump Forward 10s */}
            <button
              onClick={() => {
                const target = Math.floor((localProgress + 10000) / 1000);
                handleAction('seek', { seconds: target });
              }}
              title="+10 Saniye İleri Sar"
              className="relative text-gray-400 hover:text-white transition-all p-1.5 hover:scale-110 active:scale-95 flex items-center justify-center group"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.934 12.8a1 1 0 000-1.6l-5.334-4A1 1 0 005 8v8a1 1 0 001.6.8l5.334-4zM19.934 12.8a1 1 0 000-1.6l-5.334-4A1 1 0 0013 8v8a1 1 0 001.6.8l5.334-4z" />
              </svg>
              <span className="absolute -bottom-2 text-[8px] font-black text-gray-400 group-hover:text-white">10</span>
            </button>

            {/* Loop Toggle */}
            <button
              onClick={() => handleAction('loop', {
                mode: status?.loopMode === 'off' ? 'queue' : status?.loopMode === 'queue' ? 'track' : 'off'
              })}
              title={`Döngü Modu: ${status?.loopMode || 'Kapalı'}`}
              className={`p-2 transition-all relative hover:scale-110 active:scale-95 ${
                status?.loopMode && status.loopMode !== 'off'
                  ? 'text-blurple-light'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/>
              </svg>
              {status?.loopMode === 'track' && (
                <span className="absolute top-1 right-1 h-3 w-3 bg-blurple text-[8px] font-black text-white rounded-full flex items-center justify-center">
                  1
                </span>
              )}
              {status?.loopMode === 'queue' && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 h-1 w-1 bg-blurple rounded-full"></span>
              )}
            </button>

          </div>

          {/* Interactive Click-to-Seek Progress Bar */}
          <div className="flex items-center gap-3 w-full max-w-xl">
            <span className="text-xs font-mono font-bold text-gray-400 w-10 text-right select-none">
              {formatDuration(localProgress)}
            </span>

            <div
              ref={progressBarRef}
              onClick={handleProgressClick}
              onMouseMove={handleProgressMouseMove}
              onMouseLeave={() => setHoverSeekSec(null)}
              className="relative flex-1 h-4 flex items-center cursor-pointer group py-1"
            >
              {/* Tooltip on hover */}
              {hoverSeekSec !== null && (
                <div
                  className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-md bg-midnight-800 text-[10px] font-mono font-bold text-white border border-white/10 shadow-xl pointer-events-none"
                  style={{
                    left: `${Math.min(100, Math.max(0, (hoverSeekSec / (currentDurationMs || 1)) * 100))}%`
                  }}
                >
                  {formatDuration(hoverSeekSec)}
                </div>
              )}

              {/* Background Track */}
              <div className="w-full h-1 bg-white/20 rounded-full group-hover:h-1.5 transition-all duration-150 overflow-hidden">
                {/* Filled Bar */}
                <div
                  className="h-full bg-white group-hover:bg-blurple-light rounded-full transition-all duration-75"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* Scrubber Knob */}
              <div
                className="absolute h-3 w-3 rounded-full bg-white shadow-md shadow-black/80 opacity-0 group-hover:opacity-100 transition-opacity -translate-x-1/2 pointer-events-none"
                style={{ left: `${progressPercent}%` }}
              />
            </div>

            <span className="text-xs font-mono font-bold text-gray-400 w-10 select-none">
              {status?.current?.duration || '0:00'}
            </span>
          </div>

        </div>

        {/* Right Volume & Tools */}
        <div className="flex items-center justify-end gap-3.5 w-[30%] min-w-[220px]">
          
          {/* Lyrics Toggle Button (Spicy Lyrics) */}
          <button
            onClick={() => setIsLyricsOpen(!isLyricsOpen)}
            disabled={!status?.current}
            title={isLyricsOpen ? 'Şarkı Sözlerini Kapat' : 'Şarkı Sözlerini Aç (Spicy Lyrics)'}
            className={`p-2 rounded-xl transition-all relative hover:scale-110 active:scale-95 disabled:opacity-40 ${
              isLyricsOpen
                ? 'text-amber-400 bg-amber-500/15 border border-amber-500/30 shadow-md shadow-amber-500/10'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            {lyricsData && (
              <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </span>
            )}
          </button>

          {/* Mute / Unmute Button */}
          <button
            onClick={() => handleAction('volume', { volume: (status?.volume || 100) > 0 ? 0 : 80 })}
            className="text-gray-400 hover:text-white transition-all p-1.5 hover:scale-110 active:scale-95"
            title="Sesi Kapat / Aç"
          >
            {(status?.volume || 100) === 0 ? (
              <svg className="w-5 h-5 text-rose-400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>
              </svg>
            ) : (status?.volume || 100) < 50 ? (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M7 9v6h4l5 5V4L11 9H7z"/>
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            )}
          </button>

          {/* Volume Slider Track */}
          <div className="w-28 flex items-center group">
            <input
              type="range"
              min="0"
              max="150"
              value={status?.volume ?? 100}
              onChange={(e) => {
                const vol = parseInt(e.target.value);
                handleAction('volume', { volume: vol });
              }}
              className="w-full accent-blurple"
            />
          </div>

          <span className="text-xs font-mono font-bold text-gray-400 w-9 text-right">
            %{status?.volume ?? 100}
          </span>

        </div>

      </footer>

      {/* Spicy Lyrics API Key Settings Modal */}
      {showLyricsApiKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6 border border-white/10 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🌶️</span>
                <h3 className="text-base font-extrabold text-white">Spicy Lyrics API Ayarları</h3>
              </div>
              <button
                onClick={() => setShowLyricsApiKeyModal(false)}
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/[0.06] transition-colors"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-300 mt-3 leading-relaxed">
              Spicy Lyrics, Spotify ve müzik parçaları için kelime ve hece düzeyinde ultra hassas karaoke tipi senkronize şarkı sözü sunar.
            </p>

            <div className="mt-4">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
                Spicy Lyrics Bearer API Anahtarı
              </label>
              <input
                type="text"
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                placeholder="sl_sk_... veya api token"
                className="w-full h-11 px-3.5 rounded-xl bg-white/[0.06] border border-white/10 focus:border-blurple focus:ring-2 focus:ring-blurple/30 text-xs font-mono text-white outline-none"
              />
              <p className="text-[10px] text-gray-400 mt-2 leading-relaxed">
                Henüz anahtarınız yoksa{' '}
                <a
                  href="https://developers.spicylyrics.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 hover:underline font-bold"
                >
                  developers.spicylyrics.org
                </a>{' '}
                üzerinden oluşturabilirsiniz. Anahtar girilmediğinde açık kaynak senkronize LRCLIB servisi otomatik çalışır.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t border-white/[0.08]">
              {spicyApiKey && (
                <button
                  onClick={() => {
                    localStorage.removeItem('SPICY_LYRICS_API_KEY');
                    setSpicyApiKey('');
                    setTempApiKey('');
                    setShowLyricsApiKeyModal(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-bold transition-all border border-rose-500/20"
                >
                  Anahtarı Sil
                </button>
              )}
              <button
                onClick={() => setShowLyricsApiKeyModal(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-bold text-gray-300 transition-all"
              >
                İptal
              </button>
              <button
                onClick={() => {
                  const trimmed = tempApiKey.trim();
                  if (trimmed) {
                    localStorage.setItem('SPICY_LYRICS_API_KEY', trimmed);
                    setSpicyApiKey(trimmed);
                  } else {
                    localStorage.removeItem('SPICY_LYRICS_API_KEY');
                    setSpicyApiKey('');
                  }
                  setShowLyricsApiKeyModal(false);
                }}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-xs font-bold text-white shadow-lg shadow-orange-500/20 active:scale-95 transition-all"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
