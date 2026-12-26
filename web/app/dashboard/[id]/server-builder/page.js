'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'next/navigation';
import {
  Wand2,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Hash,
  Volume2,
  Shield,
  Trash2,
  Plus,
  Sliders,
  Layers,
  Crown,
  Lock,
  Download,
  Upload,
  Server,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Play,
  Settings2,
  UserCheck,
  UserX,
  X,
  Radio,
  Search,
  Archive,
  Share2,
  Globe,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import { usePanel } from '@/components/dashboard/PanelProvider';

const MARKETPLACE_CATEGORIES = [
  'Oyun & Espor',
  'Topluluk',
  'Yazılım',
  'Anime & Kültür',
  'Eğitim',
  'Yaratıcı',
  'Diğer',
];

const BOT_FEATURES_CATALOG = [
  { key: 'autorole', label: 'Otorol (Otomatik Rol)', desc: 'Sunucuya yeni katılan üyelere otomatik rol verir.', group: 'Topluluk' },
  { key: 'welcome', label: 'Hoş Geldin Mesajı', desc: 'Yeni katılan üyeler için karşılama mesajı gönderir.', group: 'Sohbet' },
  { key: 'leave', label: 'Ayrılış Mesajı', desc: 'Sunucudan ayrılan üyeler için veda mesajı gönderir.', group: 'Sohbet' },
  { key: 'register', label: 'Kayıt Sistemi', desc: 'Yetkili onaylı veya cinsiyet/yaş tabanlı üye kaydı.', group: 'Topluluk' },
  { key: 'clantag', label: 'Klan Tag Sistemi', desc: 'Kullanıcı adında veya profilinde tag olanlara rol verir.', group: 'Topluluk' },
  { key: 'invites', label: 'Davet Takip (Invites)', desc: 'Üyelerin davet sayısını ve davet ödüllerini takip eder.', group: 'Topluluk' },
  { key: 'birthday', label: 'Doğum Günü Takvimi', desc: 'Üyelerin doğum günlerinde otomatik kutlama ve ödül.', group: 'Topluluk' },
  { key: 'captcha', label: 'Captcha Doğrulama', desc: 'Yeni üyelere PNG kod veya Cloudflare Turnstile doğrulaması.', group: 'Güvenlik' },
  { key: 'guard', label: 'Anti-Raid & Koruma', desc: 'Spam, reklam, küfür, fake hesap ve limit koruması.', group: 'Güvenlik' },
  { key: 'warnings', label: 'Uyarı & Sicil Sistemi', desc: 'Eşik bazlı otomatik ceza ve üye sicil geçmişi.', group: 'Güvenlik' },
  { key: 'modlog', label: 'Güvenlik & Mod-Log', desc: 'Mesaj, rol, kanal, yasaklama ve ses hareketlerini loglar.', group: 'Güvenlik' },
  { key: 'ticket', label: 'Destek (Ticket) Sistemi', desc: 'Kategorili destek talebi paneli ve transcript arşivi.', group: 'Güvenlik' },
  { key: 'tempvoice', label: 'Özel Ses Odaları (JTC)', desc: 'Tek tıkla geçici özel ses kanalı oluşturma.', group: 'Sohbet' },
  { key: 'economy', label: 'Ekonomi & Mağaza', desc: 'Sanal para, günlük ödül, çalışma, bahis ve rol mağazası.', group: 'Eğlence' },
  { key: 'levels', label: 'Seviye & XP Sistemi', desc: 'Sohbet ve ses XP takibi, seviye rol ödülleri.', group: 'Eğlence' },
  { key: 'wordgame', label: 'Kelime Oyunu', desc: 'TDK doğrulamalı kelime türetme sohbet oyunu.', group: 'Eğlence' },
  { key: 'bombgame', label: 'BOM Sayma Oyunu', desc: 'Belirlenen sayı/rakam katlarında BOM yazılan sayma oyunu.', group: 'Eğlence' },
];

const AVAILABLE_PERMISSIONS = [
  {
    key: 'Administrator',
    label: '👑 Yönetici (Tüm Yetkiler)',
    desc: 'Sunucudaki tüm izinleri ve kanalları bypass eder',
    danger: true,
  },
  {
    key: 'ManageGuild',
    label: '⚙️ Sunucuyu Yönet',
    desc: 'Sunucu adı ve temel ayarlarını düzenler',
  },
  {
    key: 'ManageRoles',
    label: '🛡️ Rolleri Yönet',
    desc: 'Altındaki rolleri düzenler ve üyelere atar',
  },
  {
    key: 'ManageChannels',
    label: '📁 Kanalları Yönet',
    desc: 'Kanal ve kategori oluşturur, düzenler, siler',
  },
  {
    key: 'KickMembers',
    label: '👢 Üyeleri At',
    desc: 'Kullanıcıları sunucudan atabilir',
  },
  {
    key: 'BanMembers',
    label: '🔨 Üyeleri Yasakla',
    desc: 'Kullanıcıları sunucudan kalıcı yasaklar',
    danger: true,
  },
  {
    key: 'ManageMessages',
    label: '🧹 Mesajları Yönet',
    desc: 'Başkalarının mesajlarını silebilir ve sabitleyebilir',
  },
  {
    key: 'MentionEveryone',
    label: '📢 @everyone Etiketle',
    desc: '@everyone ve @here etiketlerini kullanabilir',
  },
  {
    key: 'MuteMembers',
    label: '🔇 Seste Sustur',
    desc: 'Ses kanallarındaki üyeleri susturabilir',
  },
  {
    key: 'DeafenMembers',
    label: '🔕 Seste Sağırlaştır',
    desc: 'Ses kanallarındaki üyeleri sağırlaştırabilir',
  },
  {
    key: 'MoveMembers',
    label: '🔀 Üyeleri Taşı',
    desc: 'Üyeleri farklı ses kanallarına taşıyabilir',
  },
  {
    key: 'ManageNicknames',
    label: '🏷️ Kullanıcı Adlarını Yönet',
    desc: 'Üyelerin sunucu takma adlarını değiştirebilir',
  },
  {
    key: 'ViewAuditLog',
    label: '📜 Denetim Kaydını Gör',
    desc: 'Sunucu denetim geçmişini inceleyebilir',
  },
  {
    key: 'ViewChannel',
    label: '👁️ Kanalları Gör',
    desc: 'Kanalları görüntüleyebilir',
  },
  {
    key: 'SendMessages',
    label: '💬 Mesaj Gönder',
    desc: 'Metin kanallarına mesaj yazabilir',
  },
  {
    key: 'AttachFiles',
    label: '📎 Dosya / Medya Yükle',
    desc: 'Resim, video ve dosya gönderebilir',
  },
  {
    key: 'Connect',
    label: '🔊 Sese Bağlan',
    desc: 'Ses kanallarına giriş yapabilir',
  },
  {
    key: 'Speak',
    label: '🎙️ Seste Konuş',
    desc: 'Ses odalarında mikrofon açabilir',
  },
  {
    key: 'Stream',
    label: '🖥️ Ekran Paylaşımı',
    desc: 'Ses kanallarında ekran veya kamera açabilir',
  },
];

const MOD_PERMISSIONS = [
  'ViewChannel',
  'SendMessages',
  'AttachFiles',
  'Connect',
  'Speak',
  'Stream',
  'ManageMessages',
  'MuteMembers',
  'DeafenMembers',
  'MoveMembers',
  'KickMembers',
];

const MEMBER_PERMISSIONS = [
  'ViewChannel',
  'SendMessages',
  'AttachFiles',
  'Connect',
  'Speak',
  'Stream',
];

const CHANNEL_TEXT_PERMISSIONS = [
  {
    key: 'ViewChannel',
    label: '👁️ Kanalı Görüntüle',
    desc: 'Kanalı listede görebilir',
  },
  {
    key: 'SendMessages',
    label: '💬 Mesaj Gönder',
    desc: 'Kanala metin mesajı yazabilir',
  },
  {
    key: 'EmbedLinks',
    label: '🔗 Bağlantı Ekle',
    desc: 'Gönderilen linklerin önizlemesi görünür',
  },
  {
    key: 'AttachFiles',
    label: '🖼️ Dosya / Resim Ekle',
    desc: 'Resim, video ve dosya yükleyebilir',
  },
  {
    key: 'AddReactions',
    label: '😀 Tepki Ekle',
    desc: 'Mesajlara yeni emoji tepkisi ekleyebilir',
  },
  {
    key: 'UseExternalEmojis',
    label: '✨ Harici Emoji Kullan',
    desc: 'Başka sunuculardaki emojileri kullanabilir',
  },
  {
    key: 'UseExternalStickers',
    label: '🏷️ Harici Çıkartma',
    desc: 'Başka sunuculardaki çıkartmaları kullanabilir',
  },
  {
    key: 'MentionEveryone',
    label: '📢 @everyone Etiketle',
    desc: 'Herkesi veya rolleri etiketleyebilir',
  },
  {
    key: 'ReadMessageHistory',
    label: '📜 Mesaj Geçmişi',
    desc: 'Önceki mesajları okuyabilir',
  },
  {
    key: 'CreatePublicThreads',
    label: '🧵 Alt Başlık Oluştur',
    desc: 'Kanalda yeni alt başlık (thread) açabilir',
  },
  {
    key: 'SendMessagesInThreads',
    label: '💬 Alt Başlıklara Yaz',
    desc: 'Açık alt başlıklara mesaj yazabilir',
  },
  {
    key: 'ManageMessages',
    label: '🧹 Mesajları Yönet',
    desc: 'Başkalarının mesajlarını silebilir/sabitleyebilir',
  },
];

const CHANNEL_VOICE_PERMISSIONS = [
  {
    key: 'ViewChannel',
    label: '👁️ Kanalı Görüntüle',
    desc: 'Ses odasını listede görebilir',
  },
  {
    key: 'Connect',
    label: '🔊 Sese Bağlan',
    desc: 'Ses odasına giriş yapabilir',
  },
  {
    key: 'Speak',
    label: '🎙️ Konuş',
    desc: 'Mikrofonunu açıp konuşabilir',
  },
  {
    key: 'Stream',
    label: '🖥️ Ekran Paylaş / Yayın',
    desc: 'Ekran paylaşımı ve kamera açabilir',
  },
  {
    key: 'UseVAD',
    label: '🎧 Ses Eylemini Kullan',
    desc: 'Bas-konuş olmadan otomatik konuşabilir',
  },
  {
    key: 'MuteMembers',
    label: '🔇 Üyeleri Sustur',
    desc: 'Odadaki diğer kişilerin mikrofonunu kapatabilir',
  },
  {
    key: 'MoveMembers',
    label: '🔀 Üyeleri Taşı',
    desc: 'Üyeleri başka ses odalarına taşıyabilir',
  },
];

const PRESET_PROMPTS = [
  {
    label: '🎮 Valorant & FPS Espor',
    prompt:
      'Türk Valorant ve rekabetçi FPS oyuncuları için profesyonel espor sunucusu. Turnuva odaları, duo/trio/squad ses kanalları, rank rolleri (Demir-Radyant), klip paylaşımı ve kurallar olsun.',
  },
  {
    label: '☕ Samimi Sohbet & Kafe',
    prompt:
      'Sıcak, samimi bir sohbet ve topluluk sunucusu. Gece sohbeti, müzik dinleme odaları, itiraf kanalı, fotoğraf köşesi, burç ve eğlenceli roller olsun.',
  },
  {
    label: '💻 Yazılım & Kodlama',
    prompt:
      'Yazılımcılar ve teknoloji meraklıları için akademi sunucusu. Python, JavaScript, Web Geliştirme, Proje Tanıtım, Hata Çözüm kanalları ve Junior-Senior seviye rolleri olsun.',
  },
  {
    label: '⛏️ Minecraft SMP & Survival',
    prompt:
      'Minecraft SMP sunucusu için klan odaları, ticaret kanalı, pazar yeri, sunucu duyuruları, whitelist başvuru ve VIP rolleri içeren şık bir yapı.',
  },
  {
    label: '🎵 Müzik, Sanat & Chill',
    prompt:
      'Müzik dinleme, beste yapma, çizim ve podcast kanallarını barındıran chill bir sanatçı topluluğu sunucusu.',
  },
];

export default function ServerBuilderDashboardPage() {
  const { confirm } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);

  // AI Prompt State
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const [revising, setRevising] = useState(false);

  // Aktif Sunucu Şablonu
  const [structure, setStructure] = useState(null);

  // Editör Sekmesi: 'channels' | 'roles'
  const [activeTab, setActiveTab] = useState('channels');

  // Genişletilmiş İzin Düzenleme Panelleri
  const [expandedRoleIndex, setExpandedRoleIndex] = useState(null);
  const [editingChannelModal, setEditingChannelModal] = useState(null); // { catIdx, chIdx } | null
  const [selectedOverrideRoleByChannel, setSelectedOverrideRoleByChannel] =
    useState({});
  const [collapsedCategories, setCollapsedCategories] = useState({});
  const [channelSearch, setChannelSearch] = useState('');
  const [showGeneratorPanel, setShowGeneratorPanel] = useState(false);

  // Hızlı Yedekleme & Yayınlama (Publish) Modal State
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishForm, setPublishForm] = useState({
    name: '',
    description: '',
    category: 'Topluluk',
    tagsText: '',
    isPublic: true,
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setEditingChannelModal(null);
        setPublishModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Dosya Yükleme (JSON Upload)
  const fileInputRef = useRef(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [fetchingCurrent, setFetchingCurrent] = useState(false);

  // Kurulum Durumu
  const [installMode, setInstallMode] = useState('APPEND'); // 'APPEND' | 'CLEAN_INSTALL'
  const [deleteMissingChannels, setDeleteMissingChannels] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyResult, setApplyResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
        if (detailsRes.ok) {
          const detailsData = await detailsRes.json();
          setGuildDetails(detailsData);
        }
      } catch (err) {
        console.error('Sunucu detayları yüklenemedi:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [guildId]);

  const guild = guildDetails?.guild;

  // Yedekler / Marketplace sayfasından seçilen şablonu editöre yükle
  useEffect(() => {
    if (!guildId || typeof window === 'undefined') return;
    try {
      const raw = sessionStorage.getItem(`midnight_sb_import_${guildId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        sessionStorage.removeItem(`midnight_sb_import_${guildId}`);
        if (parsed?.structure) {
          setStructure(parsed.structure);
          setShowGeneratorPanel(false);
          setSuccessMsg(
            `"${parsed.label || parsed.structure.serverName || 'Şablon'}" editöre yüklendi!`
          );
          setTimeout(() => setSuccessMsg(null), 5000);
        }
      }
    } catch {}
  }, [guildId]);

  const handleCreateDraftBackup = async () => {
    if (!structure) return;
    setCreatingBackup(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder/backups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-draft',
          name: `${structure.serverName || 'Taslak'} Yedeği`,
          description: 'AI Sunucu Mimarı editör taslağı',
          structure,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.backup) {
        setSuccessMsg(`"${data.backup.name}" Sunucu Yedekleri sayfasına kaydedildi.`);
        setTimeout(() => setSuccessMsg(null), 5000);
      } else {
        setErrorMsg(data.error || 'Yedek oluşturulamadı.');
      }
    } catch (err) {
      setErrorMsg('Yedekleme hatası: ' + err.message);
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleOpenPublishModal = () => {
    if (!structure) return;
    setPublishForm({
      name: structure.serverName || '',
      description: structure.description || '',
      category: 'Topluluk',
      tagsText: '',
      isPublic: true,
    });
    setPublishModalOpen(true);
  };

  const handlePublishTemplate = async (e) => {
    e.preventDefault();
    if (!structure) return;
    setPublishing(true);
    setErrorMsg(null);
    try {
      const tags = publishForm.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6);

      const res = await fetch(`/api/guilds/${guildId}/server-builder/marketplace`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish',
          name: publishForm.name.trim() || structure.serverName,
          description: publishForm.description.trim(),
          category: publishForm.category,
          tags,
          isPublic: publishForm.isPublic,
          structure,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.template) {
        setPublishModalOpen(false);
        setSuccessMsg(
          `Şablon Marketplace'te yayınlandı! Paylaşım kodunuz: ${data.template.shareCode}`
        );
      } else {
        setErrorMsg(data.error || 'Şablon yayınlanamadı.');
      }
    } catch (err) {
      setErrorMsg('Paylaşım hatası: ' + err.message);
    } finally {
      setPublishing(false);
    }
  };

  // AI ile Şablon Üret
  const handleGenerate = async (customPrompt) => {
    const textToUse = customPrompt || prompt;
    if (!textToUse.trim()) return;

    setGenerating(true);
    setErrorMsg(null);
    setApplyResult(null);

    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          prompt: textToUse,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.structure) {
        setStructure(data.structure);
      } else {
        setErrorMsg(data.error || 'Şablon oluşturulamadı.');
      }
    } catch (err) {
      setErrorMsg('Bağlantı hatası: ' + err.message);
    } finally {
      setGenerating(false);
    }
  };

  // AI ile Revize Et
  const handleRevise = async () => {
    if (!revisionPrompt.trim() || !structure) return;

    setRevising(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          currentStructure: structure,
          revisionPrompt: revisionPrompt,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.structure) {
        setStructure(data.structure);
        setRevisionPrompt('');
      } else {
        setErrorMsg(data.error || 'Revizyon yapılamadı.');
      }
    } catch (err) {
      setErrorMsg('Revizyon hatası: ' + err.message);
    } finally {
      setRevising(false);
    }
  };

  // Mevcut Canlı Discord Sunucu Yapısını Çek & Editöre Yükle
  const handleFetchCurrentServer = async () => {
    setFetchingCurrent(true);
    setErrorMsg(null);
    setApplyResult(null);

    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'fetch-current' }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.structure) {
        setStructure(data.structure);
        setShowGeneratorPanel(false);
        const totalCh =
          data.structure.categories?.reduce(
            (acc, c) => acc + (c.channels?.length || 0),
            0
          ) || 0;
        setSuccessMsg(
          `"${data.structure.serverName}" mevcut sunucu yapısı başarıyla editöre aktarıldı! (${data.structure.roles.length} Rol, ${totalCh} Kanal). Şimdi yapay zeka ile revize edebilir veya düzenleyebilirsiniz.`
        );
        setTimeout(() => setSuccessMsg(null), 8000);
      } else {
        setErrorMsg(data.error || 'Mevcut sunucu yapısı alınamadı.');
      }
    } catch (err) {
      setErrorMsg(
        'Mevcut sunucu yapısı çekilirken bağlantı hatası oluştu: ' +
          err.message
      );
    } finally {
      setFetchingCurrent(false);
    }
  };

  // Sunucuya Aktar / Canlı Kur
  const handleApply = async () => {
    if (!structure) return;
    const clean = installMode === 'CLEAN_INSTALL';
    const ok = await confirm(
      clean
        ? {
            title: 'Temiz kurulum başlatılsın mı?',
            text: 'Mevcut tüm kanallar ve yönetilebilir eski roller silinecek, ardından şablon sıfırdan kurulacak.\n\nBu işlem geri alınamaz.',
            confirmLabel: 'Sil ve kur',
            danger: true,
          }
        : deleteMissingChannels
        ? {
            title: 'Şablonda olmayan kanallar silinsin mi?',
            text: 'Şablonda olmayan kanallar ve kategoriler Discord sunucusundan silinecek. Şablonda kalan kanallar ve mesajlar korunacak.',
            confirmLabel: 'Sil ve kur',
            danger: true,
          }
        : {
            title: 'Kurulum başlatılsın mı?',
            text: 'Şablon, mevcut kanalların ve rollerin üzerine eklenecek.',
            confirmLabel: 'Kurulumu başlat',
          }
    );
    if (!ok) return;

    setApplying(true);
    setApplyResult(null);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'apply',
          structure: structure,
          mode: installMode,
          ...(installMode === 'CLEAN_INSTALL'
            ? { confirmCleanInstall: true, confirmGuildId: guildId }
            : { deleteMissingChannels }),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setApplyResult(data);
      } else {
        setErrorMsg(data.error || 'Kurulum başarısız oldu.');
      }
    } catch (err) {
      setErrorMsg('Kurulum hatası: ' + err.message);
    } finally {
      setApplying(false);
    }
  };

  // JSON Olarak İndir
  const handleDownloadJson = () => {
    if (!structure) return;
    const blob = new Blob([JSON.stringify(structure, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${structure.serverName || 'discord-template'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // MANUEL EDİT METODLARI
  const handleAddCategory = () => {
    if (!structure) return;
    const updated = {
      ...structure,
      categories: [
        ...structure.categories,
        {
          name: '📁・YENİ KATEGORİ',
          channels: [
            { name: 'yeni-kanal', type: 'GUILD_TEXT', readOnly: false },
          ],
        },
      ],
    };
    setStructure(updated);
  };

  const handleRemoveCategory = (catIdx) => {
    if (!structure) return;
    const updatedCategories = [...structure.categories];
    updatedCategories.splice(catIdx, 1);
    setStructure({ ...structure, categories: updatedCategories });
  };

  const handleUpdateCategoryName = (catIdx, newName) => {
    if (!structure) return;
    const updatedCategories = [...structure.categories];
    updatedCategories[catIdx].name = newName;
    setStructure({ ...structure, categories: updatedCategories });
  };

  const handleAddChannel = (catIdx) => {
    if (!structure) return;
    const updatedCategories = [...structure.categories];
    updatedCategories[catIdx].channels.push({
      name: 'yeni-kanal',
      type: 'GUILD_TEXT',
      readOnly: false,
    });
    setStructure({ ...structure, categories: updatedCategories });
  };

  const handleRemoveChannel = (catIdx, chIdx) => {
    if (!structure) return;
    const updatedCategories = [...structure.categories];
    updatedCategories[catIdx].channels.splice(chIdx, 1);
    setStructure({ ...structure, categories: updatedCategories });
  };

  const handleUpdateChannel = (catIdx, chIdx, updates) => {
    if (!structure) return;
    const updatedCategories = [...structure.categories];
    updatedCategories[catIdx].channels[chIdx] = {
      ...updatedCategories[catIdx].channels[chIdx],
      ...updates,
    };
    setStructure({ ...structure, categories: updatedCategories });
  };

  const handleAddRole = () => {
    if (!structure) return;
    const updated = {
      ...structure,
      roles: [
        ...structure.roles,
        {
          name: 'Yeni Rol',
          color: '#5865F2',
          hoist: true,
        },
      ],
    };
    setStructure(updated);
  };

  const handleRemoveRole = (roleIdx) => {
    if (!structure) return;
    const updatedRoles = [...structure.roles];
    updatedRoles.splice(roleIdx, 1);
    setStructure({ ...structure, roles: updatedRoles });
  };

  const handleUpdateRole = (roleIdx, updates) => {
    if (!structure) return;
    const updatedRoles = [...structure.roles];
    updatedRoles[roleIdx] = {
      ...updatedRoles[roleIdx],
      ...updates,
    };
    setStructure({ ...structure, roles: updatedRoles });
  };

  const handleToggleRolePermission = (roleIdx, permKey) => {
    if (!structure) return;
    const currentRole = structure.roles[roleIdx];
    const currentPerms = Array.isArray(currentRole.permissions)
      ? [...currentRole.permissions]
      : [];
    const exists = currentPerms.includes(permKey);
    const newPerms = exists
      ? currentPerms.filter((p) => p !== permKey)
      : [...currentPerms, permKey];
    handleUpdateRole(roleIdx, { permissions: newPerms });
  };

  const handleSetRolePreset = (roleIdx, preset) => {
    if (!structure) return;
    if (preset === 'ALL') {
      handleUpdateRole(roleIdx, { permissions: ['Administrator'] });
    } else if (preset === 'MOD') {
      handleUpdateRole(roleIdx, { permissions: MOD_PERMISSIONS });
    } else if (preset === 'MEMBER') {
      handleUpdateRole(roleIdx, { permissions: MEMBER_PERMISSIONS });
    } else if (preset === 'CLEAR') {
      handleUpdateRole(roleIdx, { permissions: [] });
    }
  };

  const handleToggleBotFeature = (featureKey) => {
    if (!structure) return;
    const currentFeatures = structure.botFeatures && typeof structure.botFeatures === 'object'
      ? { ...structure.botFeatures }
      : {};
    const existing = currentFeatures[featureKey];
    const isEnabled = typeof existing === 'boolean' ? existing : Boolean(existing?.enabled);
    currentFeatures[featureKey] = {
      ...(existing && typeof existing === 'object' ? existing : {}),
      enabled: !isEnabled,
    };
    setStructure({ ...structure, botFeatures: currentFeatures });
  };

  const handleToggleChannelAllowedRole = (catIdx, chIdx, roleName) => {
    if (!structure) return;
    const ch = structure.categories[catIdx].channels[chIdx];
    const currentAllowed = Array.isArray(ch.allowedRoles)
      ? [...ch.allowedRoles]
      : [];
    const currentDenied = Array.isArray(ch.deniedRoles)
      ? [...ch.deniedRoles]
      : [];
    const exists = currentAllowed.includes(roleName);
    const updatedAllowed = exists
      ? currentAllowed.filter((r) => r !== roleName)
      : [...currentAllowed, roleName];
    const updatedDenied = !exists
      ? currentDenied.filter((r) => r !== roleName)
      : currentDenied;
    handleUpdateChannel(catIdx, chIdx, {
      allowedRoles: updatedAllowed,
      deniedRoles: updatedDenied,
    });
  };

  const handleToggleChannelDeniedRole = (catIdx, chIdx, roleName) => {
    if (!structure) return;
    const ch = structure.categories[catIdx].channels[chIdx];
    const currentAllowed = Array.isArray(ch.allowedRoles)
      ? [...ch.allowedRoles]
      : [];
    const currentDenied = Array.isArray(ch.deniedRoles)
      ? [...ch.deniedRoles]
      : [];
    const exists = currentDenied.includes(roleName);
    const updatedDenied = exists
      ? currentDenied.filter((r) => r !== roleName)
      : [...currentDenied, roleName];
    const updatedAllowed = !exists
      ? currentAllowed.filter((r) => r !== roleName)
      : currentAllowed;
    handleUpdateChannel(catIdx, chIdx, {
      allowedRoles: updatedAllowed,
      deniedRoles: updatedDenied,
    });
  };

  const handleSetChannelRoleOverride = (
    catIdx,
    chIdx,
    roleName,
    permKey,
    nextState
  ) => {
    if (!structure) return;
    const ch = structure.categories[catIdx].channels[chIdx];
    const currentOverrides = { ...(ch.roleOverrides || {}) };
    const roleObj = currentOverrides[roleName] || { allow: [], deny: [] };

    let nextAllow = (Array.isArray(roleObj.allow) ? roleObj.allow : []).filter(
      (k) => k !== permKey
    );
    let nextDeny = (Array.isArray(roleObj.deny) ? roleObj.deny : []).filter(
      (k) => k !== permKey
    );

    if (nextState === 'allow') {
      nextAllow = [...nextAllow, permKey];
    } else if (nextState === 'deny') {
      nextDeny = [...nextDeny, permKey];
    }

    if (nextAllow.length === 0 && nextDeny.length === 0) {
      delete currentOverrides[roleName];
    } else {
      currentOverrides[roleName] = { allow: nextAllow, deny: nextDeny };
    }

    handleUpdateChannel(catIdx, chIdx, { roleOverrides: currentOverrides });
  };

  const handleResetChannelRoleOverride = (catIdx, chIdx, roleName) => {
    if (!structure) return;
    const ch = structure.categories[catIdx].channels[chIdx];
    const currentOverrides = { ...(ch.roleOverrides || {}) };
    delete currentOverrides[roleName];
    handleUpdateChannel(catIdx, chIdx, { roleOverrides: currentOverrides });
  };

  // Dışarıdan JSON Şablon Yükleme
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target.result;
        const parsed = JSON.parse(content);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Dosya geçerli bir JSON objesi içermiyor.');
        }

        const normalized = {
          serverName:
            parsed.serverName ||
            file.name.replace(/\.[^/.]+$/, '') ||
            'Yüklenen Discord Sunucusu',
          description: parsed.description || '',
          roles: Array.isArray(parsed.roles) ? parsed.roles : [],
          categories: Array.isArray(parsed.categories) ? parsed.categories : [],
        };

        setStructure(normalized);
        setShowGeneratorPanel(false);
        setErrorMsg(null);
        setSuccessMsg(
          `"${file.name}" şablonu başarıyla yüklendi! (${normalized.roles.length} Rol, ${normalized.categories.length} Kategori)`
        );
        setTimeout(() => setSuccessMsg(null), 6000);
      } catch (err) {
        setErrorMsg('Şablon yükleme hatası: ' + err.message);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Dosya okunurken bir hata oluştu.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const totalChannelsCount =
    structure?.categories?.reduce(
      (acc, cat) => acc + (cat.channels?.length || 0),
      0
    ) || 0;

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn text-zinc-100">
      {/* Üst Kontrol Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-2.5">
            <Wand2 className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-xs font-medium text-zinc-200">
              AI Sunucu Mimarı
            </span>
            {guild?.name && (
              <>
                <span className="text-zinc-600">•</span>
                <span className="text-[12px] text-zinc-400 truncate max-w-[160px]">
                  {guild.name}
                </span>
              </>
            )}
          </div>

          {structure && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-[12px] font-mono text-zinc-300">
              {structure.roles?.length || 0} Rol • {totalChannelsCount} Kanal
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            accept=".json,application/json"
            onChange={handleFileUpload}
            className="hidden"
          />

          {structure && (
            <button
              type="button"
              onClick={() => setShowGeneratorPanel((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                showGeneratorPanel
                  ? 'bg-white text-zinc-950 border-white font-semibold'
                  : 'bg-[#18181b] hover:bg-[#222226] text-zinc-200 border-white/[0.08]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{showGeneratorPanel ? 'Editöre Dön' : 'Yeni Tasarım'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleFetchCurrentServer}
            disabled={fetchingCurrent || loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            title="Mevcut Discord sunucu rol ve kanallarını editöre çeker"
          >
            {fetchingCurrent ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            ) : (
              <Server className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>
              {fetchingCurrent ? 'Çekiliyor...' : 'Mevcut Sunucumu Çek'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-zinc-400" />
            <span>JSON Yükle</span>
          </button>

          {structure && (
            <>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium transition-colors cursor-pointer"
                title="Şablonu JSON olarak indir"
              >
                <Download className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden md:inline">JSON İndir</span>
              </button>

              <button
                type="button"
                onClick={handleCreateDraftBackup}
                disabled={creatingBackup}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                title="Mevcut editör taslağını Sunucu Yedekleri'ne kaydet"
              >
                <Archive className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden md:inline">Yedekle</span>
              </button>

              <button
                type="button"
                onClick={handleOpenPublishModal}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
                title="Şablonu Marketplace'te paylaş"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Paylaş</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bildirim Bannerları */}
      {successMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex items-center gap-2.5 text-xs font-medium animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-center gap-2.5 text-xs font-medium animate-fadeIn">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {applyResult && (
        <div className="space-y-3 animate-fadeIn">
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-200 space-y-1.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Sunucu Senkronizasyonu Başarıyla Tamamlandı</span>
            </div>
            <p className="text-emerald-200/90 leading-relaxed">
              {applyResult.rolesCreated > 0 && (
                <span>
                  <strong>{applyResult.rolesCreated}</strong> yeni rol
                  oluşturuldu.{' '}
                </span>
              )}
              {applyResult.rolesUpdated > 0 && (
                <span>
                  <strong>{applyResult.rolesUpdated}</strong> rolün ayarları
                  güncellendi.{' '}
                </span>
              )}
              {applyResult.categoriesCreated > 0 && (
                <span>
                  <strong>{applyResult.categoriesCreated}</strong> yeni kategori
                  eklendi.{' '}
                </span>
              )}
              {applyResult.channelsCreated > 0 && (
                <span>
                  <strong>{applyResult.channelsCreated}</strong> yeni kanal
                  açıldı.{' '}
                </span>
              )}
              {applyResult.channelsUpdated > 0 && (
                <span>
                  <strong>{applyResult.channelsUpdated}</strong> kanalın
                  izinleri ve ayarları senkronize edildi.{' '}
                </span>
              )}
              {applyResult.channelsDeleted > 0 && (
                <span>
                  <strong>{applyResult.channelsDeleted}</strong> fazla kanal silindi.{' '}
                </span>
              )}
              {applyResult.featuresUpdated > 0 && (
                <span>
                  <strong>{applyResult.featuresUpdated}</strong> bot özelliği güncellendi.{' '}
                </span>
              )}
              {applyResult.rolesDeleted > 0 && (
                <span>({applyResult.rolesDeleted} eski rol silindi).</span>
              )}
            </p>
          </div>

          {applyResult.rolesSkippedHigher?.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs space-y-2">
              <div className="font-semibold flex items-center gap-2 text-amber-300">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Bazı eski roller silinemedi (
                  {applyResult.rolesSkippedHigher.length} Rol)
                </span>
              </div>
              <p className="leading-relaxed text-[12px] text-amber-200/90">
                Discord güvenlik kuralları gereği botlar sadece kendi
                rollerinin <strong>altında</strong> kalan rolleri silebilir. Şu
                roller Midnight Bot&apos;un rolünden üstte olduğu için
                silinemedi:{' '}
                <strong className="text-amber-100">
                  {applyResult.rolesSkippedHigher.slice(0, 6).join(', ')}
                  {applyResult.rolesSkippedHigher.length > 6 ? '...' : ''}
                </strong>
              </p>
              <div className="p-2.5 rounded-lg bg-[#161618] border border-amber-500/20 text-[12px] text-amber-200">
                <strong>Çözüm:</strong> Sunucu Ayarları &gt; Roller kısmında{' '}
                <strong>Midnight Bot</strong> rolünü en üste sürükleyip tekrar
                kurulum yapabilirsiniz.
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI Revizyon Çubuğu */}
      {structure && !showGeneratorPanel && (
        <div className="px-4 py-2.5 rounded-xl bg-[#111113] border border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300 shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
            <span>AI Revize:</span>
          </div>
          <input aria-label="Örn: Bütün kanallarda bağlantı eklemeyi kapat, 2 yeni ses odası ekle..."
            type="text"
            value={revisionPrompt}
            onChange={(e) => setRevisionPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && revisionPrompt.trim() && !revising)
                handleRevise();
            }}
            placeholder="Örn: Bütün kanallarda bağlantı eklemeyi kapat, 2 yeni ses odası ekle..."
            className="flex-1 px-3 py-1.5 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
          />
          <button
            type="button"
            onClick={handleRevise}
            disabled={revising || !revisionPrompt.trim()}
            className="px-4 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            {revising ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>{revising ? 'Güncelleniyor...' : 'AI ile Güncelle'}</span>
          </button>
        </div>
      )}

      {/* Yükleme Durumu veya 2 Sütunlu Ana Düzen */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
          <div className="lg:col-span-7 h-72 rounded-xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-72 rounded-xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* SOL SÜTUN: Başlangıç veya Görsel Manuel Editör */}
          <div className="lg:col-span-7 space-y-4">
            {(!structure || showGeneratorPanel) && (
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-white/[0.06]">
                  <Sparkles className="w-4 h-4 text-zinc-400" />
                  <h2 className="text-xs font-semibold text-zinc-100">
                    1. Adım: Sunucu Konseptinizi Tarif Edin
                  </h2>
                </div>

                {/* Mevcut Sunucuyu Çekme Şeridi */}
                <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                      <Server className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Mevcut Discord Sunucu Yapısını Düzenle</span>
                    </div>
                    <p className="text-[12px] text-zinc-500">
                      Sıfırdan tasarlamak yerine mevcut rol ve kanallarınızı editöre çekip yapay zeka ile revize edebilirsiniz.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleFetchCurrentServer}
                    disabled={fetchingCurrent}
                    className="px-3.5 py-2 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-emerald-300 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {fetchingCurrent ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Server className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    <span>
                      {fetchingCurrent
                        ? 'Sunucu Çekiliyor...'
                        : 'Mevcut Sunucumu Aktar'}
                    </span>
                  </button>
                </div>

                <div>
                  <label htmlFor="serverbuilder-alan-1" className="block text-[12px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                    Sunucu Konsepti Promptu
                  </label>
                  <textarea id="serverbuilder-alan-1"
                    rows={4}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Örn: Türk Valorant ve FPS topluluğu için organize roller, oyun odaları, turnuva kanalları ve kurallarla dolu bir sunucu hazırla..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none leading-relaxed transition-colors resize-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                    Veya Hazır Bir Konsept Seçin
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_PROMPTS.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setPrompt(p.prompt);
                          setShowGeneratorPanel(false);
                          handleGenerate(p.prompt);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] text-zinc-300 hover:text-white border border-white/[0.08] text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-auto px-3.5 py-2 rounded-lg bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Upload className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Bilgisayardan Şablon (.JSON) Yükle</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowGeneratorPanel(false);
                      handleGenerate();
                    }}
                    disabled={generating || !prompt.trim()}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {generating ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {generating
                        ? 'Yapay Zeka Mimarisi Üretiyor...'
                        : 'Yapay Zeka ile Sunucuyu Tasarla'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Görsel Manuel Editör */}
            {structure && !showGeneratorPanel && (
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 space-y-3 animate-fadeIn">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#161618] border border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setActiveTab('channels')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'channels'
                          ? 'bg-[#222226] text-white border border-white/[0.08]'
                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Kategoriler & Kanallar ({totalChannelsCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('roles')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'roles'
                          ? 'bg-[#222226] text-white border border-white/[0.08]'
                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                      }`}
                    >
                      <Crown className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Roller ({structure.roles?.length || 0})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('features')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'features'
                          ? 'bg-[#222226] text-white border border-white/[0.08]'
                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                      }`}
                    >
                      <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                      <span>
                        Bot Özellikleri (
                        {
                          BOT_FEATURES_CATALOG.filter((f) => {
                            const val = structure.botFeatures?.[f.key];
                            return typeof val === 'boolean' ? val : Boolean(val?.enabled);
                          }).length
                        }
                        /{BOT_FEATURES_CATALOG.length})
                      </span>
                    </button>
                  </div>

                  {activeTab === 'channels' ? (
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Kategori Ekle</span>
                    </button>
                  ) : activeTab === 'roles' ? (
                    <button
                      type="button"
                      onClick={handleAddRole}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Rol Ekle</span>
                    </button>
                  ) : (
                    <span className="text-[12px] text-zinc-400 px-2.5 py-1 rounded-lg bg-[#161618] border border-white/[0.06]">
                      Aktif:{' '}
                      <strong className="text-emerald-400">
                        {
                          BOT_FEATURES_CATALOG.filter((f) => {
                            const val = structure.botFeatures?.[f.key];
                            return typeof val === 'boolean' ? val : Boolean(val?.enabled);
                          }).length
                        }
                      </strong>{' '}
                      / {BOT_FEATURES_CATALOG.length}
                    </span>
                  )}
                </div>

                {/* SEKME 1: KATEGORİLER & KANALLAR */}
                {activeTab === 'channels' &&
                  (() => {
                    const searchLower = channelSearch.trim().toLowerCase();
                    const allCatsCount = structure.categories?.length || 0;
                    const collapsedCount =
                      Object.values(collapsedCategories).filter(Boolean).length;
                    const allCollapsed =
                      allCatsCount > 0 && collapsedCount >= allCatsCount;

                    const toggleAllCategories = () => {
                      if (allCollapsed) {
                        setCollapsedCategories({});
                      } else {
                        const next = {};
                        structure.categories?.forEach((_, idx) => {
                          next[idx] = true;
                        });
                        setCollapsedCategories(next);
                      }
                    };

                    return (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative flex-1 min-w-[180px]">
                            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
                            <input aria-label="Kanal veya kategori ara..."
                              type="text"
                              value={channelSearch}
                              onChange={(e) => setChannelSearch(e.target.value)}
                              placeholder="Kanal veya kategori ara..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={toggleAllCategories}
                            className="px-3 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] text-zinc-300 text-[12px] font-medium border border-white/[0.08] transition-colors cursor-pointer shrink-0"
                          >
                            {allCollapsed ? 'Tümünü Aç' : 'Tümünü Daralt'}
                          </button>
                        </div>

                        <div className="space-y-2.5 max-h-[540px] overflow-y-auto subtle-scroll pr-1">
                          {structure.categories?.map((cat, catIdx) => {
                            const catMatches =
                              !searchLower ||
                              (cat.name || '')
                                .toLowerCase()
                                .includes(searchLower);
                            const matchingChannels = (cat.channels || [])
                              .map((ch, chIdx) => ({ ch, chIdx }))
                              .filter(
                                ({ ch }) =>
                                  catMatches ||
                                  (ch.name || '')
                                    .toLowerCase()
                                    .includes(searchLower)
                              );

                            if (
                              searchLower &&
                              !catMatches &&
                              matchingChannels.length === 0
                            ) {
                              return null;
                            }

                            const isCollapsed = searchLower
                              ? false
                              : Boolean(collapsedCategories[catIdx]);

                            return (
                              <div
                                key={catIdx}
                                className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2"
                              >
                                <div
                                  className={`flex items-center justify-between gap-2 ${
                                    !isCollapsed
                                      ? 'pb-2 border-b border-white/[0.06]'
                                      : ''
                                  }`}
                                >
                                  <div className="flex items-center gap-2 flex-1 min-w-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setCollapsedCategories((prev) => ({
                                          ...prev,
                                          [catIdx]: !prev[catIdx],
                                        }))
                                      }
                                      className="p-1 rounded-md bg-[#111113] hover:bg-[#1f1f23] text-zinc-400 hover:text-white border border-white/[0.06] transition-colors cursor-pointer shrink-0"
                                      title={
                                        isCollapsed
                                          ? 'Kategoriyi Aç'
                                          : 'Kategoriyi Daralt'
                                      }
                                    >
                                      {isCollapsed ? (
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <input aria-label="Kategori adı"
                                      type="text"
                                      value={cat.name}
                                      onChange={(e) =>
                                        handleUpdateCategoryName(
                                          catIdx,
                                          e.target.value
                                        )
                                      }
                                      className="bg-transparent font-semibold text-xs text-zinc-200 focus:outline-none focus:border-b focus:border-white/30 w-full min-w-0"
                                    />
                                    <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.06] text-[11px] font-mono text-zinc-400 shrink-0">
                                      {cat.channels?.length || 0} Kanal
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleAddChannel(catIdx)}
                                      className="px-2.5 py-1 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-[12px] font-medium transition-colors cursor-pointer flex items-center gap-1"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Kanal Ekle</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveCategory(catIdx)
                                      }
                                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {!isCollapsed && (
                                  <div className="space-y-1.5">
                                    {matchingChannels.map(({ ch, chIdx }) => (
                                      <div
                                        key={chIdx}
                                        className="rounded-lg bg-[#111113] border border-white/[0.06] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                                      >
                                        <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                                          {ch.isPrivate ? (
                                            <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                          ) : ch.type === 'GUILD_VOICE' ? (
                                            <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                          ) : ch.readOnly ? (
                                            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                          ) : (
                                            <Hash className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                          )}
                                          <input aria-label="Kanal adı"
                                            type="text"
                                            value={ch.name}
                                            onChange={(e) =>
                                              handleUpdateChannel(
                                                catIdx,
                                                chIdx,
                                                { name: e.target.value }
                                              )
                                            }
                                            className="bg-transparent font-medium text-zinc-200 text-xs focus:outline-none w-full"
                                          />
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                          {ch.isPrivate && (
                                            <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-rose-500/10 text-rose-300 border border-rose-500/20">
                                              Gizli
                                            </span>
                                          )}

                                          {!ch.isPrivate && ch.readOnly && (
                                            <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                              Salt Okunur
                                            </span>
                                          )}

                                          {Array.isArray(ch.allowedRoles) &&
                                            ch.allowedRoles.length > 0 && (
                                              <span className="px-1.5 py-0.5 rounded text-[11px] font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                                ✓ {ch.allowedRoles.length} İzinli
                                              </span>
                                            )}

                                          {Array.isArray(ch.deniedRoles) &&
                                            ch.deniedRoles.length > 0 && (
                                              <span className="px-1.5 py-0.5 rounded text-[11px] font-mono bg-rose-500/10 text-rose-300 border border-rose-500/20">
                                                ✕ {ch.deniedRoles.length} Engelli
                                              </span>
                                            )}

                                          {ch.roleOverrides &&
                                            Object.keys(ch.roleOverrides)
                                              .length > 0 && (
                                              <span className="px-1.5 py-0.5 rounded text-[11px] font-mono bg-[#18181b] text-zinc-300 border border-white/[0.08]">
                                                {
                                                  Object.keys(ch.roleOverrides)
                                                    .length
                                                }{' '}
                                                Özel
                                              </span>
                                            )}

                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditingChannelModal({
                                                catIdx,
                                                chIdx,
                                              })
                                            }
                                            className="px-2.5 py-1 rounded-md text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08]"
                                          >
                                            <Settings2 className="w-3 h-3 text-zinc-400" />
                                            <span>İzinler & Ayarlar</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleRemoveChannel(catIdx, chIdx)
                                            }
                                            className="p-1.5 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                {/* SEKME 2: ROLLER VE ROL İZİNLERİ */}
                {activeTab === 'roles' && (
                  <div className="space-y-2.5 max-h-[540px] overflow-y-auto subtle-scroll pr-1">
                    {structure.roles?.map((role, roleIdx) => {
                      const isExpanded = expandedRoleIndex === roleIdx;
                      const rolePerms = Array.isArray(role.permissions)
                        ? role.permissions
                        : [];
                      const hasAdmin = rolePerms.includes('Administrator');

                      return (
                        <div
                          key={roleIdx}
                          className="rounded-xl bg-[#161618] border border-white/[0.06] overflow-hidden"
                        >
                          <div className="p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                            <div className="flex items-center gap-2.5 flex-1 min-w-[140px]">
                              <input aria-label="Renk seç"
                                type="color"
                                value={role.color || '#5865F2'}
                                onChange={(e) =>
                                  handleUpdateRole(roleIdx, {
                                    color: e.target.value,
                                  })
                                }
                                className="w-6 h-6 rounded-md bg-transparent cursor-pointer border border-white/[0.1] p-0.5 shrink-0"
                              />
                              <input aria-label="Rol adı"
                                type="text"
                                value={role.name}
                                onChange={(e) =>
                                  handleUpdateRole(roleIdx, {
                                    name: e.target.value,
                                  })
                                }
                                className="bg-transparent font-medium text-zinc-100 text-xs focus:outline-none w-full"
                              />
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {hasAdmin ? (
                                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                  👑 Yönetici
                                </span>
                              ) : rolePerms.length > 0 ? (
                                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#111113] text-zinc-300 border border-white/[0.06]">
                                  {rolePerms.length} Yetki
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md text-[11px] bg-[#111113] text-zinc-500 border border-white/[0.06]">
                                  Varsayılan
                                </span>
                              )}

                              <label className="flex items-center gap-1.5 text-[12px] text-zinc-400 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(role.hoist)}
                                  onChange={(e) =>
                                    handleUpdateRole(roleIdx, {
                                      hoist: e.target.checked,
                                    })
                                  }
                                  className="rounded bg-[#111113] border-white/[0.15] accent-emerald-500"
                                />
                                <span>Ayrı Göster</span>
                              </label>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRoleIndex(
                                    isExpanded ? null : roleIdx
                                  )
                                }
                                className={`px-2.5 py-1 rounded-lg text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer border ${
                                  isExpanded
                                    ? 'bg-white text-zinc-950 border-white font-semibold'
                                    : 'bg-[#18181b] hover:bg-[#222226] text-zinc-200 border-white/[0.08]'
                                }`}
                              >
                                <Shield className="w-3 h-3" />
                                <span>İzinler</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleRemoveRole(roleIdx)}
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Genişletilmiş Rol İzinleri Paneli */}
                          {isExpanded && (
                            <div className="p-4 bg-[#111113] border-t border-white/[0.06] space-y-3.5 animate-fadeIn">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
                                <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                                  Hızlı İzin Şablonları
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSetRolePreset(roleIdx, 'ALL')
                                    }
                                    className="px-2.5 py-1 rounded-md bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 text-[11px] font-medium cursor-pointer transition-colors"
                                  >
                                    👑 Tam Yönetici
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSetRolePreset(roleIdx, 'MOD')
                                    }
                                    className="px-2.5 py-1 rounded-md bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-[11px] font-medium cursor-pointer transition-colors"
                                  >
                                    🛡️ Moderatör Paketi
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSetRolePreset(roleIdx, 'MEMBER')
                                    }
                                    className="px-2.5 py-1 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 text-[11px] font-medium cursor-pointer transition-colors"
                                  >
                                    🎮 Standart Üye
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSetRolePreset(roleIdx, 'CLEAR')
                                    }
                                    className="px-2.5 py-1 rounded-md bg-[#161618] hover:bg-[#1f1f23] text-zinc-400 border border-white/[0.06] text-[11px] cursor-pointer transition-colors"
                                  >
                                    Temizle
                                  </button>
                                </div>
                              </div>

                              {hasAdmin && (
                                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs flex items-center gap-2">
                                  <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                                  <span>
                                    Bu role{' '}
                                    <strong>Yönetici (Administrator)</strong>{' '}
                                    yetkisi tanımlandı. Tüm kanal
                                    kısıtlamalarını otomatik aşar.
                                  </span>
                                </div>
                              )}

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto subtle-scroll pr-1">
                                {AVAILABLE_PERMISSIONS.map((perm) => {
                                  const active =
                                    hasAdmin || rolePerms.includes(perm.key);

                                  return (
                                    <button
                                      key={perm.key}
                                      type="button"
                                      onClick={() =>
                                        handleToggleRolePermission(
                                          roleIdx,
                                          perm.key
                                        )
                                      }
                                      className={`p-2.5 rounded-lg border text-left flex items-start justify-between gap-2.5 transition-colors cursor-pointer ${
                                        active
                                          ? perm.danger
                                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                                            : 'bg-[#18181b] border-white/[0.18] text-zinc-100'
                                          : 'bg-[#161618] border-white/[0.06] text-zinc-400 hover:text-zinc-200 hover:border-white/[0.12]'
                                      }`}
                                    >
                                      <div className="space-y-0.5 min-w-0">
                                        <div className="text-xs font-medium leading-tight truncate">
                                          {perm.label}
                                        </div>
                                        <div className="text-[11px] text-zinc-500 leading-snug">
                                          {perm.desc}
                                        </div>
                                      </div>

                                      <div
                                        className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 border ${
                                          active
                                            ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                                            : 'border-white/[0.12] bg-[#111113]'
                                        }`}
                                      >
                                        {active && (
                                          <Check className="w-3 h-3 stroke-[3]" />
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* SEKME 3: BOT ÖZELLİKLERİ (MODÜLLER) */}
                {activeTab === 'features' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] text-[12px] text-zinc-400 leading-relaxed">
                      AI Sunucu Mimarı promptlarıyla (örn:{' '}
                      <span className="text-zinc-200">
                        &quot;ekonomiyi kapat, koruma ve mod-log&apos;u aç, kelime oyunu ekle&quot;
                      </span>
                      ) veya buradaki anahtarlardan bot modüllerini açıp kapatabilirsiniz. Seçimler{' '}
                      <strong className="text-zinc-200">Sunucuya Uygula</strong> butonuna bastığınızda
                      veritabanına kaydedilir ve ilgili kanal/roller otomatik eşleştirilir.
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[500px] overflow-y-auto subtle-scroll pr-1">
                      {BOT_FEATURES_CATALOG.map((item) => {
                        const rawVal = structure.botFeatures?.[item.key];
                        const isEnabled =
                          typeof rawVal === 'boolean' ? rawVal : Boolean(rawVal?.enabled);
                        const linkedChannel =
                          rawVal && typeof rawVal === 'object' ? rawVal.channel : '';
                        const linkedRole =
                          rawVal && typeof rawVal === 'object' ? rawVal.role : '';

                        return (
                          <div
                            key={item.key}
                            onClick={() => handleToggleBotFeature(item.key)}
                            className={`p-3 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                              isEnabled
                                ? 'bg-emerald-500/[0.06] border-emerald-500/25 hover:border-emerald-500/40'
                                : 'bg-[#161618] border-white/[0.06] hover:border-white/[0.12]'
                            }`}
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-zinc-100">
                                  {item.label}
                                </span>
                                <span className="text-[11px] px-1.5 py-0.5 rounded bg-white/[0.04] text-zinc-400">
                                  {item.group}
                                </span>
                              </div>
                              <p className="text-[12px] text-zinc-400 leading-snug">
                                {item.desc}
                              </p>
                              {(linkedChannel || linkedRole) && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {linkedChannel && (
                                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/20 text-sky-300">
                                      #{linkedChannel}
                                    </span>
                                  )}
                                  {linkedRole && (
                                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-violet-500/10 border border-violet-500/20 text-violet-300">
                                      @{linkedRole}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              role="switch"
                              aria-label={item.label}
                              aria-checked={isEnabled}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleBotFeature(item.key);
                              }}
                              className={`shrink-0 px-2.5 py-1 rounded-lg text-[12px] font-semibold border transition-colors cursor-pointer ${
                                isEnabled
                                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                                  : 'bg-[#111113] border-white/[0.08] text-zinc-400'
                              }`}
                            >
                              {isEnabled ? 'Açık' : 'Kapalı'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SAĞ SÜTUN: STICKY Discord Sunucu Ağacı & Kurulum Kartı */}
          <div className="lg:col-span-5 lg:sticky lg:top-5 self-start space-y-4">
            {/* Discord Sunucu Ağacı Önizlemesi */}
            <div className="rounded-xl bg-[#111113] border border-white/[0.08] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#161618] border-b border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <span className="font-semibold text-xs text-zinc-100 truncate max-w-[220px]">
                    {structure?.serverName || guild?.name || 'Discord Sunucusu'}
                  </span>
                </div>
                <ChevronDown className="w-4 h-4 text-zinc-500" />
              </div>

              <div className="p-3 bg-[#1c1d22] h-[260px] overflow-y-auto subtle-scroll space-y-2.5 text-xs">
                {!structure ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4 text-zinc-500 space-y-3">
                    <Wand2 className="w-7 h-7 text-zinc-600" />
                    <p className="text-xs max-w-xs">
                      Sol taraftan prompt yazarak, mevcut sunucunuzu çekerek veya JSON şablon yükleyerek başlayın.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleFetchCurrentServer}
                        disabled={fetchingCurrent}
                        className="px-3 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] text-emerald-300 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 border border-white/[0.08] disabled:opacity-50"
                      >
                        {fetchingCurrent ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Server className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>Mevcut Sunucumu Çek</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] text-zinc-200 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 border border-white/[0.08]"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>JSON Yükle</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  structure.categories?.map((cat, cIdx) => (
                    <div key={cIdx} className="space-y-1">
                      <div className="flex items-center gap-1 px-1 py-0.5 text-[11px] font-semibold uppercase text-zinc-400 tracking-wider">
                        <ChevronDown className="w-3 h-3" />
                        <span className="truncate">{cat.name}</span>
                      </div>

                      <div className="space-y-0.5 pl-2">
                        {cat.channels?.map((ch, chIdx) => (
                          <div
                            key={chIdx}
                            onClick={() =>
                              setEditingChannelModal({ catIdx: cIdx, chIdx })
                            }
                            title="İzinler ve ayarlar için tıkla"
                            className="px-2 py-1.5 rounded-md hover:bg-white/[0.06] text-zinc-400 hover:text-zinc-100 flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              {ch.isPrivate ? (
                                <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                              ) : ch.type === 'GUILD_VOICE' ? (
                                <Volume2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                              ) : ch.readOnly ? (
                                <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              ) : (
                                <Hash className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                              )}
                              <span className="text-xs font-medium truncate">
                                {ch.name}
                              </span>
                            </div>

                            {ch.type === 'GUILD_VOICE' && (
                              <span className="text-[11px] font-mono text-zinc-500">
                                {ch.userLimit ? `${ch.userLimit} Kişi` : '∞'}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {structure && structure.roles?.length > 0 && (
                <div className="p-3 bg-[#111113] border-t border-white/[0.06]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 block mb-2">
                    Hiyerarşik Roller ({structure.roles.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto subtle-scroll">
                    {structure.roles.map((r, rIdx) => (
                      <span
                        key={rIdx}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#161618] border border-white/[0.06] flex items-center gap-1.5 text-zinc-200"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: r.color || '#5865F2' }}
                        />
                        <span>{r.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Kurulum Seçenekleri & Canlı Kur */}
            {structure && (
              <div className="p-4 rounded-xl bg-[#111113] border border-white/[0.08] space-y-3.5 text-xs">
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Hazır Yapı Özeti</span>
                  <span className="font-mono text-zinc-200">
                    {structure.roles?.length || 0} Rol •{' '}
                    {structure.categories?.length || 0} Kategori •{' '}
                    {totalChannelsCount} Kanal
                  </span>
                </div>

                <div className="space-y-2 pt-3 border-t border-white/[0.06]">
                  <label className="block text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                    Kurulum Tercihi
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setInstallMode('APPEND')}
                      className={`p-2.5 rounded-lg text-left border text-xs transition-colors cursor-pointer ${
                        installMode === 'APPEND'
                          ? 'bg-[#1f1f23] border-white/[0.2] text-white'
                          : 'bg-[#161618] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold">
                        🔄 Akıllı Senkronizasyon
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        Var olanları günceller, eksikleri ekler
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setInstallMode('CLEAN_INSTALL')}
                      className={`p-2.5 rounded-lg text-left border text-xs transition-colors cursor-pointer ${
                        installMode === 'CLEAN_INSTALL'
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                          : 'bg-[#161618] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold">⚠️ Sıfırdan Kur</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        Eski kanalları ve rolleri temizler
                      </div>
                    </button>
                  </div>

                  {installMode === 'APPEND' && (
                    <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#161618] border border-white/[0.06] cursor-pointer hover:border-white/[0.12] transition-colors">
                      <input
                        type="checkbox"
                        checked={deleteMissingChannels}
                        onChange={(e) => setDeleteMissingChannels(e.target.checked)}
                        className="mt-0.5 rounded border-zinc-600 bg-zinc-900 accent-rose-500 cursor-pointer"
                      />
                      <span className="text-[12px] leading-snug text-zinc-300">
                        <strong className="text-zinc-100 block">
                          Şablondan çıkarılan kanalları ve kategorileri de sil
                        </strong>
                        <span className="text-zinc-500">
                          Şablonda kalan kanallar ve mesajlar korunur; yalnızca editörden kaldırdığın kanallar temizlenir.
                        </span>
                      </span>
                    </label>
                  )}

                  {installMode === 'CLEAN_INSTALL' && (
                    <p className="text-[12px] text-amber-300/90 leading-snug pt-1">
                      <strong>Önemli:</strong> Bot sadece kendi rolünün altındaki rolleri silebilir. Bot rolünün üstte olduğundan emin olun.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleApply}
                  disabled={applying}
                  className={`w-full py-2.5 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                    installMode === 'CLEAN_INSTALL'
                      ? 'bg-rose-500 hover:bg-rose-400 text-white'
                      : 'bg-white hover:bg-zinc-200 text-zinc-950'
                  }`}
                >
                  {applying ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                  <span>
                    {applying
                      ? 'Sunucuya Kuruluyor...'
                      : 'Sunucuma Aktar / Canlı Kur'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* KANAL İZİNLERİ & AYARLARI MODALI (BODY PORTAL) */}
      {typeof document !== 'undefined' &&
        editingChannelModal &&
        structure?.categories?.[editingChannelModal.catIdx]?.channels?.[
          editingChannelModal.chIdx
        ] &&
        (() => {
          const { catIdx, chIdx } = editingChannelModal;
          const cat = structure.categories[catIdx];
          const ch = cat.channels[chIdx];
          const chKey = `${catIdx}-${chIdx}`;
          const selectedRole =
            selectedOverrideRoleByChannel[chKey] || '@everyone';
          const allTargetRoles = [
            { name: '@everyone', color: '#94a3b8' },
            ...(structure.roles || []),
          ];
          const overridesMap = ch.roleOverrides || {};
          const currentRoleOverride = overridesMap[selectedRole] || {
            allow: [],
            deny: [],
          };
          const permCatalog =
            ch.type === 'GUILD_VOICE'
              ? CHANNEL_VOICE_PERMISSIONS
              : CHANNEL_TEXT_PERMISSIONS;
          const totalCustomizedRoles = Object.keys(overridesMap).length;
          const activeRoleOverrideCount =
            (currentRoleOverride.allow?.length || 0) +
            (currentRoleOverride.deny?.length || 0);

          return createPortal(
            <div role="dialog" aria-modal="true" aria-label="Kanal izinleri ve ayarları"
              className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setEditingChannelModal(null)}
            >
              <div
                className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden text-zinc-100"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal Sabit Üst Başlık */}
                <div className="px-5 py-3.5 bg-[#161618] border-b border-white/[0.06] flex items-center justify-between gap-4 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#111113] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0">
                      {ch.type === 'GUILD_VOICE' ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <Hash className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 truncate">
                        {cat.name}
                      </div>
                      <h3 className="text-xs font-semibold text-white truncate">
                        {ch.name || 'Kanal Ayarları'} — İzinler & Ayarlar
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingChannelModal(null)}
                    className="p-1.5 rounded-lg bg-[#111113] hover:bg-[#1f1f23] text-zinc-400 hover:text-white border border-white/[0.08] transition-colors cursor-pointer"
                    title="Kapat (ESC)"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Modal Kaydırılabilir İçerik */}
                <div className="p-5 overflow-y-auto subtle-scroll space-y-4 text-xs flex-1">
                  {/* Temel Kanal Bilgileri */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="serverbuilder-alan-2" className="block text-[12px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                        Kanal Türü
                      </label>
                      <select id="serverbuilder-alan-2"
                        value={ch.type || 'GUILD_TEXT'}
                        onChange={(e) =>
                          handleUpdateChannel(catIdx, chIdx, {
                            type: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 outline-none transition-colors"
                      >
                        <option value="GUILD_TEXT">💬 Metin Kanalı (#)</option>
                        <option value="GUILD_VOICE">
                          🔊 Ses Kanalı (Ses Odası)
                        </option>
                      </select>
                    </div>

                    {ch.type === 'GUILD_VOICE' ? (
                      <div>
                        <label htmlFor="serverbuilder-alan-3" className="block text-[12px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                          Kullanıcı Limiti
                        </label>
                        <input id="serverbuilder-alan-3"
                          type="number"
                          min="0"
                          max="99"
                          value={
                            typeof ch.userLimit === 'number' ? ch.userLimit : 0
                          }
                          onChange={(e) =>
                            handleUpdateChannel(catIdx, chIdx, {
                              userLimit: parseInt(e.target.value) || 0,
                            })
                          }
                          placeholder="0 = Sınırsız"
                          className="w-full px-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 outline-none transition-colors"
                        />
                      </div>
                    ) : (
                      <div>
                        <label htmlFor="serverbuilder-alan-4" className="block text-[12px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                          Kanal Başlığı / Açıklaması (Topic)
                        </label>
                        <input id="serverbuilder-alan-4"
                          type="text"
                          value={ch.topic || ''}
                          onChange={(e) =>
                            handleUpdateChannel(catIdx, chIdx, {
                              topic: e.target.value,
                            })
                          }
                          placeholder="Örn: Sohbet ve tanışma kanalı"
                          className="w-full px-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 outline-none transition-colors"
                        />
                      </div>
                    )}
                  </div>

                  {/* Hızlı Toggle'lar */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                      <div className="space-y-0.5">
                        <div className="text-xs font-medium text-zinc-100 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-rose-400" />
                          <span>Gizli / Kilitli Kanal</span>
                        </div>
                        <div className="text-[12px] text-zinc-500">
                          @everyone kanalı göremez; sadece izinli roller görebilir.
                        </div>
                      </div>
                      <ToggleSwitch label="Gizli / Kilitli Kanal"
                        enabled={Boolean(ch.isPrivate)}
                        onClick={() =>
                          handleUpdateChannel(catIdx, chIdx, {
                            isPrivate: !ch.isPrivate,
                          })
                        }
                      />
                    </div>

                    {ch.type !== 'GUILD_VOICE' ? (
                      <div className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                        <div className="space-y-0.5">
                          <div className="text-xs font-medium text-zinc-100 flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-amber-400" />
                            <span>Salt Okunur (Duyuru / Kural)</span>
                          </div>
                          <div className="text-[12px] text-zinc-500">
                            @everyone okuyabilir ama mesaj yazamaz veya tepki veremez.
                          </div>
                        </div>
                        <ToggleSwitch label="Salt Okunur"
                          enabled={Boolean(ch.readOnly)}
                          onClick={() =>
                            handleUpdateChannel(catIdx, chIdx, {
                              readOnly: !ch.readOnly,
                            })
                          }
                        />
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                        <div className="space-y-0.5">
                          <div className="text-xs font-medium text-zinc-100 flex items-center gap-1.5">
                            <Radio className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Ekran Paylaşımı & Yayın</span>
                          </div>
                          <div className="text-[12px] text-zinc-500">
                            Üyelerin bu ses odasında yayın açmasına izin ver.
                          </div>
                        </div>
                        <ToggleSwitch label="Ekran Paylaşımı ve Yayın"
                          enabled={ch.allowStream !== false}
                          onClick={() =>
                            handleUpdateChannel(catIdx, chIdx, {
                              allowStream: !(ch.allowStream !== false),
                            })
                          }
                        />
                      </div>
                    )}
                  </div>

                  {/* Giriş İzni Olan / Olmayan Roller */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-medium text-emerald-300 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Giriş İzni Olan Roller</span>
                        </div>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {ch.allowedRoles?.length || 0} İzinli
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {structure.roles?.map((r, rIdx) => {
                          const isAllowed =
                            Array.isArray(ch.allowedRoles) &&
                            ch.allowedRoles.includes(r.name);
                          return (
                            <button
                              key={rIdx}
                              type="button"
                              onClick={() =>
                                handleToggleChannelAllowedRole(
                                  catIdx,
                                  chIdx,
                                  r.name
                                )
                              }
                              className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1.5 ${
                                isAllowed
                                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                                  : 'bg-[#111113] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{
                                  backgroundColor: r.color || '#5865F2',
                                }}
                              />
                              <span>{r.name}</span>
                              {isAllowed && (
                                <Check className="w-3 h-3 text-emerald-400" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-medium text-rose-300 flex items-center gap-1.5">
                          <UserX className="w-3.5 h-3.5 text-rose-400" />
                          <span>Giriş İzni Olmayan Roller</span>
                        </div>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {ch.deniedRoles?.length || 0} Engelli
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {structure.roles?.map((r, rIdx) => {
                          const isDenied =
                            Array.isArray(ch.deniedRoles) &&
                            ch.deniedRoles.includes(r.name);
                          return (
                            <button
                              key={rIdx}
                              type="button"
                              onClick={() =>
                                handleToggleChannelDeniedRole(
                                  catIdx,
                                  chIdx,
                                  r.name
                                )
                              }
                              className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1.5 ${
                                isDenied
                                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-200'
                                  : 'bg-[#111113] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{
                                  backgroundColor: r.color || '#5865F2',
                                }}
                              />
                              <span>{r.name}</span>
                              {isDenied && (
                                <X className="w-3 h-3 text-rose-400" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* ROL BAZLI DETAYLI KANAL İZİNLERİ */}
                  <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                        <span>
                          Rol Bazlı Detaylı İzinler (Bağlantı, Dosya/Resim, Tepki vb.)
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400">
                        {totalCustomizedRoles > 0
                          ? `${totalCustomizedRoles} Rol Özelleştirildi`
                          : 'Varsayılan'}
                      </span>
                    </div>

                    {/* Rol Seçici */}
                    <div className="flex flex-wrap gap-1.5">
                      {allTargetRoles.map((r, rIdx) => {
                        const isSelected = selectedRole === r.name;
                        const rOv = overridesMap[r.name];
                        const rCount = rOv
                          ? (rOv.allow?.length || 0) + (rOv.deny?.length || 0)
                          : 0;
                        return (
                          <button
                            key={rIdx}
                            type="button"
                            onClick={() =>
                              setSelectedOverrideRoleByChannel((prev) => ({
                                ...prev,
                                [chKey]: r.name,
                              }))
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-white text-zinc-950 border-white font-semibold'
                                : rCount > 0
                                ? 'bg-[#1f1f23] border-white/[0.15] text-zinc-100'
                                : 'bg-[#111113] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: r.color || '#5865F2',
                              }}
                            />
                            <span>{r.name}</span>
                            {rCount > 0 && (
                              <span
                                className={`px-1 rounded text-[10px] font-mono ${
                                  isSelected
                                    ? 'bg-zinc-900/15 text-zinc-900'
                                    : 'bg-[#161618] text-zinc-300'
                                }`}
                              >
                                {rCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                      <span className="text-[12px] font-medium text-zinc-300">
                        Seçili Rol:{' '}
                        <span className="text-white font-semibold">
                          {selectedRole}
                        </span>
                      </span>
                      {activeRoleOverrideCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleResetChannelRoleOverride(
                              catIdx,
                              chIdx,
                              selectedRole
                            )
                          }
                          className="text-[12px] font-medium text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          Bu Rolü Sıfırla
                        </button>
                      )}
                    </div>

                    {/* 3 Durumlu İzin Matrisi */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {permCatalog.map((perm) => {
                        const isAllowed = currentRoleOverride.allow?.includes(
                          perm.key
                        );
                        const isDenied = currentRoleOverride.deny?.includes(
                          perm.key
                        );
                        const state = isAllowed
                          ? 'allow'
                          : isDenied
                          ? 'deny'
                          : 'neutral';

                        return (
                          <div
                            key={perm.key}
                            className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                              state === 'allow'
                                ? 'bg-emerald-500/10 border-emerald-500/20'
                                : state === 'deny'
                                ? 'bg-rose-500/10 border-rose-500/20'
                                : 'bg-[#111113] border-white/[0.06]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-[12px] font-medium text-zinc-200 truncate">
                                {perm.label}
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate">
                                {perm.desc}
                              </div>
                            </div>

                            <div className="flex items-center rounded-md overflow-hidden border border-white/[0.08] bg-[#161618] shrink-0">
                              <button
                                type="button"
                                title="Engelle (Kapat)"
                                onClick={() =>
                                  handleSetChannelRoleOverride(
                                    catIdx,
                                    chIdx,
                                    selectedRole,
                                    perm.key,
                                    'deny'
                                  )
                                }
                                className={`w-7 h-7 flex items-center justify-center text-[12px] font-bold transition-colors cursor-pointer ${
                                  state === 'deny'
                                    ? 'bg-rose-500 text-white'
                                    : 'text-zinc-500 hover:text-rose-400 hover:bg-white/[0.04]'
                                }`}
                              >
                                ✕
                              </button>
                              <button
                                type="button"
                                title="Varsayılan"
                                onClick={() =>
                                  handleSetChannelRoleOverride(
                                    catIdx,
                                    chIdx,
                                    selectedRole,
                                    perm.key,
                                    'neutral'
                                  )
                                }
                                className={`w-7 h-7 flex items-center justify-center text-[12px] font-bold transition-colors cursor-pointer border-x border-white/[0.08] ${
                                  state === 'neutral'
                                    ? 'bg-[#27272a] text-white'
                                    : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                                }`}
                              >
                                /
                              </button>
                              <button
                                type="button"
                                title="İzin Ver (Aç)"
                                onClick={() =>
                                  handleSetChannelRoleOverride(
                                    catIdx,
                                    chIdx,
                                    selectedRole,
                                    perm.key,
                                    'allow'
                                  )
                                }
                                className={`w-7 h-7 flex items-center justify-center text-[12px] font-bold transition-colors cursor-pointer ${
                                  state === 'allow'
                                    ? 'bg-emerald-500 text-zinc-950'
                                    : 'text-zinc-500 hover:text-emerald-400 hover:bg-white/[0.04]'
                                }`}
                              >
                                ✓
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Modal Sabit Alt Çubuk */}
                <div className="px-5 py-3 bg-[#161618] border-t border-white/[0.06] flex items-center justify-between gap-4 shrink-0">
                  <span className="text-[12px] text-zinc-500">
                    Tüm değişiklikler şablona anında işlenir.
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingChannelModal(null)}
                    className="px-4 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Tamam / Kapat
                  </button>
                </div>
              </div>
            </div>,
            document.body
          );
        })()}

      {/* ŞABLON YAYINLA (PUBLISH) MODALI */}
      {typeof document !== 'undefined' &&
        publishModalOpen &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label="Şablonu Marketplace'te Paylaş"
            className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPublishModalOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden text-zinc-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#161618] border-b border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Share2 className="w-4 h-4 text-emerald-400" />
                  <span>Şablonu Marketplace&apos;te Paylaş</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPublishModalOpen(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handlePublishTemplate} className="p-5 space-y-4">
                <div>
                  <label htmlFor="serverbuilder-alan-5" className="block text-xs text-zinc-400 mb-1.5">Şablon Başlığı *</label>
                  <input id="serverbuilder-alan-5"
                    type="text"
                    required
                    value={publishForm.name}
                    onChange={(e) => setPublishForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Örn: Türkçe Valorant & FPS Topluluğu"
                    className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="serverbuilder-alan-6" className="block text-xs text-zinc-400 mb-1.5">Açıklama</label>
                  <textarea id="serverbuilder-alan-6"
                    rows={3}
                    value={publishForm.description}
                    onChange={(e) => setPublishForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Şablonun içeriğinden ve rol yapısından kısaca bahsedin..."
                    className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="serverbuilder-alan-7" className="block text-xs text-zinc-400 mb-1.5">Kategori</label>
                    <select id="serverbuilder-alan-7"
                      value={publishForm.category}
                      onChange={(e) => setPublishForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                    >
                      {MARKETPLACE_CATEGORIES.filter((c) => c !== 'Tümü').map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="serverbuilder-alan-8" className="block text-xs text-zinc-400 mb-1.5">Etiketler (virgülle)</label>
                    <input id="serverbuilder-alan-8"
                      type="text"
                      value={publishForm.tagsText}
                      onChange={(e) => setPublishForm((f) => ({ ...f, tagsText: e.target.value }))}
                      placeholder="oyun, tr, espor"
                      className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] cursor-pointer">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-zinc-400" />
                    <div>
                      <div className="text-xs font-medium text-zinc-200">Herkese Açık Marketplace&apos;te Listele</div>
                      <div className="text-[12px] text-zinc-500">
                        Kapalıysa yalnızca üretilecek paylaşım koduyla yüklenebilir.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(publishForm.isPublic)}
                    onChange={(e) => setPublishForm((f) => ({ ...f, isPublic: e.target.checked }))}
                  />
                </label>

                <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[12px] text-amber-200">
                  Güvenlik gereği sunucunuza ait rol/kanal ID&apos;leri ve <strong>Administrator</strong> izinleri yayınlama sırasında otomatik olarak temizlenir.
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPublishModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#161618] hover:bg-[#1f1f24] text-zinc-300 border border-white/[0.08] text-xs font-medium cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={publishing || !publishForm.name.trim()}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {publishing ? 'Yayınlanıyor...' : 'Yayınla ve Kod Üret'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
