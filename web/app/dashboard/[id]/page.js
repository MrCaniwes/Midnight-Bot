'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import AnalyticsCharts from '@/components/AnalyticsCharts';
import {
  Shield,
  ArrowLeft,
  Users,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Copy,
  ChevronRight,
  Bot,
  Zap,
  Coins,
  MessageSquare,
  Volume2,
  Trophy,
  Crown,
  Share2,
  RefreshCw,
  Hash,
  FolderTree,
  Smile,
  Activity,
  Flame,
  Check,
  ExternalLink,
  ShieldCheck,
  Sliders,
  UserCheck,
  UserPlus,
  Tag,
  Award,
  LifeBuoy,
  MessageCircle,
  Clock,
  ShieldAlert,
  Wand2,
  Link2,
  Image as ImageIcon,
  Mic,
  Gift,
  Radio,
  Cake,
  AlertTriangle,
  Gamepad2,
} from 'lucide-react';

export default function GuildExecutiveOverviewPage() {
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [leaderboardData, setLeaderboardData] = useState({
    levelLeaderboard: [],
    economyLeaderboard: [],
    currencyEmoji: '🪙',
  });

  const [moduleStatuses, setModuleStatuses] = useState({
    autorole: false,
    welcome: false,
    autoresponder: false,
    modlog: false,
    register: false,
    clantag: false,
    buttonroles: false,
    tickets: false,
    guard: false,
    economy: false,
    levels: false,
    ai: false,
    schedules: false,
    invites: false,
    media: false,
    tempvoice: false,
    streams: false,
    giveaways: false,
    birthdays: false,
    warnings: false,
    minigames: false,
  });

  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const BOT_INVITE_URL =
    'https://discord.com/oauth2/authorize?client_id=1358954913887031338&permissions=8&scope=bot%20applications.commands';

  const loadData = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      // 1. Guild details & Discord structure
      const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
      if (detailsRes.ok) {
        const detailsData = await detailsRes.json();
        setGuildDetails(detailsData);
      }

      // 2. Leaderboard stats (XP, Messages, Voice time, Wealth)
      const lbRes = await fetch(`/api/guilds/${guildId}/leaderboard`);
      if (lbRes.ok) {
        const lbData = await lbRes.json();
        setLeaderboardData(lbData);
      }

      // 3. Module enabled statuses
      const checkModule = async (endpoint, key, condition) => {
        try {
          const res = await fetch(`/api/guilds/${guildId}/${endpoint}`);
          if (res.ok) {
            const json = await res.json();
            if (condition(json)) {
              setModuleStatuses((prev) => ({ ...prev, [key]: true }));
            }
          }
        } catch {}
      };

      await Promise.allSettled([
        checkModule('autorole', 'autorole', (d) => Boolean(d?.settings?.enabled)),
        checkModule('welcome', 'welcome', (d) => Boolean(d?.settings?.welcomeEnabled || d?.settings?.leaveEnabled)),
        checkModule('autoresponder', 'autoresponder', (d) => Array.isArray(d?.items) && d.items.some((i) => i.enabled)),
        checkModule('modlog', 'modlog', (d) => Boolean(d?.settings?.enabled)),
        checkModule('register', 'register', (d) => Boolean(d?.settings?.enabled)),
        checkModule('clantag', 'clantag', (d) => Boolean(d?.settings?.enabled)),
        checkModule('buttonroles', 'buttonroles', (d) => Array.isArray(d?.panels) && d.panels.length > 0),
        checkModule('tickets', 'tickets', (d) => Boolean(d?.settings?.enabled)),
        checkModule('guard', 'guard', (d) => Boolean(d?.settings?.enabled)),
        checkModule('economy', 'economy', (d) => Boolean(d?.settings?.enabled)),
        checkModule('levels', 'levels', (d) => Boolean(d?.settings?.enabled)),
        checkModule('ai', 'ai', (d) => Boolean(d?.settings?.enabled)),
        checkModule('schedules', 'schedules', (d) => Array.isArray(d?.schedules) && d.schedules.some((s) => s.enabled)),
        checkModule('invites', 'invites', (d) => Boolean(d?.settings?.enabled)),
        checkModule('media', 'media', (d) => Array.isArray(d?.items) && d.items.length > 0),
        checkModule('tempvoice', 'tempvoice', (d) => Boolean(d?.settings?.enabled)),
        checkModule('streams', 'streams', (d) => Array.isArray(d?.items) && d.items.some((s) => s.enabled !== false)),
        checkModule('giveaways', 'giveaways', (d) => Array.isArray(d?.giveaways) && d.giveaways.some((g) => g.status === 'ACTIVE')),
        checkModule('birthdays', 'birthdays', (d) => Boolean(d?.settings?.enabled)),
        checkModule('warnings', 'warnings', (d) => Boolean(d?.settings?.enabled)),
        checkModule('minigames', 'minigames', (d) => Boolean(d?.settings?.wordEnabled || d?.settings?.bomEnabled)),
      ]);
    } catch (err) {
      console.error('Genel bakış verileri yüklenirken hata:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [guildId]);

  const handleCopyId = () => {
    if (guildId) {
      navigator.clipboard.writeText(guildId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleCopyShareLink = () => {
    if (typeof window !== 'undefined') {
      const shareUrl = `${window.location.origin}/leaderboard/${guildId}`;
      navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const guild = guildDetails?.guild;
  const roles = guildDetails?.roles || [];
  const textChannels = guildDetails?.textChannels || [];
  const voiceChannels = guildDetails?.voiceChannels || [];
  const categories = guildDetails?.categories || [];
  const emojisCount = guildDetails?.emojisCount || 0;
  const permissions = guild?.botPermissions || null;

  const initials = (guild?.name || 'SB')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Leaderboard Aggregations
  const levelList = leaderboardData?.levelLeaderboard || [];
  const ecoList = leaderboardData?.economyLeaderboard || [];

  const totalMessages = levelList.reduce((acc, u) => acc + (u.totalMessages || 0), 0);
  const totalVoiceMinutes = levelList.reduce((acc, u) => acc + (u.voiceMinutes || 0), 0);
  const totalWealth = ecoList.reduce((acc, u) => acc + (u.total || 0), 0);

  const topLevelUser = levelList[0] || null;
  const topVoiceUser = [...levelList].sort((a, b) => (b.voiceMinutes || 0) - (a.voiceMinutes || 0))[0] || null;
  const topRichUser = ecoList[0] || null;

  // Count active modules
  const activeModuleCount = Object.values(moduleStatuses).filter(Boolean).length;
  const totalModuleCount = Object.keys(moduleStatuses).length;

  const modulePills = [
    { id: 'levels', name: 'Seviye & XP', icon: Zap, href: `/dashboard/${guildId}/levels`, active: moduleStatuses.levels },
    { id: 'ai', name: 'Yapay Zeka (AI)', icon: Sparkles, href: `/dashboard/${guildId}/ai`, active: moduleStatuses.ai },
    { id: 'economy', name: 'Ekonomi & Mağaza', icon: Coins, href: `/dashboard/${guildId}/economy`, active: moduleStatuses.economy },
    { id: 'guard', name: 'Anti-Raid Koruma', icon: ShieldCheck, href: `/dashboard/${guildId}/guard`, active: moduleStatuses.guard },
    { id: 'tickets', name: 'Destek (Ticket)', icon: LifeBuoy, href: `/dashboard/${guildId}/tickets`, active: moduleStatuses.tickets },
    { id: 'autorole', name: 'Otorol', icon: UserCheck, href: `/dashboard/${guildId}/autorole`, active: moduleStatuses.autorole },
    { id: 'register', name: 'Kayıt Sistemi', icon: UserPlus, href: `/dashboard/${guildId}/register`, active: moduleStatuses.register },
    { id: 'clantag', name: 'Klan Tag', icon: Tag, href: `/dashboard/${guildId}/clantag`, active: moduleStatuses.clantag },
    { id: 'buttonroles', name: 'Buton Roller', icon: Award, href: `/dashboard/${guildId}/buttonroles`, active: moduleStatuses.buttonroles },
    { id: 'welcome', name: 'Giriş & Çıkış', icon: MessageSquare, href: `/dashboard/${guildId}/welcome`, active: moduleStatuses.welcome },
    { id: 'autoresponder', name: 'Oto Cevaplayıcı', icon: MessageCircle, href: `/dashboard/${guildId}/autoresponder`, active: moduleStatuses.autoresponder },
    { id: 'schedules', name: 'Zamanlanmış Mesaj', icon: Clock, href: `/dashboard/${guildId}/schedules`, active: moduleStatuses.schedules },
    { id: 'modlog', name: 'Güvenlik Logları', icon: ShieldAlert, href: `/dashboard/${guildId}/modlog`, active: moduleStatuses.modlog },
    { id: 'invites', name: 'Davet Takip', icon: Link2, href: `/dashboard/${guildId}/invites`, active: moduleStatuses.invites },
    { id: 'media', name: 'Sadece Medya', icon: ImageIcon, href: `/dashboard/${guildId}/media`, active: moduleStatuses.media },
    { id: 'tempvoice', name: 'Özel Ses Odası', icon: Mic, href: `/dashboard/${guildId}/tempvoice`, active: moduleStatuses.tempvoice },
    { id: 'streams', name: 'Canlı Yayın Bildirimi', icon: Radio, href: `/dashboard/${guildId}/streams`, active: moduleStatuses.streams },
    { id: 'giveaways', name: 'Çekiliş Sistemi', icon: Gift, href: `/dashboard/${guildId}/giveaways`, active: moduleStatuses.giveaways },
    { id: 'birthdays', name: 'Doğum Günü Takvimi', icon: Cake, href: `/dashboard/${guildId}/birthdays`, active: moduleStatuses.birthdays },
    { id: 'warnings', name: 'Uyarı & Sicil Sistemi', icon: AlertTriangle, href: `/dashboard/${guildId}/warnings`, active: moduleStatuses.warnings },
    { id: 'minigames', name: 'Sohbet Oyunları', icon: Gamepad2, href: `/dashboard/${guildId}/minigames`, active: moduleStatuses.minigames },
  ];

  if (loading) {
    return (
      <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn">
        {[
          { left: 'h-48', right: 'h-48' },
          { left: 'h-36', right: 'h-36' },
          { left: 'h-72', right: 'h-72' },
        ].map((row, idx) => (
          <div key={idx} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className={`lg:col-span-4 xl:col-span-3 rounded-2xl bg-[#111113] border border-white/[0.08] animate-pulse ${row.left}`} />
            <div className={`lg:col-span-8 xl:col-span-9 rounded-2xl bg-[#111113] border border-white/[0.08] animate-pulse ${row.right}`} />
          </div>
        ))}
      </div>
    );
  }

  const permList = [
    { label: 'Yönetici Yetkisi (Administrator)', status: permissions?.administrator ?? false },
    { label: 'Rolleri Yönet (Manage Roles)', status: permissions?.manageRoles ?? false },
    { label: 'Kanalları Yönet (Manage Channels)', status: permissions?.manageChannels ?? false },
    { label: 'Mesajları Yönet (Manage Messages)', status: permissions?.manageMessages ?? false },
    { label: 'Üyeleri Denetle (Moderate/Timeout)', status: permissions?.moderateMembers ?? false },
  ];
  const missingCount = permList.filter((p) => !p.status).length;
  const integrationPercent = Math.round((activeModuleCount / totalModuleCount) * 100);
  const pingMs = guild?.botPing > 0 ? guild.botPing : 24;

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn">
      {/* ================= SATIR 1: SUNUCU + GENEL DURUM ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Sol: SUNUCU */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
          <div className="h-6 mb-2 px-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Sunucu
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Çevrimiçi
            </span>
          </div>

          <div className="flex-1 flex flex-col justify-between bg-[#111113] border border-white/[0.08] rounded-2xl p-4 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {guild?.icon ? (
                <img
                  src={guild.icon}
                  alt={guild.name}
                  className="w-10 h-10 rounded-xl object-cover border border-white/[0.08] shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-[#18181b] border border-white/[0.08] text-zinc-200 font-bold text-sm flex items-center justify-center shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-[15px] font-bold text-white truncate leading-tight">
                  {guild?.name || 'Sunucu'}
                </h1>
                <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                  {(guild?.memberCount || 0).toLocaleString()} Üye • {pingMs} ms
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 py-1.5 border-y border-white/[0.06]">
              <button
                type="button"
                onClick={handleCopyId}
                className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer truncate"
                title="Sunucu ID'sini kopyala"
              >
                <Copy className="w-3 h-3 shrink-0" />
                <span className="truncate">{copiedId ? 'Kopyalandı!' : `ID: ${guildId}`}</span>
              </button>
              {guild?.premiumSubscriptionCount > 0 && (
                <span className="text-[11px] text-zinc-400 font-medium shrink-0">
                  Sv.{guild.premiumTier} ({guild.premiumSubscriptionCount})
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/leaderboard/${guildId}`}
                className="bg-[#18181b] hover:bg-[#222226] border border-white/[0.07] rounded-xl py-2 px-2.5 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trophy className="w-3.5 h-3.5 text-zinc-400" />
                <span>Canlı Liderlik</span>
              </Link>

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="bg-[#18181b] hover:bg-[#222226] border border-white/[0.07] rounded-xl py-2 px-2.5 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-zinc-400" />
                )}
                <span>{copiedLink ? 'Kopyalandı' : 'Sıralama Linki'}</span>
              </button>

              <Link
                href={`/dashboard/${guildId}/bot-profile`}
                className="bg-[#18181b] hover:bg-[#222226] border border-white/[0.07] rounded-xl py-2 px-2.5 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Bot className="w-3.5 h-3.5 text-zinc-400" />
                <span>Bot Profili</span>
              </Link>

              <Link
                href={`/dashboard/${guildId}/server-builder`}
                className="bg-[#18181b] hover:bg-[#222226] border border-white/[0.07] rounded-xl py-2 px-2.5 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Wand2 className="w-3.5 h-3.5 text-zinc-400" />
                <span>AI Mimar</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Sağ: GENEL DURUM */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col">
          <div className="h-6 mb-2 px-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Genel Durum
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-medium">
              Aktif
            </span>
          </div>

          <div className="flex-1 flex flex-col justify-between bg-[#111113] border border-white/[0.08] rounded-2xl p-4 gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-center space-y-1">
                <div className="text-[11px] text-zinc-500">Toplam Üye</div>
                <div className="text-xl font-bold text-white tabular-nums">
                  {(guild?.memberCount || 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-zinc-500">Sunucu havuzu</div>
              </div>

              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-center space-y-1">
                <div className="text-[11px] text-zinc-500">Sohbet Mesajları</div>
                <div className="text-xl font-bold text-white tabular-nums">
                  {totalMessages.toLocaleString()}
                </div>
                <div className="text-[11px] text-zinc-500">Kayıtlı mesaj</div>
              </div>

              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-center space-y-1">
                <div className="text-[11px] text-zinc-500">Ses Süresi</div>
                <div className="text-xl font-bold text-white tabular-nums">
                  {totalVoiceMinutes >= 60
                    ? `${Math.floor(totalVoiceMinutes / 60)} sa ${totalVoiceMinutes % 60} dk`
                    : `${totalVoiceMinutes} dk`}
                </div>
                <div className="text-[11px] text-zinc-500">Odada geçirilen</div>
              </div>

              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-center space-y-1">
                <div className="text-[11px] text-zinc-500">Ekonomi Hacmi</div>
                <div className="text-xl font-bold text-white tabular-nums flex items-center gap-1.5">
                  <span>{totalWealth.toLocaleString()}</span>
                  <span className="text-sm">{leaderboardData.currencyEmoji}</span>
                </div>
                <div className="text-[11px] text-zinc-500">Dolaşımdaki varlık</div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-500">
                {emojisCount} emoji • {(guild?.memberCount || 0).toLocaleString()} üye
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={loadData}
                  className="bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 font-medium text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Yenile</span>
                </button>

                <Link
                  href={`/leaderboard/${guildId}`}
                  className="bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                  <span>Canlı Liderlik</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= SATIR 2: ALTYAPI + SUNUCU ZİRVESİ ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Sol: ALTYAPI */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
          <div className="h-6 mb-2 px-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Altyapı
            </span>
          </div>

          <div className="flex-1 bg-[#111113] border border-white/[0.08] rounded-2xl p-3.5 flex items-center">
            <div className="grid grid-cols-2 gap-2.5 w-full h-full">
              {[
                { label: 'Metin', value: textChannels.length, icon: Hash },
                { label: 'Ses', value: voiceChannels.length, icon: Volume2 },
                { label: 'Kategori', value: categories.length, icon: FolderTree },
                { label: 'Özel Rol', value: roles.length, icon: Award },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="bg-[#161618] border border-white/[0.06] rounded-xl px-3 py-2.5 flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-1.5 text-zinc-400 truncate">
                      <Icon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="tabular-nums font-semibold text-zinc-100 shrink-0">{item.value}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sağ: SUNUCU ZİRVESİ */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col">
          <div className="h-6 mb-2 px-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Sunucu Zirvesi
            </span>
            <Link
              href={`/leaderboard/${guildId}`}
              className="text-xs font-medium text-zinc-400 hover:text-white flex items-center gap-1 transition-colors"
            >
              <span>Tüm Sıralama</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="flex-1 bg-[#111113] border border-white/[0.08] rounded-2xl p-3.5 flex items-center">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full h-full">
              {/* 1. Seviye Şampiyonu */}
              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-3.5 flex items-center gap-3">
                <div className="w-11 h-11 rounded-full border border-white/10 overflow-hidden bg-[#1f1f23] shrink-0 flex items-center justify-center">
                  {topLevelUser?.avatar ? (
                    <img src={topLevelUser.avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Zap className="w-4 h-4 text-zinc-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Seviye Şampiyonu
                  </div>
                  <div className="text-[13px] font-semibold text-white truncate">
                    {topLevelUser?.displayName || topLevelUser?.username || 'Henüz Yok'}
                  </div>
                  <div className="text-xs text-zinc-400 tabular-nums">
                    {topLevelUser ? `Sv.${topLevelUser.level} • ${topLevelUser.xp.toLocaleString()} XP` : '0 XP'}
                  </div>
                </div>
              </div>

              {/* 2. En Zengin Üye */}
              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-3.5 flex items-center gap-3">
                <div className="w-11 h-11 rounded-full border border-white/10 overflow-hidden bg-[#1f1f23] shrink-0 flex items-center justify-center">
                  {topRichUser?.avatar ? (
                    <img src={topRichUser.avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Coins className="w-4 h-4 text-zinc-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    En Zengin Üye
                  </div>
                  <div className="text-[13px] font-semibold text-white truncate">
                    {topRichUser?.displayName || topRichUser?.username || 'Henüz Yok'}
                  </div>
                  <div className="text-xs text-zinc-400 tabular-nums">
                    {topRichUser ? `${(topRichUser.total || 0).toLocaleString()} ${leaderboardData.currencyEmoji}` : '0 Coin'}
                  </div>
                </div>
              </div>

              {/* 3. Ses Odası Lideri */}
              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-3.5 flex items-center gap-3">
                <div className="w-11 h-11 rounded-full border border-white/10 overflow-hidden bg-[#1f1f23] shrink-0 flex items-center justify-center">
                  {topVoiceUser?.avatar ? (
                    <img src={topVoiceUser.avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-zinc-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Ses Odası Lideri
                  </div>
                  <div className="text-[13px] font-semibold text-white truncate">
                    {topVoiceUser?.displayName || topVoiceUser?.username || 'Henüz Yok'}
                  </div>
                  <div className="text-xs text-zinc-400 tabular-nums">
                    {topVoiceUser ? `${topVoiceUser.voiceMinutes} Dakika` : '0 dk'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= SATIR 3: BOT YETKİLERİ + MODÜL EKOSİSTEMİ ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Sol: BOT YETKİLERİ */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
          <div className="h-6 mb-2 px-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Bot Yetkileri
            </span>
          </div>

          <div className="flex-1 bg-[#111113] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5 flex-1 flex flex-col justify-center">
              {permList.map((perm, idx) => (
                <div
                  key={idx}
                  className="bg-[#161618] border border-white/[0.05] rounded-xl px-3 py-2 flex items-center justify-between text-xs gap-2"
                >
                  <span className="text-zinc-300 truncate">{perm.label}</span>
                  {perm.status ? (
                    <span className="text-[11px] font-medium text-emerald-400 shrink-0">Aktif</span>
                  ) : (
                    <span className="text-[11px] font-medium text-amber-400 shrink-0">Eksik</span>
                  )}
                </div>
              ))}
            </div>

            {missingCount === 0 ? (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-medium flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Tüm kritik yetkiler aktif.</span>
              </div>
            ) : (
              <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-medium flex items-center gap-2">
                <XCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{missingCount} yetki eksik.</span>
              </div>
            )}
          </div>
        </div>

        {/* Sağ: MODÜL EKOSİSTEMİ */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col">
          <div className="h-6 mb-2 px-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Modül Ekosistemi
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-zinc-300 text-[11px] font-medium tabular-nums">
              {activeModuleCount} / {totalModuleCount} Aktif
            </span>
          </div>

          <div className="flex-1 bg-[#111113] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-500"
                  style={{ width: `${integrationPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-zinc-500">
                <span>Entegrasyon</span>
                <span className="font-medium text-zinc-300 tabular-nums">%{integrationPercent}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 flex-1 content-center">
              {modulePills.map((m) => {
                const Icon = m.icon;
                return (
                  <Link
                    key={m.id}
                    href={m.href}
                    className="bg-[#161618] hover:bg-[#1c1c1f] border border-white/[0.06] hover:border-white/[0.14] rounded-xl px-3 py-2.5 flex items-center justify-between text-xs transition-colors group"
                  >
                    <span className="flex items-center gap-2 font-medium text-zinc-300 group-hover:text-white truncate">
                      <Icon className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-200 shrink-0" />
                      <span className="truncate">{m.name}</span>
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        m.active ? 'bg-emerald-400' : 'bg-zinc-700'
                      }`}
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ================= SATIR 4: AKTİVİTE & BÜYÜME ANALİTİĞİ ================= */}
      <AnalyticsCharts guildId={guildId} />
    </div>
  );
}
