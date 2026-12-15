'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Music,
  Play,
  ExternalLink,
  Terminal,
  ArrowRight,
  Wand2,
  Headphones,
  ShieldCheck,
  Users,
  Coins,
  Check,
  Copy,
  Menu,
  X,
  CheckCircle2,
} from 'lucide-react';

const BOT_INVITE_URL =
  'https://discord.com/oauth2/authorize?client_id=1358954913887031338&permissions=8&scope=bot%20applications.commands';
const GITHUB_REPO_URL = 'https://github.com/MrCaniwes/Midnight-Bot';
const SUPPORT_SERVER_URL = 'https://discord.gg/jgD83WChw';

const SHOWCASE_TABS = [
  {
    id: 'overview',
    label: 'Genel Bakış',
    image: '/screenshots/overview.jpg',
    alt: 'Midnight Bot Genel Bakış ve Modül Ekosistemi paneli',
    title: 'Sunucu Özeti ve Aktivite Analitiği Tek Sayfada',
    summary:
      'Üye sayıları, mesaj ve ses süreleri, bot yetki kontrolleri ve tüm aktif modüllerin canlı durumu aynı ekranda izlenir.',
    bullets: [
      '7, 14 ve 30 günlük mesaj, ses ve katılan/ayrılan üye grafikleri',
      'Eksik Discord bot yetkilerini anında işaretleyen tanı paneli',
      'Seviye şampiyonu, ses lideri ve ekonomi zirve özetleri',
    ],
  },
  {
    id: 'ai-builder',
    label: 'AI Sunucu Mimarı',
    image: '/screenshots/ai-builder.png',
    alt: 'Midnight Bot AI Sunucu Mimarı paneli',
    title: 'Prompt ile Sunucu Tasarla, Yedekle ve Paylaş',
    summary:
      'Metin komutuyla kategori, rol ve izin matrisini oluşturun veya mevcut sunucunuzu çekip yapay zekayla revize edin.',
    bullets: [
      'Mevcut sunucu yapısını çekip akıllı senkronizasyonla güncelleme',
      'Prompt ile 17+ bot modülünü açıp kapatma ve kanal/rol eşleştirme',
      '15 anlık yedek alma ve MN-XXXXXX koduyla Şablon Marketplace paylaşımı',
    ],
  },
  {
    id: 'economy',
    label: 'Ekonomi & Mağaza',
    image: '/screenshots/economy.jpg',
    alt: 'Midnight Bot Ekonomi ve Mağaza paneli',
    title: 'Meslekler, Rol Marketi ve Özel Bahis Oyunları',
    summary:
      'Sunucu içi para birimi, maaş bonuslu meslekler, yatırım araçları ve tamamen özelleştirilebilir bahis oyunları kurun.',
    bullets: [
      'Meslek, evlilik yüzüğü, yatırım ve tılsım ürün yönetimi',
      'Blackjack, Mayın Tarlası, Yazı Tura ve sınırsız /bahis oyunu',
      'Satın alınabilir rol marketi ve zenginler liderlik tablosu',
    ],
  },
  {
    id: 'bot-profile',
    label: 'Bot Profili',
    image: '/screenshots/bot-profile.png',
    alt: 'Midnight Bot Sunucuya Özel Bot Profili paneli',
    title: 'Her Sunucu İçin Ayrı Bot Adı ve Avatarı',
    summary:
      'Discord Per-Guild Member Profile desteğiyle botun görünen adını ve profil görselini diğer sunucuları etkilemeden değiştirin.',
    bullets: [
      'Kanal ve üye listesi görünümüyle gerçek zamanlı önizleme',
      'Görsel URL, dosya yükleme ve varsayılana tek tıkla sıfırlama',
      'Sunucu kimliğine özel takma ad yönetimi',
    ],
  },
  {
    id: 'captcha-verify',
    label: 'Captcha Doğrulama',
    image: '/screenshots/captcha-verify.png',
    alt: 'Midnight Bot Web Captcha ve Cloudflare Turnstile doğrulama sayfası',
    title: 'Discord OAuth2 + Cloudflare Turnstile Koruması',
    summary:
      'Yeni üyeleri kanal içi PNG kodla veya özel web doğrulama sayfasında Discord girişi ve Cloudflare Turnstile ile doğrulayın.',
    bullets: [
      'Discord hesabı ve sunucu üyeliği doğrulaması',
      'Cloudflare Turnstile ("Ben robot değilim") koruması',
      'Doğrulama sonrası otomatik rol verme ve süreli bildirim temizliği',
    ],
  },
];

