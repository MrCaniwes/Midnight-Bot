'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Shield,
  Search,
  ExternalLink,
  Users,
  ArrowRight,
  Server,
  Music2,
  RefreshCw,
  LogOut,
} from 'lucide-react';

export default function DashboardServerSelectionPage() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Guilds state
  const [guilds, setGuilds] = useState([]);
  const [loadingGuilds, setLoadingGuilds] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const BOT_INVITE_URL =
    'https://discord.com/oauth2/authorize?client_id=1358954913887031338&permissions=8&scope=bot%20applications.commands';

  // 1. Auth Check
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          fetchGuilds();
        } else {
          window.location.href = '/login?redirect=/dashboard';
        }
      } catch (err) {
        console.error('Kullanıcı oturum hatası:', err);
        window.location.href = '/login?redirect=/dashboard';
      } finally {
        setAuthLoading(false);
      }
    }
    checkAuth();
  }, []);

  // 2. Fetch Guilds from Bot
  const fetchGuilds = async () => {
    setLoadingGuilds(true);
    try {
      const res = await fetch('/api/guilds');
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login?redirect=/dashboard';
          return;
        }
        throw new Error('Sunucu listesi alınamadı');
      }
      const data = await res.json();
      if (data.guilds) {
        setGuilds(data.guilds);
      }
    } catch (err) {
      console.error('Sunucular çekilemedi:', err);
    } finally {
      setLoadingGuilds(false);
    }
  };

  const filteredGuilds = guilds.filter((g) =>
    (g.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const avatarUrl = user?.avatar
    ? user.avatar.startsWith('http')
      ? user.avatar
      : `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
    : null;

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#111113] border border-white/[0.08] flex items-center justify-center text-zinc-300">
            <RefreshCw className="w-5 h-5 animate-spin" />
          </div>
          <p className="text-xs font-medium text-zinc-400">
            Oturum doğrulanıyor, lütfen bekleyin...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col selection:bg-white selection:text-zinc-950">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 w-full border-b border-white/[0.08] bg-[#09090b]/85 backdrop-blur-xl">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-[#111113] border border-white/[0.08] group-hover:border-white/20 flex items-center justify-center transition-colors">
              <img src="/logo.svg" alt="Midnight Bot" className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm tracking-wide text-white">
                  MIDNIGHT BOT
                </span>
                <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-[#161618] text-zinc-300 border border-white/[0.08]">
                  Panel
                </span>
              </div>
              <p className="text-[12px] text-zinc-500">
                Yönetim &amp; Kontrol Merkezi
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] text-zinc-200 text-xs font-medium border border-white/[0.08] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              <span>Botu Davet Et</span>
            </a>

            {user && (
              <div className="flex items-center gap-2.5 pl-3 border-l border-white/[0.08]">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt=""
                    className="w-7 h-7 rounded-full border border-white/[0.15] object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextElementSibling) {
                        e.currentTarget.nextElementSibling.style.display =
                          'flex';
                      }
                    }}
                  />
                ) : null}
                <div
                  className={`w-7 h-7 rounded-full bg-[#161618] border border-white/[0.08] text-zinc-200 items-center justify-center text-xs font-semibold ${
                    avatarUrl ? 'hidden' : 'flex'
                  }`}
                >
                  {(user.global_name || user.username || 'U')[0]}
                </div>
                <span className="hidden md:inline text-xs font-medium text-zinc-200 max-w-[140px] truncate">
                  {user.global_name || user.username}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
                    window.location.href = '/login';
                  }}
                  title="Çıkış Yap"
                  className="p-1.5 rounded-lg bg-[#18181b] hover:bg-rose-500/15 hover:text-rose-400 text-zinc-400 border border-white/[0.08] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-6 py-8 animate-fadeIn">
        {/* Header Hero */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-7">
          <div>
            <span className="inline-block text-[12px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
              YÖNETİM PANELİ
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Sunucu Seçimi
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-xl">
              Yönetmek istediğiniz Discord sunucusunu seçin. Sunucuya ait
              modülleri, otorolü ve diğer sistemleri bağımsız olarak
              yapılandırabilirsiniz.
            </p>
          </div>

          {/* Search & Refresh */}
          <div className="flex items-center gap-2.5">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input aria-label="Sunucu adı ile ara..."
                type="text"
                placeholder="Sunucu adı ile ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#111113] border border-white/[0.08] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
              />
            </div>
            <button
              type="button"
              onClick={fetchGuilds}
              title="Yenile"
              className="p-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${loadingGuilds ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Guilds List Grid */}
        {loadingGuilds ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-44 rounded-xl bg-[#111113] border border-white/[0.08] p-5 animate-pulse flex flex-col justify-between"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#161618]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-3/4 bg-[#161618] rounded" />
                    <div className="h-3 w-1/2 bg-[#161618] rounded" />
                  </div>
                </div>
                <div className="h-8 w-full bg-[#161618] rounded-lg" />
              </div>
            ))}
          </div>
        ) : filteredGuilds.length === 0 ? (
          <div className="p-12 text-center rounded-xl bg-[#111113] border border-dashed border-white/[0.12]">
            <Server className="w-8 h-8 text-zinc-500 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-zinc-200">
              Sunucu Bulunamadı
            </h3>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
              {searchQuery
                ? `"${searchQuery}" aramasına uygun sunucu bulunamadı.`
                : 'Bot şu anda hiçbir sunucuda bulunmuyor veya yetkili sunucu tespit edilemedi.'}
            </p>
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 mt-5 px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Botu Sunucuna Ekle</span>
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGuilds.map((guild) => {
              const initials = guild.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <Link
                  key={guild.id}
                  href={`/dashboard/${guild.id}`}
                  className="group flex flex-col justify-between p-5 rounded-xl bg-[#111113] border border-white/[0.08] hover:border-white/[0.18] transition-colors"
                >
                  {/* Top: Icon + Info */}
                  <div className="flex items-start gap-3.5 mb-4">
                    {guild.icon ? (
                      <img
                        src={
                          guild.icon.startsWith('http')
                            ? guild.icon
                            : `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=128`
                        }
                        alt=""
                        className="w-12 h-12 rounded-xl object-cover border border-white/[0.08] shrink-0"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          if (e.currentTarget.nextElementSibling) {
                            e.currentTarget.nextElementSibling.style.display =
                              'flex';
                          }
                        }}
                      />
                    ) : null}
                    <div
                      className={`w-12 h-12 rounded-xl bg-[#161618] border border-white/[0.08] text-zinc-200 font-semibold text-sm tracking-wider shrink-0 ${
                        guild.icon ? 'hidden' : 'flex'
                      } items-center justify-center`}
                    >
                      {initials}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm text-zinc-100 truncate group-hover:text-white transition-colors">
                        {guild.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1 text-xs text-zinc-400">
                        <span className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-zinc-500" />
                          <span className="font-mono text-[12px]">
                            {guild.memberCount?.toLocaleString?.('tr-TR') ||
                              guild.memberCount ||
                              '0'}{' '}
                            üye
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Middle Status Indicator */}
                  <div className="flex items-center gap-2 mb-4">
                    {guild.isPlaying ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[12px] font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <Music2 className="w-3 h-3" />
                        <span className="truncate max-w-[180px]">
                          {guild.currentTrack || 'Müzik Çalıyor'}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#161618] border border-white/[0.06] text-zinc-400 text-[12px] font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>Bot Çevrimiçi</span>
                      </span>
                    )}
                  </div>

                  {/* Bottom: Action Row */}
                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-medium text-zinc-300 group-hover:text-white transition-colors">
                    <span>Sistemleri Yönet</span>
                    <div className="w-7 h-7 rounded-lg bg-[#161618] border border-white/[0.06] group-hover:bg-white group-hover:text-zinc-950 flex items-center justify-center transition-colors">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </Link>
              );
            })}

            {/* Invite New Server Card */}
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center justify-center p-5 rounded-xl border border-dashed border-white/[0.12] hover:border-white/25 bg-[#111113]/50 hover:bg-[#111113] text-zinc-400 hover:text-zinc-200 transition-colors group min-h-[176px]"
            >
              <div className="w-10 h-10 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-zinc-300 mb-2.5">
                <ExternalLink className="w-4 h-4" />
              </div>
              <span className="font-semibold text-xs text-zinc-200">
                Farklı Sunucuya Ekle
              </span>
              <span className="text-[12px] text-zinc-500 text-center mt-1">
                Midnight Bot&apos;u başka bir sunucuya davet edin
              </span>
            </a>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] bg-[#09090b] py-6 px-6 text-center text-[12px] text-zinc-500">
        © 2026 Midnight Bot • Güçlü, Hızlı ve Modüler Discord Bot Altyapısı
      </footer>
    </div>
  );
}
