'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Music,
  Play,
  ExternalLink,
  ShieldCheck,
  Terminal,
  ArrowRight,
  Headphones,
  Zap,
  Mic,
  Share2,
  Coins,
  LifeBuoy,
  LayoutDashboard,
  Bot,
} from 'lucide-react';

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [activeFeatureTab, setActiveFeatureTab] = useState('ai'); // 'ai' | 'music' | 'tempvoice' | 'invites'

  const BOT_INVITE_URL =
    'https://discord.com/oauth2/authorize?client_id=1358954913887031338&permissions=8&scope=bot%20applications.commands';

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
        }
      } catch (err) {}
    }
    checkAuth();
  }, []);

  const features = [
    {
      icon: Bot,
      title: 'Yapay Zeka (AI Sohbet)',
      desc: 'Gemini & Groq motorları ile akıllı diyalog, sunucu hafızası ve kanala duyarlı doğal Türkçe sohbet.',
    },
    {
      icon: Headphones,
      title: 'Canlı Web Player',
      desc: 'Spotify tarzı web oynatıcı, arama yapma, ses kuyruğu ve tıkla-sar özelliğiyle gecikmesiz müzik deneyimi.',
    },
    {
      icon: Mic,
      title: 'Özel Ses Odaları (JTC)',
      desc: 'Katılınca oda açma, kanal içi butonlu kontrol paneli (Kilitle, Gizle, Limit, İsim) ve otomatik silinme.',
    },
    {
      icon: Share2,
      title: 'Davet Takip & Ödüller',
      desc: 'Sahte hesap filtresi, ayrılan takibi, liderlik tablosu ve davet hedeflerine otomatik rol ödülleri.',
    },
    {
      icon: Zap,
      title: 'Seviye & XP Sistemi',
      desc: 'Mesaj ve ses kanallarında geçirilen süreye göre XP kazanımı, seviye atlama kartları ve liderlik listesi.',
    },
    {
      icon: Coins,
      title: 'Ekonomi & Mağaza',
      desc: 'Günlük maaş, meslekler, yüzükler, yatırımlar, rulet, blackjack ve satın alınabilir sunucu rolleri.',
    },
    {
      icon: ShieldCheck,
      title: 'Anti-Raid & Koruma',
      desc: 'Spam, küfür, reklam koruması, kanal/rol silme limitleri, karantina rolü ve honeypot bot tuzağı.',
    },
    {
      icon: LifeBuoy,
      title: 'Destek (Ticket) & Otorol',
      desc: 'Butonlu bilet açma, HTML transkript kaydı, yeni üyelere otomatik rol atama ve butonlu rol dağıtımı.',
    },
  ];

  const commands = [
    {
      cmd: '/ai [mesaj]',
      desc: 'Yapay zeka motoruyla kanalda anında akıllı sohbet başlatır.',
    },
    {
      cmd: '/oynat [şarkı]',
      desc: 'Gecikmesiz yüksek ses kalitesinde müzik yayını açar.',
    },
    {
      cmd: '/ozel-oda otomatik-kur',
      desc: 'Kategori ve "Oda Oluştur" kanalını tek tıkla kurar.',
    },
    {
      cmd: '/davet istatistik',
      desc: 'Kullanıcının toplam, normal, sahte ve bonus davet karnesi.',
    },
    {
      cmd: '/seviye',
      desc: 'Metin ve ses kanalı XP durumunu ve sıralamayı gösterir.',
    },
    {
      cmd: '/gunluk & /bakiye',
      desc: 'Günlük ekonomi maaşını toplar ve cüzdanı listeler.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col justify-between selection:bg-white selection:text-zinc-950 overflow-x-hidden">
      {/* Navbar */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-[#09090b]/85 border-b border-white/[0.08]">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-[#111113] border border-white/[0.08] flex items-center justify-center group-hover:border-white/20 transition-colors">
              <img src="/logo.svg" alt="Midnight Bot" className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm tracking-wider text-white">
                  MIDNIGHT
                </span>
                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-[#161618] text-zinc-300 border border-white/[0.08]">
                  PRO
                </span>
              </div>
              <p className="text-[11px] text-zinc-500">
                Yeni Nesil Discord Paneli
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-400">
            <a href="#features" className="hover:text-white transition-colors">
              Özellikler
            </a>
            <a href="#dashboard" className="hover:text-white transition-colors">
              Panel Önizlemesi
            </a>
            <a href="#commands" className="hover:text-white transition-colors">
              Komutlar
            </a>
            <Link
              href="/player"
              className="hover:text-white transition-colors flex items-center gap-1.5"
            >
              <Music className="w-3.5 h-3.5 text-zinc-400" />
              <span>Web Player</span>
            </Link>
            <Link
              href="/dashboard"
              className="hover:text-white transition-colors flex items-center gap-1.5"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-zinc-400" />
              <span>Yönetim Paneli</span>
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-200 bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              <span>Botu Davet Et</span>
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="flex items-center gap-2 bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
              >
                <img
                  src={user.avatar}
                  alt=""
                  className="w-4 h-4 rounded-full object-cover border border-black/15"
                />
                <span>Panele Git ({user.username})</span>
              </Link>
            ) : (
              <Link
                href="/dashboard"
                className="flex items-center gap-1.5 bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Giriş Yap &amp; Yönet</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1400px] mx-auto px-6 pt-14 sm:pt-20 pb-20 text-center flex flex-col items-center flex-1 w-full">
        {/* Status Pill */}
        <div className="inline-flex items-center gap-2 bg-[#111113] border border-white/[0.08] px-3.5 py-1.5 rounded-full text-xs text-zinc-300 mb-7">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="font-medium text-zinc-200">
            Yapay Zeka (AI), Web Player &amp; JTC Ses Odaları
          </span>
          <span className="text-zinc-600">•</span>
          <span className="font-mono text-[11px] text-emerald-400">
            Yayında
          </span>
        </div>

        {/* Hero Heading */}
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-white tracking-tight leading-[1.1] max-w-4xl mb-5">
          Sunucunuz İçin En Güçlü <br />
          <span className="text-zinc-400">
            Yapay Zeka, Müzik &amp; Yönetim Botu
          </span>
        </h1>

        <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mb-9 leading-relaxed">
          Midnight; Gemini &amp; Groq motorlu akıllı yapay zeka asistanı, Spotify
          akıcılığında canlı Web Player&apos;ı, tek tıkla açılan geçici ses
          odaları, sahte hesap filtreli davet takibi, seviye &amp; ekonomi
          sistemleriyle sunucunuzu tek bir modern web panelinden yönetmenizi
          sağlar.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-14">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 bg-white hover:bg-zinc-200 text-zinc-950 px-6 py-3 rounded-xl font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Yönetim Paneline Git</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href="/player"
            className="flex items-center gap-2 bg-[#18181b] hover:bg-[#222226] text-zinc-100 border border-white/[0.08] px-6 py-3 rounded-xl font-medium text-xs sm:text-sm transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Web Player&apos;ı Başlat</span>
          </Link>

          <a
            href={BOT_INVITE_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] px-6 py-3 rounded-xl font-medium text-xs sm:text-sm transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
            <span>Botu Sunucuna Ekle</span>
          </a>
        </div>

        {/* 4-Column Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 w-full max-w-4xl rounded-xl bg-[#111113] border border-white/[0.08] divide-y md:divide-y-0 md:divide-x divide-white/[0.06] mb-20">
          <div className="p-5 text-center">
            <div className="text-2xl sm:text-3xl font-semibold font-mono text-white tracking-tight">
              15+
            </div>
            <div className="text-xs font-medium text-zinc-200 mt-1">
              Gelişmiş Modül
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              AI, JTC, Seviye, Davet...
            </div>
          </div>

          <div className="p-5 text-center">
            <div className="text-2xl sm:text-3xl font-semibold font-mono text-white tracking-tight">
              0 ms
            </div>
            <div className="text-xs font-medium text-emerald-400 mt-1">
              Canlı Web Player
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Gecikmesiz Spotify akıcılığı
            </div>
          </div>

          <div className="p-5 text-center">
            <div className="text-2xl sm:text-3xl font-semibold font-mono text-white tracking-tight">
              %99.9
            </div>
            <div className="text-xs font-medium text-zinc-200 mt-1">
              Kesintisiz Uptime
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              PostgreSQL veri güvencesi
            </div>
          </div>

          <div className="p-5 text-center">
            <div className="text-2xl sm:text-3xl font-semibold font-mono text-white tracking-tight">
              100+
            </div>
            <div className="text-xs font-medium text-zinc-200 mt-1">
              Slash Komutu
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Discord v14 uyumlu
            </div>
          </div>
        </div>

        {/* Interactive Dashboard Showcase */}
        <section id="dashboard" className="w-full max-w-5xl mb-24 text-left">
          <div className="text-center mb-8 space-y-2">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Canlı Dashboard Deneyimi
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Tüm Sunucu Ayarları Tek Ekranda
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl mx-auto">
              Karmaşık komut listeleriyle uğraşmayın. Sezgisel 2 sütunlu
              Midnight arayüzü ile tüm sistemleri anlık önizleyin.
            </p>
          </div>

          {/* Mockup Window */}
          <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-zinc-700 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-zinc-700 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-zinc-700 inline-block" />
                <span className="text-xs font-mono text-zinc-400 ml-2">
                  midnight-bot.dashboard.local
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-[11px] font-mono text-emerald-400">
                  PostgreSQL Bağlı • Bot Aktif
                </span>
              </div>
            </div>

            {/* 4-Tab Monochrome Pill Bar */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#161618] border border-white/[0.06]">
              {[
                { id: 'ai', label: 'Yapay Zeka (AI Asistan)', icon: Bot },
                { id: 'music', label: 'Web Player & Müzik', icon: Music },
                { id: 'tempvoice', label: 'Özel Ses Odası (JTC)', icon: Mic },
                { id: 'invites', label: 'Davet Takip Sistemi', icon: Share2 },
              ].map((tab) => {
                const isActive = activeFeatureTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFeatureTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#222226] text-white border border-white/[0.08]'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    <tab.icon className="w-3.5 h-3.5 text-zinc-400" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab 1: AI */}
            {activeFeatureTab === 'ai' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center animate-fadeIn">
                <div className="md:col-span-7 space-y-3">
                  <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-100 flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Gemini &amp; Groq Çoklu Model Motoru</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                        Hafıza Aktif
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Kullanıcıları hatırlar, sunucunuza özel bir kişilik takınır
                      ve metin kanallarında etiketlendiğinde akıcı Türkçe
                      sohbet eder.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                      <span className="text-zinc-500 block text-[11px]">
                        Aktif AI Motoru
                      </span>
                      <span className="font-mono font-medium text-zinc-200">
                        Gemini Flash / Groq Llama
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                      <span className="text-zinc-500 block text-[11px]">
                        Akıllı Eylem Tetikleme
                      </span>
                      <span className="font-medium text-emerald-400">
                        Yetkili İşlemleri &amp; Müzik
                      </span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-5 p-4 rounded-xl bg-[#1c1d22] border border-white/[0.06] text-xs space-y-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-zinc-800 border border-white/[0.08] flex items-center justify-center text-[10px] font-semibold text-zinc-200 shrink-0">
                      U
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-200 text-[11px]">
                        Üye
                      </span>
                      <p className="text-zinc-400 text-[11px] mt-0.5">
                        @Midnight bana sunucunun en popüler ses odasını söyler
                        misin?
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-zinc-700 border border-white/[0.1] flex items-center justify-center text-[10px] font-semibold text-white shrink-0">
                      M
                    </div>
                    <div className="flex-1 bg-[#161618] p-2.5 rounded-lg border border-white/[0.06]">
                      <span className="font-semibold text-zinc-100 text-[11px]">
                        Midnight AI
                      </span>
                      <p className="text-zinc-300 text-[11px] mt-0.5 leading-relaxed">
                        Şu anda <strong>🎮・Valorant Dereceli</strong> odasında
                        4 arkadaşın bulunuyor! Odaya katılıp sohbete dahil
                        olabilirsin.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Music */}
            {activeFeatureTab === 'music' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center animate-fadeIn">
                <div className="md:col-span-7 space-y-3">
                  <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-100 flex items-center gap-2">
                        <Headphones className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Canlı Web Player &amp; Senkronizasyon</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#111113] text-zinc-300 border border-white/[0.06]">
                        Oto-Oda Algılama
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Discord hesabınızla oturum açtığınızda bot hangi ses
                      kanalında olduğunuzu anında algılar. Web arayüzünden şarkıyı
                      arayın, ilerleme çubuğundan sarın ve ses düzeyini kontrol
                      edin.
                    </p>
                  </div>
                  <Link
                    href="/player"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Web Player&apos;ı Canlı Aç</span>
                  </Link>
                </div>

                <div className="md:col-span-5 p-4 rounded-xl bg-[#1c1d22] border border-white/[0.06] text-xs space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-lg bg-[#161618] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0">
                      <Music className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-zinc-100 truncate text-xs">
                        Gece Mavisi - Can Bonomo
                      </h4>
                      <p className="text-[11px] text-zinc-400">
                        Çalan Kanal: 🔊 Sohbet Odası 1
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="w-full bg-[#111113] rounded-full h-1.5 overflow-hidden border border-white/[0.06]">
                      <div className="bg-emerald-500 h-full rounded-full w-2/3" />
                    </div>
                    <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
                      <span>02:14</span>
                      <span>03:45</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Temp Voice */}
            {activeFeatureTab === 'tempvoice' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center animate-fadeIn">
                <div className="md:col-span-7 space-y-3">
                  <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-100 flex items-center gap-2">
                        <Mic className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Kanal Kirliliğine Son: Join to Create</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                        Otomatik Temizlik
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Üye &quot;Oda Oluştur&quot; ses kanalına tıkladığında bot
                      anında özel ses odasını açar. Kanal içi metin sohbetine
                      interaktif butonlu yönetim paneli gönderir; boşalınca
                      otomatik silinir.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
                    <span className="px-2.5 py-1 rounded-md bg-[#161618] border border-white/[0.06] text-zinc-300">
                      🔒 Kilitle / Aç
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-[#161618] border border-white/[0.06] text-zinc-300">
                      👁️ Gizle / Göster
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-[#161618] border border-white/[0.06] text-zinc-300">
                      👥 Kişi Limiti
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-[#161618] border border-white/[0.06] text-zinc-300">
                      ✏️ İsim Değiştir
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-[#161618] border border-white/[0.06] text-zinc-300">
                      👢 Odadan At
                    </span>
                  </div>
                </div>

                <div className="md:col-span-5 p-4 rounded-xl bg-[#1c1d22] border border-white/[0.06] text-xs space-y-2.5">
                  <div className="font-semibold text-zinc-100 text-xs pb-2 border-b border-white/[0.06] flex items-center justify-between">
                    <span>🔊 Ahmet&apos;in Odası (2/5)</span>
                    <span className="text-emerald-400 text-[10px] font-mono">
                      Kanal İçi Panel
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="p-2 rounded-lg bg-[#161618] border border-white/[0.06] text-center font-medium text-[11px] text-zinc-200">
                      🔒 Kilitle
                    </div>
                    <div className="p-2 rounded-lg bg-[#161618] border border-white/[0.06] text-center font-medium text-[11px] text-zinc-200">
                      👥 Kişi Limiti
                    </div>
                    <div className="p-2 rounded-lg bg-[#161618] border border-white/[0.06] text-center font-medium text-[11px] text-zinc-200">
                      ✏️ İsim Değiştir
                    </div>
                    <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-center font-medium text-[11px]">
                      👢 Odadan At
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: Invites */}
            {activeFeatureTab === 'invites' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center animate-fadeIn">
                <div className="md:col-span-7 space-y-3">
                  <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-100 flex items-center gap-2">
                        <Share2 className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Sahte Hesap Korumalı Davet Takibi</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#111113] text-zinc-300 border border-white/[0.06]">
                        Rol Hediyeleri
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Yeni katılan üyeyi kimin davet ettiğini tespit eder. 7
                      günden yeni sahte hesapları filtreler, ayrılanları düşer
                      ve hedeflere ulaşanlara otomatik rol verir.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] text-xs flex flex-wrap items-center justify-between gap-2">
                    <span className="text-zinc-500">Davet Formülü</span>
                    <span className="font-mono text-zinc-200">
                      Net = Normal + Bonus - Ayrılan - Sahte
                    </span>
                  </div>
                </div>

                <div className="md:col-span-5 p-4 rounded-xl bg-[#1c1d22] border border-white/[0.06] text-xs">
                  <div className="rounded-lg bg-[#161618] p-3 text-xs border border-white/[0.06] border-l-2 border-l-emerald-500 space-y-1">
                    <h5 className="font-semibold text-zinc-100 text-xs">
                      📥 Yeni Üye Katıldı!
                    </h5>
                    <p className="text-zinc-300 text-[11px]">
                      @Can sunucumuza katıldı! Davet eden: @Burak (
                      <strong>12</strong> geçerli davet)
                    </p>
                    <span className="text-[10px] text-emerald-400 font-medium block pt-1">
                      🎉 10 Davet Ödülü: @Gümüş Davetçi rolü verildi!
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 8-Grid Feature Showcase */}
        <section id="features" className="w-full max-w-6xl text-left mb-24">
          <div className="text-center mb-10 space-y-2">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Modüler Sistemler
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              Her Şey Tek Bir Botta
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl mx-auto">
              10 farklı bot ekleyip sunucunuzu yormayın. Midnight tüm
              moderasyon, eğlence ve otomasyon ihtiyaçlarınızı tek elden
              karşılar.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div
                  key={idx}
                  className="p-5 rounded-xl bg-[#111113] border border-white/[0.08] hover:border-white/[0.16] transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#161618] border border-white/[0.06] text-zinc-300 flex items-center justify-center mb-3.5">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-100 mb-1.5">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Slash Commands Showcase */}
        <section
          id="commands"
          className="w-full max-w-5xl p-6 rounded-xl bg-[#111113] border border-white/[0.08] text-left mb-24 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <Terminal className="w-4 h-4 text-zinc-400" />
              <h3 className="text-sm font-semibold text-zinc-100">
                Popüler Slash Komutları
              </h3>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              100+ Discord v14 Komutu
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
            {commands.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-lg bg-[#161618] border border-white/[0.06]"
              >
                <p className="font-mono font-semibold text-zinc-100">
                  {item.cmd}
                </p>
                <p className="text-zinc-400 mt-1 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="w-full max-w-5xl rounded-2xl p-8 sm:p-10 bg-[#111113] border border-white/[0.08] text-center space-y-5">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Sunucunuzu Geleceğin Discord Botuyla Donatın
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl mx-auto leading-relaxed">
              Midnight&apos;ı saniyeler içinde sunucunuza ekleyin, modern web
              yönetim panelinden tüm modülleri tek tıkla aktif edin.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs sm:text-sm transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Botu Sunucuna Ekle</span>
            </a>
            <Link
              href="/dashboard"
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-100 border border-white/[0.08] font-medium text-xs sm:text-sm transition-colors"
            >
              <LayoutDashboard className="w-4 h-4 text-zinc-400" />
              <span>Dashboard&apos;u Keşfet</span>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-7 px-6 max-w-[1400px] mx-auto w-full flex flex-col sm:flex-row items-center justify-between text-xs text-zinc-500 gap-4">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-zinc-300">Midnight Bot Pro</span>
          <span>•</span>
          <p>© 2026 Tüm hakları saklıdır.</p>
        </div>
        <div className="flex items-center gap-5 font-medium text-zinc-400">
          <Link href="/player" className="hover:text-white transition-colors">
            Web Player
          </Link>
          <Link href="/dashboard" className="hover:text-white transition-colors">
            Dashboard
          </Link>
          <a
            href={BOT_INVITE_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            Sunucuya Ekle
          </a>
          <span className="text-zinc-300 font-semibold">
            Midnight Bot Studio
          </span>
        </div>
      </footer>
    </div>
  );
}