const MODULE_GROUPS = [
  {
    index: '01',
    title: 'Yönetim & Güvenlik',
    icon: ShieldCheck,
    items: [
      'Anti-Raid & Çift Modlu Captcha (PNG + Cloudflare Turnstile)',
      'Uyarı & Sicil Sistemi (Eşik bazlı Timeout / Jail)',
      'Güvenlik & Mod-Log (Mesaj, Rol, Kanal, Ses)',
      'Destek (Ticket) Sistemi & HTML Transkript',
      'Toplu Mesaj Temizleme (/sil) & Yetki Kontrolü',
    ],
  },
  {
    index: '02',
    title: 'Topluluk & Otomasyon',
    icon: Users,
    items: [
      'Özel Slash Komutlar, BDFD Script & Değişken Veritabanı',
      'Giriş / Çıkış / Mesaj Öneği Olay Tetikleyicileri',
      'Otorol, Kayıt Sistemi, Buton Rol, Emoji Rol & Klan Tag',
      'Özel Ses Odaları (JTC) & Kick/Twitch/YouTube/TikTok Bildirimi',
      'Davet Takip, Doğum Günü & Zamanlanmış Mesajlar',
    ],
  },
  {
    index: '03',
    title: 'Ekonomi, Oyunlar & Müzik',
    icon: Coins,
    items: [
      'Canlı Web Music Player & Kuyruk Yönetimi (/oynat)',
      'Kelime Oyunu (TDK Doğrulamalı) & BOM Oyunu',
      'Ekonomi, Mağaza, Meslekler & Özel Bahis (/bahis)',
      'Seviye & XP Sistemi + Paylaşılabilir Liderlik',
      'Zamanlı Çekiliş Sistemi (/cekilis)',
    ],
  },
];

