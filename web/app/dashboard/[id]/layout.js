'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import {
  Shield,
  Layout,
  Terminal,
  UserCheck,
  MessageSquare,
  Play,
  ArrowLeft,
  ExternalLink,
  Users,
  Sparkles,
  Search,
  Music,
  Settings,
  ShieldAlert,
  TrendingUp,
  MessageCircle,
  Plus,
  Compass,
  CheckCircle2,
  XCircle,
  LogOut,
  ChevronDown,
  ChevronRight,
  Send,
  RefreshCw,
  UserPlus,
  Tag,
  Award,
  LifeBuoy,
  ShieldCheck,
  Coins,
  Clock,
  Bot,
  Zap,
  Trophy,
  X,
  Mic,
  Share2,
  Image as ImageIcon,
  Wand2,
  Gift,
  Radio,
  Cake,
  AlertTriangle,
  Archive,
  Store,
  Gamepad2,
  Smile,
  Menu,
} from 'lucide-react';

export default function DashboardGuildLayout({ children }) {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const guildId = params?.id;

  const [user, setUser] = useState(null);
  const [guilds, setGuilds] = useState([]);
  const [currentGuild, setCurrentGuild] = useState(null);
  const [autoroleStatus, setAutoroleStatus] = useState(false);
  const [welcomeStatus, setWelcomeStatus] = useState(false);
  const [autoresponderStatus, setAutoresponderStatus] = useState(false);
  const [customCommandsStatus, setCustomCommandsStatus] = useState(false);
  const [modlogStatus, setModlogStatus] = useState(false);
  const [registerStatus, setRegisterStatus] = useState(false);
  const [clanTagStatus, setClanTagStatus] = useState(false);
  const [buttonRoleStatus, setButtonRoleStatus] = useState(false);
  const [reactionRoleStatus, setReactionRoleStatus] = useState(false);
  const [captchaStatus, setCaptchaStatus] = useState(false);
  const [ticketStatus, setTicketStatus] = useState(false);
  const [guardStatus, setGuardStatus] = useState(false);
  const [economyStatus, setEconomyStatus] = useState(false);
  const [schedulesStatus, setSchedulesStatus] = useState(false);
  const [levelStatus, setLevelStatus] = useState(false);
  const [tempVoiceStatus, setTempVoiceStatus] = useState(false);
  const [invitesStatus, setInvitesStatus] = useState(false);
  const [mediaStatus, setMediaStatus] = useState(false);
  const [giveawaysStatus, setGiveawaysStatus] = useState(false);
  const [streamsStatus, setStreamsStatus] = useState(false);
  const [birthdaysStatus, setBirthdaysStatus] = useState(false);
  const [warningsStatus, setWarningsStatus] = useState(false);
  const [minigamesStatus, setMinigamesStatus] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchModule, setSearchModule] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [collapsedCategories, setCollapsedCategories] = useState({});
  const [serverDropdownOpen, setServerDropdownOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [pathname, guildId]);

  const toggleCategoryCollapse = (catId) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const BOT_INVITE_URL =
    'https://discord.com/oauth2/authorize?client_id=1358954913887031338&permissions=8&scope=bot%20applications.commands';

  useEffect(() => {
    async function loadLayoutData() {
      if (!guildId) return;
      try {
        // 1. Auth check
        const authRes = await fetch('/api/auth/me');
        const authData = await authRes.json();
        if (authData.user) {
          setUser(authData.user);
        } else {
          // Giriş yapılmamışsa login sayfasına yönlendir
          window.location.href = `/login?redirect=${encodeURIComponent(pathname)}`;
          return;
        }

        // 2. Fetch all user's guilds for the left rail
        const guildsRes = await fetch('/api/guilds');
        const guildsData = await guildsRes.json();
        if (guildsData.guilds) {
          setGuilds(guildsData.guilds);
          const found = guildsData.guilds.find((g) => g.id === guildId);
          if (found) setCurrentGuild(found);
        }

        // 3. Fetch specific guild details if not found in list
        const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
        if (detailsRes.ok) {
          const detailsData = await detailsRes.json();
          if (detailsData.guild) setCurrentGuild(detailsData.guild);
        }

        // 4. Fetch module statuses
        fetch(`/api/guilds/${guildId}/autorole`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) setAutoroleStatus(true);
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/welcome`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.welcomeEnabled || d?.settings?.leaveEnabled) {
              setWelcomeStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/autoresponder`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.items) && d.items.some((it) => it.enabled)) {
              setAutoresponderStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/custom-commands`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.commands) && d.commands.some((x) => x.enabled)) {
              setCustomCommandsStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/modlog`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setModlogStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/register`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setRegisterStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/clantag`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setClanTagStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/buttonroles`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.panels) && d.panels.length > 0) {
              setButtonRoleStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/tickets`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setTicketStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/guard`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setGuardStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/economy`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setEconomyStatus(true);
            }
          })
          .catch(() => {});
        fetch(`/api/guilds/${guildId}/schedules`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.schedules) && d.schedules.some((s) => s.enabled)) {
              setSchedulesStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/levels`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setLevelStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/tempvoice`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setTempVoiceStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/invites`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setInvitesStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/media`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.items) && d.items.length > 0) {
              setMediaStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/giveaways`)
          .then((r) => r.json())
          .then((d) => {
            if (
              Array.isArray(d?.giveaways) &&
              d.giveaways.some((g) => g.status === 'ACTIVE')
            ) {
              setGiveawaysStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/streams`)
          .then((r) => r.json())
          .then((d) => {
            if (
              Array.isArray(d?.items) &&
              d.items.some((s) => s.enabled !== false)
            ) {
              setStreamsStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/birthdays`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setBirthdaysStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/warnings`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setWarningsStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/minigames`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.wordEnabled || d?.settings?.bomEnabled) {
              setMinigamesStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/reactionroles`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.panels) && d.panels.length > 0) {
              setReactionRoleStatus(true);
            }
          })
          .catch(() => {});

        fetch(`/api/guilds/${guildId}/captcha`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.settings?.enabled) {
              setCaptchaStatus(true);
            }
          })
          .catch(() => {});
      } catch (err) {
        console.error('Layout yükleme hatası:', err);
      } finally {
        setLoading(false);
      }
    }

    loadLayoutData();
  }, [guildId]);

  // Modül durumu değişikliklerini anlık dinle (sayfa yenilemeden yeşil ışık güncelle)
  useEffect(() => {
    const setters = {
      autorole: setAutoroleStatus,
      welcome: setWelcomeStatus,
      autoresponder: setAutoresponderStatus,
      'custom-commands': setCustomCommandsStatus,
      modlog: setModlogStatus,
      register: setRegisterStatus,
      clantag: setClanTagStatus,
      buttonroles: setButtonRoleStatus,
      reactionroles: setReactionRoleStatus,
      captcha: setCaptchaStatus,
      tickets: setTicketStatus,
      guard: setGuardStatus,
      economy: setEconomyStatus,
      schedules: setSchedulesStatus,
      levels: setLevelStatus,
      tempvoice: setTempVoiceStatus,
      invites: setInvitesStatus,
      media: setMediaStatus,
      giveaways: setGiveawaysStatus,
      streams: setStreamsStatus,
      birthdays: setBirthdaysStatus,
      warnings: setWarningsStatus,
      minigames: setMinigamesStatus,
    };

    const handleModuleStatus = (e) => {
      const mod = e?.detail?.module;
      const enabled = Boolean(e?.detail?.enabled);
      if (mod && setters[mod]) {
        setters[mod](enabled);
      }
    };

    window.addEventListener('midnight:module-status', handleModuleStatus);
    return () => window.removeEventListener('midnight:module-status', handleModuleStatus);
  }, []);

  const initials = (currentGuild?.name || 'SB')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Navigation menu items
  const menuGeneral = [
    {
      id: 'overview',
      name: 'Genel Bakış',
      icon: Layout,
      href: `/dashboard/${guildId}`,
      active: pathname === `/dashboard/${guildId}`,
    },
    {
      id: 'bot-profile',
      name: 'Bot Profili',
      icon: Bot,
      href: `/dashboard/${guildId}/bot-profile`,
      active: pathname.includes('/bot-profile'),
    },
    {
      id: 'messages',
      name: 'Mesaj',
      icon: Send,
      href: `/dashboard/${guildId}/messages`,
      active: pathname.includes('/messages'),
    },
    {
      id: 'assets',
      name: 'Emoji & Sticker',
      icon: Smile,
      href: `/dashboard/${guildId}/assets`,
      active: pathname.includes('/assets'),
    },
  ];

  const moduleCategories = [
    {
      id: 'community',
      name: 'Topluluk & Üye',
      icon: Users,
      badge: 'Yönetim',
      items: [
        {
          id: 'autorole',
          name: 'Otorol (Otomatik Rol)',
          icon: UserCheck,
          href: `/dashboard/${guildId}/autorole`,
          active: pathname.includes('/autorole'),
          status: autoroleStatus,
        },
        {
          id: 'register',
          name: 'Kayıt Sistemi',
          icon: UserPlus,
          href: `/dashboard/${guildId}/register`,
          active: pathname.includes('/register'),
          status: registerStatus,
        },
        {
          id: 'clantag',
          name: 'Klan Tag Sistemi',
          icon: Tag,
          href: `/dashboard/${guildId}/clantag`,
          active: pathname.includes('/clantag'),
          status: clanTagStatus,
        },
        {
          id: 'buttonroles',
          name: 'Buton Rol Sistemi',
          icon: Award,
          href: `/dashboard/${guildId}/buttonroles`,
          active: pathname.includes('/buttonroles'),
          status: buttonRoleStatus,
        },
        {
          id: 'reactionroles',
          name: 'Emoji Rol Sistemi',
          icon: Sparkles,
          href: `/dashboard/${guildId}/reactionroles`,
          active: pathname.includes('/reactionroles'),
          status: reactionRoleStatus,
        },
        {
          id: 'invites',
          name: 'Davet Takip (Invites)',
          icon: Share2,
          href: `/dashboard/${guildId}/invites`,
          active: pathname.includes('/invites'),
          status: invitesStatus,
        },
        {
          id: 'birthdays',
          name: 'Doğum Günü Takvimi',
          icon: Cake,
          href: `/dashboard/${guildId}/birthdays`,
          active: pathname.includes('/birthdays'),
          status: birthdaysStatus,
        },
      ],
    },
    {
      id: 'security',
      name: 'Güvenlik & Moderasyon',
      icon: ShieldCheck,
      badge: 'Güvenlik',
      items: [
        {
          id: 'guard',
          name: 'Anti-Raid & Koruma',
          icon: ShieldCheck,
          href: `/dashboard/${guildId}/guard`,
          active: pathname.includes('/guard'),
          status: guardStatus,
        },
        {
          id: 'captcha',
          name: 'Captcha Doğrulama',
          icon: Shield,
          href: `/dashboard/${guildId}/captcha`,
          active: pathname.includes('/captcha'),
          status: captchaStatus,
        },
        {
          id: 'warnings',
          name: 'Uyarı & Sicil Sistemi',
          icon: AlertTriangle,
          href: `/dashboard/${guildId}/warnings`,
          active: pathname.includes('/warnings'),
          status: warningsStatus,
        },
        {
          id: 'modlog',
          name: 'Güvenlik & Mod-Log',
          icon: ShieldAlert,
          href: `/dashboard/${guildId}/modlog`,
          active: pathname.includes('/modlog'),
          status: modlogStatus,
        },
        {
          id: 'tickets',
          name: 'Destek (Ticket) Sistemi',
          icon: LifeBuoy,
          href: `/dashboard/${guildId}/tickets`,
          active: pathname.includes('/tickets'),
          status: ticketStatus,
        },
      ],
    },
    {
      id: 'channels',
      name: 'Sohbet & Kanallar',
      icon: MessageSquare,
      badge: 'Etkileşim',
      items: [
        {
          id: 'welcome',
          name: 'Giriş & Çıkış Mesajları',
          icon: MessageSquare,
          href: `/dashboard/${guildId}/welcome`,
          active: pathname.includes('/welcome'),
          status: welcomeStatus,
        },
        {
          id: 'autoresponder',
          name: 'Oto Cevaplayıcı',
          icon: MessageCircle,
          href: `/dashboard/${guildId}/autoresponder`,
          active: pathname.includes('/autoresponder'),
          status: autoresponderStatus,
        },
        {
          id: 'custom-commands',
          name: 'Özel Slash Komutlar',
          icon: Terminal,
          href: `/dashboard/${guildId}/custom-commands`,
          active: pathname.includes('/custom-commands'),
          status: customCommandsStatus,
        },
        {
          id: 'media',
          name: 'Sadece Medya Kanalları',
          icon: ImageIcon,
          href: `/dashboard/${guildId}/media`,
          active: pathname.includes('/media'),
          status: mediaStatus,
        },
        {
          id: 'tempvoice',
          name: 'Özel Ses Odası (JTC)',
          icon: Mic,
          href: `/dashboard/${guildId}/tempvoice`,
          active: pathname.includes('/tempvoice'),
          status: tempVoiceStatus,
        },
        {
          id: 'schedules',
          name: 'Zamanlanmış Mesajlar',
          icon: Clock,
          href: `/dashboard/${guildId}/schedules`,
          active: pathname.includes('/schedules'),
          status: schedulesStatus,
        },
        {
          id: 'streams',
          name: 'Canlı Yayın Bildirimi',
          icon: Radio,
          href: `/dashboard/${guildId}/streams`,
          active: pathname.includes('/streams'),
          status: streamsStatus,
        },
      ],
    },
    {
      id: 'economy',
      name: 'Ekonomi & Seviye',
      icon: Coins,
      badge: 'Eğlence',
      items: [
        {
          id: 'economy',
          name: 'Ekonomi & Mağaza',
          icon: Coins,
          href: `/dashboard/${guildId}/economy`,
          active: pathname.includes('/economy'),
          status: economyStatus,
        },
        {
          id: 'giveaways',
          name: 'Çekiliş Sistemi',
          icon: Gift,
          href: `/dashboard/${guildId}/giveaways`,
          active: pathname.includes('/giveaways'),
          status: giveawaysStatus,
        },
        {
          id: 'minigames',
          name: 'Sohbet Oyunları',
          icon: Gamepad2,
          href: `/dashboard/${guildId}/minigames`,
          active: pathname.includes('/minigames'),
          status: minigamesStatus,
        },
        {
          id: 'levels',
          name: 'Seviye & XP Sistemi',
          icon: Zap,
          href: `/dashboard/${guildId}/levels`,
          active: pathname.includes('/levels'),
          status: levelStatus,
        },
        {
          id: 'leaderboard',
          name: 'Liderlik Tablosu',
          icon: Trophy,
          href: `/leaderboard/${guildId}`,
          active: pathname.includes('/leaderboard') || pathname.includes('/leadboard'),
        },
      ],
    },
    {
      id: 'ai-tools',
      name: 'Yapay Zeka & Mimari',
      icon: Wand2,
      badge: 'AI',
      items: [
        {
          id: 'server-builder',
          name: 'AI Sunucu Mimarı',
          icon: Wand2,
          href: `/dashboard/${guildId}/server-builder`,
          active: pathname.includes('/server-builder'),
          status: true,
        },
        {
          id: 'backups',
          name: 'Sunucu Yedekleri',
          icon: Archive,
          href: `/dashboard/${guildId}/backups`,
          active: pathname.includes('/backups'),
        },
        {
          id: 'marketplace',
          name: 'Şablon Marketplace',
          icon: Store,
          href: `/dashboard/${guildId}/marketplace`,
          active: pathname.includes('/marketplace'),
        },
      ],
    },
  ];

  const menuModules = moduleCategories.flatMap((c) => c.items);

  // Comprehensive Search Database for Global Top Search & Navigation
  const searchableItems = [
    { name: 'Genel Bakış', desc: 'Sunucu istatistikleri ve genel özet', href: `/dashboard/${guildId}`, icon: Layout, keywords: ['genel', 'dashboard', 'panel', 'özet', 'istatistik', 'home'] },
    { name: 'Bot Profili', desc: 'Sunucuya özel bot takma adı ve avatarı', href: `/dashboard/${guildId}/bot-profile`, icon: Bot, keywords: ['bot', 'profil', 'isim', 'avatar', 'resim', 'nickname'] },
    { name: 'Mesaj Gönder', desc: 'Kanallara özel veya embed mesaj yayınlama', href: `/dashboard/${guildId}/messages`, icon: Send, keywords: ['mesaj', 'embed', 'duyuru', 'yaz'] },
    { name: 'Emoji & Sticker Yönetimi', desc: 'Sunucu emojisi/stickerı ekleme, düzenleme ve silme', href: `/dashboard/${guildId}/assets`, icon: Smile, keywords: ['emoji', 'sticker', 'çıkartma', 'gif', 'çal', 'ifade'] },
    { name: 'Seviye & XP Sistemi', desc: 'Metin/ses XP kazanımı, seviye atlama ve rol ödülleri', href: `/dashboard/${guildId}/levels`, icon: Zap, keywords: ['seviye', 'xp', 'level', 'rank', 'ödül', 'sıralama', 'ses xp'] },
    { name: 'Liderlik Tablosu', desc: 'Sunucu seviye ve servet sıralaması', href: `/leaderboard/${guildId}`, icon: Trophy, keywords: ['liderlik', 'sıralama', 'leaderboard', 'leadboard', 'kürsü', 'top'] },
    { name: 'Ekonomi & Mağaza', desc: 'Meslekler, blackjack, evlilik, yatırımlar ve pazar', href: `/dashboard/${guildId}/economy`, icon: Coins, keywords: ['ekonomi', 'para', 'coin', 'maaş', 'çalış', 'meslek', 'mağaza', 'market', 'kumar', 'blackjack', 'evlilik'] },
    { name: 'Otorol (Otomatik Rol)', desc: 'Yeni üyelere anında rol verme', href: `/dashboard/${guildId}/autorole`, icon: UserCheck, keywords: ['otorol', 'otomatik rol', 'rol', 'yeni üye', 'giriş rolü'] },
    { name: 'Kayıt Sistemi', desc: 'Butonlu ve yetkili onaylı erkek/kadın kayıt', href: `/dashboard/${guildId}/register`, icon: UserPlus, keywords: ['kayıt', 'register', 'erkek', 'kadın', 'onay', 'üye kayıt'] },
    { name: 'Klan Tag Sistemi', desc: 'İsme tag ekleyenlere otomatik özel rol verme', href: `/dashboard/${guildId}/clantag`, icon: Tag, keywords: ['tag', 'klan', 'klan tag', 'sembol', 'isim'] },
    { name: 'Buton Rol Sistemi', desc: 'Tek tıkla rol alma ve bırakma panelleri', href: `/dashboard/${guildId}/buttonroles`, icon: Award, keywords: ['buton rol', 'button', 'panel', 'rol alma', 'reaksiyon'] },
    { name: 'Emoji Rol Sistemi', desc: 'Mesaj tepkilerine (reaction) tıklayarak otomatik rol alma', href: `/dashboard/${guildId}/reactionroles`, icon: Sparkles, keywords: ['emoji rol', 'reaction', 'tepki', 'rol'] },
    { name: 'Destek (Ticket) Sistemi', desc: 'Özel bilet destek kanalları oluşturma', href: `/dashboard/${guildId}/tickets`, icon: LifeBuoy, keywords: ['ticket', 'destek', 'bilet', 'yardım', 'talep'] },
    { name: 'Giriş & Çıkış Mesajları', desc: 'Hoş geldin ve ayrılış bildirim mesajları', href: `/dashboard/${guildId}/welcome`, icon: MessageSquare, keywords: ['hoş geldin', 'giriş', 'çıkış', 'ayrıldı', 'welcome', 'leave'] },
    { name: 'Oto Cevaplayıcı', desc: 'Tetikleyici kelimelere otomatik hazır yanıtlar', href: `/dashboard/${guildId}/autoresponder`, icon: MessageCircle, keywords: ['oto cevap', 'cevap', 'tetikleyici', 'oto yanıt', 'kelime'] },
    { name: 'Özel Slash Komutlar', desc: 'Sunucuya özel /komut oluşturma ve yönetme', href: `/dashboard/${guildId}/custom-commands`, icon: Terminal, keywords: ['slash', 'komut', 'özel', 'custom', 'command'] },
    { name: 'Anti-Raid & Koruma', desc: 'Spam, küfür, reklam, caps ve bot koruması', href: `/dashboard/${guildId}/guard`, icon: ShieldCheck, keywords: ['guard', 'koruma', 'anti raid', 'spam', 'küfür', 'reklam', 'link', 'güvenlik'] },
    { name: 'Captcha Doğrulama', desc: 'Kanal/DM resimli kod ve Cloudflare Turnstile web doğrulama', href: `/dashboard/${guildId}/captcha`, icon: Shield, keywords: ['captcha', 'doğrulama', 'robot', 'turnstile', 'cloudflare', 'verify'] },
    { name: 'Zamanlanmış Mesajlar', desc: 'Döngülü duyurular ve periyodik havuz mesajları', href: `/dashboard/${guildId}/schedules`, icon: Clock, keywords: ['zamanlanmış', 'otomatik mesaj', 'duyuru', 'zamanlayıcı', 'schedule'] },
    { name: 'Güvenlik & Mod-Log', desc: 'Tüm yetkili işlemleri ve denetim kayıtları', href: `/dashboard/${guildId}/modlog`, icon: ShieldAlert, keywords: ['modlog', 'log', 'denetim', 'güvenlik günlüğü', 'ban log'] },
    { name: 'Doğum Günü Takvimi', desc: 'Otomatik kutlama mesajı, 24s rol ve hediye coin', href: `/dashboard/${guildId}/birthdays`, icon: Cake, keywords: ['doğum günü', 'birthday', 'takvim', 'kutlama', 'pasta'] },
    { name: 'Uyarı & Sicil Sistemi', desc: 'Üye uyarıları, sicil kaydı ve otomatik ceza kademeleri', href: `/dashboard/${guildId}/warnings`, icon: AlertTriangle, keywords: ['uyarı', 'warn', 'sicil', 'timeout', 'jail', 'ceza'] },
    { name: 'Sohbet Oyunları (Kelime & BOM)', desc: 'Kanal tabanlı Kelime Oyunu (TDK) ve BOM sayma oyunu', href: `/dashboard/${guildId}/minigames`, icon: Gamepad2, keywords: ['oyun', 'kelime', 'bom', 'sayma', 'tdk', 'minigame', 'eğlence'] },
    { name: 'Sunucu Yedekleri', desc: 'Canlı sunucu yedekleri alma ve tek tıkla geri yükleme', href: `/dashboard/${guildId}/backups`, icon: Archive, keywords: ['yedek', 'backup', 'snapshot', 'kopya', 'şablon'] },
    { name: 'Şablon Marketplace', desc: 'Topluluk sunucu şablonlarını keşfetme ve kodla paylaşma', href: `/dashboard/${guildId}/marketplace`, icon: Store, keywords: ['marketplace', 'pazar', 'şablon', 'paylaş', 'kod'] },
    { name: 'Canlı Web Player', desc: 'Ses odası müzik çaları ve karaoke şarkı sözleri', href: `/player`, icon: Music, keywords: ['müzik', 'player', 'çalar', 'şarkı', 'karaoke', 'lyrics', 'spicy'] },
  ];

  const filteredSearchResults = searchModule.trim()
    ? searchableItems.filter((item) => {
        const query = searchModule.toLowerCase().trim();
        const inName = item.name.toLowerCase().includes(query);
        const inDesc = item.desc.toLowerCase().includes(query);
        const inKeywords = (item.keywords || []).some((k) => k.toLowerCase().includes(query));
        return inName || inDesc || inKeywords;
      })
    : [];

  const filteredMenuGeneral = searchModule.trim()
    ? menuGeneral.filter((it) => it.name.toLowerCase().includes(searchModule.toLowerCase().trim()))
    : menuGeneral;

  const filteredMenuModules = searchModule.trim()
    ? menuModules.filter((it) => it.name.toLowerCase().includes(searchModule.toLowerCase().trim()))
    : menuModules;

  const filteredCategories = moduleCategories
    .map((cat) => {
      if (!searchModule.trim()) return cat;
      const query = searchModule.toLowerCase().trim();
      const filtered = cat.items.filter((it) => it.name.toLowerCase().includes(query));
      return { ...cat, items: filtered };
    })
    .filter((cat) => cat.items.length > 0);

  const avatarUrl = user?.avatar
    ? user.avatar.startsWith('http')
      ? user.avatar
      : `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
    : null;

  if (loading || !user) {
    return (
      <div className="h-[100dvh] w-full bg-[#09090b] text-zinc-100 flex flex-col items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 animate-spin">
            <RefreshCw className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-400">Oturum doğrulanıyor, lütfen bekleyin...</p>
        </div>
      </div>
    );
  }

  const activeMenuItem =
    menuGeneral.find((i) => i.active) ||
    menuModules.find((i) => i.active) ||
    null;

  return (
    <div className="carbon-dashboard flex h-[100dvh] w-full overflow-hidden bg-[#09090b] text-zinc-100 selection:bg-white/20 selection:text-white">
      {/* Mobil Arka Plan Karartma */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* ================= 1. MODERN TEK-SÜTUNLU CARBON SIDEBAR (MOBİLDE ÇEKMECE) ================= */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[272px] max-w-[85vw] bg-[#0c0c0e] border-r border-white/[0.07] flex flex-col justify-between select-none transition-transform duration-200 ease-out lg:static lg:z-30 lg:w-[256px] lg:shrink-0 lg:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Üst Alan: Sunucu Seçici (Workspace Switcher) */}
        <div className="p-3 border-b border-white/[0.06] relative">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setServerDropdownOpen((v) => !v)}
              className="flex-1 min-w-0 flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/[0.05] transition-colors cursor-pointer text-left"
            >
            <div className="w-8 h-8 rounded-lg bg-[#18181b] border border-white/[0.08] flex items-center justify-center text-zinc-200 font-bold text-xs shrink-0 overflow-hidden">
              {currentGuild?.icon ? (
                <img
                  src={
                    currentGuild.icon.startsWith('http')
                      ? currentGuild.icon
                      : `https://cdn.discordapp.com/icons/${currentGuild.id}/${currentGuild.icon}.png?size=128`
                  }
                  alt=""
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    if (e.currentTarget.nextElementSibling) {
                      e.currentTarget.nextElementSibling.style.display = 'block';
                    }
                  }}
                />
              ) : null}
              <span className={currentGuild?.icon ? 'hidden' : 'block'}>{initials}</span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-zinc-100 truncate leading-tight">
                {currentGuild?.name || 'Sunucu'}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-zinc-500">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>{currentGuild?.memberCount || 0} üye</span>
              </div>
            </div>

            <ChevronDown
              className={`w-4 h-4 text-zinc-500 transition-transform shrink-0 ${
                serverDropdownOpen ? 'rotate-180 text-zinc-300' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Menüyü kapat"
            className="lg:hidden p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          </div>

          {/* Sunucu Değiştirici Açılır Menüsü */}
          {serverDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setServerDropdownOpen(false)}
              />
              <div className="absolute left-3 right-3 top-[calc(100%-4px)] mt-1 rounded-xl bg-[#141416] border border-white/[0.1] shadow-2xl overflow-hidden z-50">
                <div className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 border-b border-white/[0.06]">
                  Sunucular ({guilds.length})
                </div>

                <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                  {guilds.map((g) => {
                    const isSelected = g.id === guildId;
                    const gInitials = (g.name || 'SB')
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase();

                    return (
                      <Link
                        key={g.id}
                        href={`/dashboard/${g.id}`}
                        onClick={() => setServerDropdownOpen(false)}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                          isSelected
                            ? 'bg-white/[0.09] text-white font-semibold'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="w-6 h-6 rounded-md bg-[#1c1c1f] border border-white/[0.08] flex items-center justify-center text-[10px] font-bold shrink-0 overflow-hidden">
                          {g.icon ? (
                            <img
                              src={
                                g.icon.startsWith('http')
                                  ? g.icon
                                  : `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=64`
                              }
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>{gInitials}</span>
                          )}
                        </div>
                        <span className="truncate flex-1">{g.name}</span>
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />}
                      </Link>
                    );
                  })}
                </div>

                <div className="p-1.5 border-t border-white/[0.06] space-y-0.5 bg-[#101012]">
                  <Link
                    href="/dashboard"
                    onClick={() => setServerDropdownOpen(false)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Tüm Sunucular</span>
                  </Link>
                  <a
                    href={BOT_INVITE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Yeni Sunucuya Ekle</span>
                  </a>
                </div>
              </div>
            </>
          )}

          {/* Sidebar İçi Hızlı Filtre */}
          <div className="mt-2.5 relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Modül ara..."
              value={searchModule}
              onChange={(e) => setSearchModule(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#141416] border border-white/[0.07] text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-white/20 transition-colors"
            />
            {searchModule && (
              <button
                type="button"
                onClick={() => setSearchModule('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Orta Alan: Kaydırılabilir Minimal Menü */}
        <div className="flex-1 overflow-y-auto subtle-scroll px-2.5 py-3 space-y-5">
          {/* GENEL */}
          {filteredMenuGeneral.length > 0 && (
            <div className="space-y-0.5">
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Genel
              </div>
              {filteredMenuGeneral.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                      item.active
                        ? 'bg-white/[0.08] text-white'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                    }`}
                  >
                    {item.active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full bg-white" />
                    )}
                    <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-white' : 'text-zinc-500'}`} />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {/* KATEGORİ BAZLI MODÜLLER */}
          {filteredCategories.length > 0 && (
            <div className="space-y-4">
              {filteredCategories.map((category) => {
                const isCollapsed = searchModule.trim() ? false : Boolean(collapsedCategories[category.id]);
                const activeCount = category.items.filter((it) => it.status).length;

                return (
                  <div key={category.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => toggleCategoryCollapse(category.id)}
                      className="w-full flex items-center justify-between px-2.5 py-1 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                        {isCollapsed ? (
                          <ChevronRight className="w-3 h-3 text-zinc-600 group-hover:text-zinc-400" />
                        ) : (
                          <ChevronDown className="w-3 h-3 text-zinc-600 group-hover:text-zinc-400" />
                        )}
                        <span>{category.name}</span>
                      </div>
                      {activeCount > 0 && (
                        <span className="text-[10px] font-medium text-zinc-500 tabular-nums">
                          {activeCount}
                        </span>
                      )}
                    </button>

                    {!isCollapsed && (
                      <div className="space-y-0.5">
                        {category.items.map((item) => {
                          const Icon = item.icon;
                          if (item.soon) {
                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] text-zinc-600 cursor-not-allowed"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Icon className="w-4 h-4 shrink-0 text-zinc-700" />
                                  <span className="truncate">{item.name}</span>
                                </div>
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/[0.04] text-zinc-500">
                                  Yakında
                                </span>
                              </div>
                            );
                          }

                          return (
                            <Link
                              key={item.id}
                              href={item.href}
                              className={`relative flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                                item.active
                                  ? 'bg-white/[0.08] text-white'
                                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                              }`}
                            >
                              {item.active && (
                                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full bg-white" />
                              )}
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-white' : 'text-zinc-500'}`} />
                                <span className="truncate">{item.name}</span>
                              </div>
                              {item.status && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                                  title="Aktif"
                                />
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {searchModule.trim() && filteredMenuGeneral.length === 0 && filteredMenuModules.length === 0 && (
            <div className="px-3 py-6 text-center">
              <p className="text-xs text-zinc-600">Eşleşen modül bulunamadı.</p>
            </div>
          )}
        </div>

        {/* Alt Alan: Kullanıcı Profili & Çıkış */}
        <div className="p-2.5 border-t border-white/[0.06]">
          {user && (
            <div className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-white/[0.03] transition-colors">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-[#18181b] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        if (e.currentTarget.nextElementSibling) {
                          e.currentTarget.nextElementSibling.style.display = 'flex';
                        }
                      }}
                    />
                  ) : null}
                  <span
                    className={`text-[11px] font-bold text-zinc-300 items-center justify-center ${
                      avatarUrl ? 'hidden' : 'flex'
                    }`}
                  >
                    {(user.global_name || user.username || 'U')[0]}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-200 truncate">
                    {user.global_name || user.username}
                  </div>
                  <div className="text-[10px] text-zinc-500 truncate">Midnight v2.4</div>
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
                  window.location.href = '/login';
                }}
                title="Çıkış Yap"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ================= 2. ANA İÇERİK ALANI ================= */}
      <div className="flex-1 min-w-0 flex flex-col h-[100dvh] overflow-y-auto overflow-x-hidden bg-[#09090b]">
        {/* Minimal Üst Şerit */}
        <header className="sticky top-0 z-20 w-full h-12 shrink-0 border-b border-white/[0.06] bg-[#09090b]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-zinc-500 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Menüyü aç"
              className="lg:hidden p-1.5 -ml-1 rounded-lg bg-[#141416] border border-white/[0.08] text-zinc-200 hover:text-white shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <Link
              href={`/dashboard/${guildId}`}
              className={`hover:text-zinc-200 transition-colors truncate ${
                activeMenuItem ? 'hidden sm:inline' : 'inline font-medium text-zinc-200'
              }`}
            >
              {currentGuild?.name || 'Sunucu'}
            </Link>
            {activeMenuItem && (
              <>
                <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-zinc-700 shrink-0" />
                <span className="text-zinc-200 font-medium truncate">{activeMenuItem.name}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#141416] hover:bg-[#1c1c1f] text-zinc-300 hover:text-white text-xs font-medium border border-white/[0.08] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="hidden sm:inline">Botu Davet Et</span>
              <span className="sm:hidden">Davet</span>
            </a>
            <a
              href="https://discord.gg/jgD83WChw"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#141416] hover:bg-[#1c1c1f] text-zinc-300 hover:text-white text-xs font-medium border border-white/[0.08] transition-colors whitespace-nowrap shrink-0"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="hidden sm:inline">Destek</span>
            </a>
          </div>
        </header>

        {/* Sayfa İçeriği */}
        <main key={pathname} className="flex-1 overflow-x-hidden animate-fadeIn">
          {children}
        </main>
      </div>
    </div>
  );
}