const VERIFIED_COMMANDS = [
  { cmd: '/oynat [sarki]', desc: 'Ses kanalında yüksek kaliteli müzik yayını başlatır.' },
  { cmd: '/bahis', desc: 'Yazı tura, blackjack, mayın tarlası ve özel bahis oyunları oynatır.' },
  { cmd: '/ozeloda', desc: 'Join-to-Create geçici ses odası ayarlarını yönetir.' },
  { cmd: '/rank [kullanici]', desc: 'Metin ve ses kanalı XP seviye kartını gösterir.' },
  { cmd: '/sil [miktar]', desc: 'Kullanıcı, bot ve sabit mesaj filtreli toplu silme yapar.' },
  { cmd: '/oyun durum', desc: 'Kelime Oyunu ve BOM Oyunu seri ve rekor durumunu gösterir.' },
  { cmd: '/uyar [kullanici]', desc: 'Üyeye uyarı işler ve tanımlı ceza kademesini uygular.' },
  { cmd: '/emoji ekle', desc: 'Dosya, URL veya başka sunucu emojisinden sunucuya ekler.' },
  { cmd: '/cekilis', desc: 'Zamanlı çekiliş oluşturur, bitirir veya yeniden çeker.' },
];

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [activeTabId, setActiveTabId] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(null);
  const [botStats, setBotStats] = useState({ moduleCount: 22, commandCount: 44 });

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => {});

    fetch('/api/public/stats')
      .then((res) => res.json())
      .then((data) => {
        if (data?.moduleCount || data?.commandCount) {
          setBotStats({
            moduleCount: Number(data.moduleCount) || 22,
            commandCount: Number(data.commandCount) || 44,
          });
        }
      })
      .catch(() => {});
  }, []);

  const activeTab = SHOWCASE_TABS.find((t) => t.id === activeTabId) || SHOWCASE_TABS[0];

  const handleCopyCommand = (cmdText) => {
    const baseCmd = cmdText.split(' [')[0];
    navigator.clipboard.writeText(baseCmd);
    setCopiedCmd(cmdText);
    setTimeout(() => setCopiedCmd(null), 1500);
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col justify-between">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#09090b]/95 border-b border-white/[0.08]">
        <div className="max-w-[1400px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#111113] border border-white/[0.08] flex items-center justify-center">
              <img src="/logo.svg" alt="Midnight Bot" className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <span className="font-display font-bold text-sm tracking-wide text-white block">
                MIDNIGHT
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Discord Yönetim Paneli
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-400">
            <a href="#dashboard" className="hover:text-white transition-colors">
              Panel
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              Modüller
            </a>
            <a href="#commands" className="hover:text-white transition-colors">
              Komutlar
            </a>
            <Link href="/player" className="hover:text-white transition-colors flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-zinc-400" />
              <span>Web Player</span>
            </Link>
            <Link href="/dashboard" className="hover:text-white transition-colors flex items-center gap-1.5">
              <LayoutDashboard className="w-3.5 h-3.5 text-zinc-400" />
              <span>Yönetim Paneli</span>
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              <span>GitHub</span>
            </a>
            <a
              href={SUPPORT_SERVER_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              <span>Destek Sunucusu</span>
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-200 bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              <span>Botu Davet Et</span>
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
              >
                <img
                  src={user.avatar}
                  alt={user.username}
                  className="w-4 h-4 rounded-full object-cover border border-black/15"
                />
                <span className="hidden sm:inline">Panele Git ({user.username})</span>
                <span className="sm:hidden">Panel</span>
              </Link>
            ) : (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Giriş Yap</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menüyü aç"
              className="md:hidden p-2 rounded-lg bg-[#111113] border border-white/[0.08] text-zinc-300"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/[0.08] bg-[#111113] px-5 py-4 space-y-2 text-xs">
            <a
              href="#dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-zinc-300 hover:text-white"
            >
              Panel Önizlemesi
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-zinc-300 hover:text-white"
            >
              Modüller
            </a>
            <a
              href="#commands"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-zinc-300 hover:text-white"
            >
              Komutlar
            </a>
            <Link
              href="/player"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-zinc-300 hover:text-white"
            >
              Web Player
            </Link>
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="block py-2 text-zinc-300 hover:text-white"
            >
              Botu Sunucuna Ekle
            </a>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-[1400px] mx-auto px-5 sm:px-6 pt-12 sm:pt-16 pb-20 space-y-24 flex-1 w-full">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 text-left">
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight leading-[1.08]">
              Discord sunucunuzu tek panelden kurun, yönetin ve büyütün.
            </h1>

            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
              Midnight Bot; AI Sunucu Mimarı, canlı Web Player, özelleştirilebilir
              ekonomi ve bahis oyunları, Kelime/BOM sohbet oyunları, uyarı &amp; sicil
              kademeleri ve günlük aktivite grafiklerini PostgreSQL destekli tek bir
              web arayüzünde birleştirir.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 bg-white hover:bg-zinc-200 text-zinc-950 px-5 py-3 rounded-xl font-semibold text-xs sm:text-sm transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Yönetim Panelini Aç</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/player"
                className="inline-flex items-center gap-2 bg-[#18181b] hover:bg-[#222226] text-zinc-100 border border-white/[0.08] px-5 py-3 rounded-xl font-medium text-xs sm:text-sm transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Web Player</span>
              </Link>

              <a
                href={BOT_INVITE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white px-3 py-3 text-xs sm:text-sm font-medium transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
                <span>Botu Ekle</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-2">
              <img
                src="/screenshots/overview.jpg"
                alt="Midnight Bot Genel Bakış Paneli"
                className="w-full h-auto rounded-xl border border-white/[0.06] block"
              />
            </div>
          </div>
        </section>

        {/* Verified Fact Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl bg-[#111113] border border-white/[0.08] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          <div className="p-5">
            <div className="font-display text-2xl font-bold text-white tabular-nums">
              {botStats.moduleCount}
            </div>
            <div className="text-xs font-medium text-zinc-200 mt-1">
              Yönetim &amp; Topluluk Modülü
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Moderasyon, ekonomi, yayın, oyun
            </div>
          </div>

          <div className="p-5">
            <div className="font-display text-2xl font-bold text-white tabular-nums">
              {botStats.commandCount}
            </div>
            <div className="text-xs font-medium text-zinc-200 mt-1">
              Slash Komutu
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Discord.js v14 uyumlu
            </div>
          </div>

          <div className="p-5">
            <div className="font-display text-2xl font-bold text-white">
              Bulut Senkronizasyon
            </div>
            <div className="text-xs font-medium text-zinc-200 mt-1">
              Kalıcı Veri &amp; Yedekleme
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Sunucu başı 15 anlık yedek
            </div>
          </div>

          <div className="p-5">
            <div className="font-display text-2xl font-bold text-white">
              Components V2
            </div>
            <div className="text-xs font-medium text-zinc-200 mt-1">
              Güncel Discord Mesaj Kartları
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Kayıt, log, yayın ve oyun kartları
            </div>
          </div>
        </section>

        {/* Interactive Real Dashboard Gallery */}
        <section id="dashboard" className="scroll-mt-24 space-y-6 text-left">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Panel İçi Ekranlar
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-xl">
                Discord içi karmaşık ayar komutları yerine tüm modülleri canlı önizlemeyle yönetin.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#111113] border border-white/[0.08]">
              {SHOWCASE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTabId === tab.id
                      ? 'bg-white text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7">
              <img
                src={activeTab.image}
                alt={activeTab.alt}
                className="w-full h-auto rounded-xl border border-white/[0.08] block"
              />
            </div>

            <div className="lg:col-span-5 space-y-4">
              <h3 className="font-display text-xl font-bold text-white">
                {activeTab.title}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                {activeTab.summary}
              </p>
              <ul className="space-y-2.5 pt-1">
                {activeTab.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-zinc-300 transition-colors"
                >
                  <span>Panelde İncele</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Highlights + Structured Module Index */}
        <section id="features" className="scroll-mt-24 space-y-6 text-left">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Sunucuya Göre Şekillenen Modüller
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl">
              Yalnızca ihtiyacınız olan modülleri tek anahtarla aktif edin; her modül veritabanında bağımsız saklanır.
            </p>
          </div>

          {/* Asymmetric Feature Pair */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-2xl bg-[#111113] border border-white/[0.08] p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400">
                  <Wand2 className="w-4 h-4 text-zinc-200" />
                  <span>AI Sunucu Mimarı, Yedekler &amp; Marketplace</span>
                </div>
                <h3 className="font-display text-xl font-bold text-white">
                  Mevcut sunucuyu çekin, rol/kanal izinlerini düzenleyin veya şablon paylaşın.
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Sıfırdan prompt yazarak ya da canlı sunucuyu içeri aktararak rol hiyerarşisini ve
                  kanal izin matrisini güncelleyin; beğendiğiniz yapıları MN-XXXXXX paylaşım koduyla
                  toplulukla paylaşın.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-mono text-zinc-300">
                <span className="px-2.5 py-1 rounded-lg bg-[#161618] border border-white/[0.06]">
                  15 Anlık Yedek
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#161618] border border-white/[0.06]">
                  JSON İçeri / Dışa Aktar
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#161618] border border-white/[0.06]">
                  Akıllı Senkronizasyon
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#111113] border border-white/[0.08] p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400">
                  <Headphones className="w-4 h-4 text-zinc-200" />
                  <span>Canlı Web Player &amp; Karaoke Sözler</span>
                </div>
                <h3 className="font-display text-xl font-bold text-white">
                  Tarayıcıdan şarkı arayın, sırayı yönetin ve sözleri canlı takip edin.
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Ses kanalınızı otomatik algılar; kuyruk düzenleme, tıkla-sar ve senkronize karaoke
                  şarkı sözleriyle kesintisiz kontrol sağlar.
                </p>
              </div>
              <div>
                <Link
                  href="/player"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs font-semibold text-white transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Web Player&apos;ı Aç</span>
                </Link>
              </div>
            </div>
          </div>

          {/* 3-Column Module Directory */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {MODULE_GROUPS.map((grp) => {
              const Icon = grp.icon;
              return (
                <div
                  key={grp.index}
                  className="rounded-2xl bg-[#111113] border border-white/[0.08] p-5 space-y-4"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-zinc-300" />
                      <h3 className="font-display text-sm font-bold text-white">{grp.title}</h3>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-500">{grp.index}</span>
                  </div>
                  <ul className="space-y-2 text-xs text-zinc-400">
                    {grp.items.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* Slash Commands */}
        <section
          id="commands"
          className="scroll-mt-24 rounded-2xl bg-[#111113] border border-white/[0.08] p-6 space-y-5 text-left"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <Terminal className="w-4 h-4 text-zinc-300" />
              <h2 className="font-display text-lg font-bold text-white">
                Öne Çıkan Slash Komutları
              </h2>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              Toplam {botStats.commandCount} Slash Komutu
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {VERIFIED_COMMANDS.map((item) => {
              const isCopied = copiedCmd === item.cmd;
              return (
                <div
                  key={item.cmd}
                  className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-semibold text-zinc-100 select-text">
                      {item.cmd}
                    </p>
                    <p className="text-zinc-400 mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCommand(item.cmd)}
                    title="Komutu kopyala"
                    className="p-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-zinc-400 hover:text-white shrink-0 cursor-pointer"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="rounded-2xl p-6 sm:p-8 bg-[#111113] border border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-6 text-left">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
              Sunucunuza ekleyin, web panelinden hemen yapılandırın.
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Discord OAuth2 ile giriş yapın ve yetkili olduğunuz sunucuları tek merkezden yönetin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs sm:text-sm transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Botu Sunucuna Ekle</span>
            </a>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-100 border border-white/[0.08] font-medium text-xs sm:text-sm transition-colors"
            >
              <LayoutDashboard className="w-4 h-4 text-zinc-400" />
              <span>Panele Git</span>
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-100 border border-white/[0.08] font-medium text-xs sm:text-sm transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-zinc-400" />
              <span>GitHub (Açık Kaynak)</span>
            </a>
            <a
              href={SUPPORT_SERVER_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-100 border border-white/[0.08] font-medium text-xs sm:text-sm transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-zinc-400" />
              <span>Destek Sunucusu</span>
            </a>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-6 px-5 sm:px-6 max-w-[1400px] mx-auto w-full flex flex-col sm:flex-row items-center justify-between text-xs text-zinc-500 gap-4">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-zinc-300">Midnight Bot</span>
          <span>•</span>
          <p>Açık Kaynak © 2026</p>
        </div>
        <div className="flex flex-wrap items-center gap-5 font-medium text-zinc-400">
          <Link href="/player" className="hover:text-white transition-colors">
            Web Player
          </Link>
          <Link href="/dashboard" className="hover:text-white transition-colors">
            Yönetim Paneli
          </Link>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            GitHub
          </a>
          <a
            href={SUPPORT_SERVER_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            Destek Sunucusu
          </a>
          <a
            href={BOT_INVITE_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            Botu Davet Et
          </a>
        </div>
      </footer>
    </div>
  );
}
