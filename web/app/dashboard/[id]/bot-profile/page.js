'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ChevronRight,
  Bot,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Upload,
  Link as LinkIcon,
  RotateCcw,
  Shield,
  HelpCircle,
  Eye,
  Check,
  Palette,
  Image as ImageIcon,
} from 'lucide-react';
import { usePanel } from '@/components/dashboard/PanelProvider';

// Hazır Midnight Tematik Avatarları (Hızlı Seçim)
const PRESET_AVATARS = [
  {
    name: 'Midnight Klasik',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=256&auto=format&fit=crop&q=80',
    color: '#6366f1',
  },
  {
    name: 'Cyberpunk Neon',
    url: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=256&auto=format&fit=crop&q=80',
    color: '#ec4899',
  },
  {
    name: 'Gece Gökyüzü',
    url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=256&auto=format&fit=crop&q=80',
    color: '#8b5cf6',
  },
  {
    name: 'Anime Aesthetic',
    url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=256&auto=format&fit=crop&q=80',
    color: '#14b8a6',
  },
  {
    name: 'Minimalist Robot',
    url: 'https://images.unsplash.com/photo-1614680376593-902f749f7ffc?w=256&auto=format&fit=crop&q=80',
    color: '#3b82f6',
  },
  {
    name: 'Altın Muhafız',
    url: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=256&auto=format&fit=crop&q=80',
    color: '#f59e0b',
  },
];

export default function BotProfilePage() {
  const { toast } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [botData, setBotData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  // Form State
  const [nickname, setNickname] = useState('');
  const [avatarInputType, setAvatarInputType] = useState('url'); // 'url' | 'upload' | 'preset'
  const [avatarUrl, setAvatarUrl] = useState('');
  const [previewAvatar, setPreviewAvatar] = useState('');

  // Veri Yükleme
  const loadData = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const [guildRes, profileRes] = await Promise.all([
        fetch(`/api/guilds/${guildId}/details`),
        fetch(`/api/guilds/${guildId}/bot-profile`),
      ]);

      if (guildRes.ok) {
        const gData = await guildRes.json();
        setGuildDetails(gData);
      }

      if (profileRes.ok) {
        const pData = await profileRes.json();
        if (pData.bot) {
          setBotData(pData.bot);
          setNickname(pData.bot.nickname || '');
          const currentAv = pData.bot.serverAvatar || pData.bot.globalAvatar;
          setAvatarUrl(pData.bot.serverAvatar || '');
          setPreviewAvatar(currentAv || '');
        }
      }
    } catch (err) {
      console.error('Bot profil verisi alınamadı:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [guildId]);

  // Görsel Yükleme (Dosyadan DataURI'ye)
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast('Lütfen geçerli bir görsel dosyası seçin (PNG, JPG, WEBP, GIF).');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      toast('Görsel boyutu en fazla 8MB olabilir.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      setAvatarUrl(result);
      setPreviewAvatar(result);
    };
    reader.readAsDataURL(file);
  };

  // Hazır Preset Seçimi
  const handleSelectPreset = (presetUrl) => {
    setAvatarUrl(presetUrl);
    setPreviewAvatar(presetUrl);
  };

  // URL Değişimi
  const handleUrlChange = (val) => {
    setAvatarUrl(val);
    if (val.trim().startsWith('http') || val.trim().startsWith('data:image')) {
      setPreviewAvatar(val.trim());
    } else if (!val.trim()) {
      setPreviewAvatar(botData?.globalAvatar || '');
    }
  };

  // Kaydet
  const handleSave = async (resetAll = false) => {
    setSaving(true);
    try {
      const payload = resetAll
        ? { resetNickname: true, resetAvatar: true }
        : {
            nickname: nickname.trim(),
            avatar: avatarUrl.trim() || null,
            resetNickname: !nickname.trim(),
            resetAvatar: !avatarUrl.trim(),
          };

      const res = await fetch(`/api/guilds/${guildId}/bot-profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBotData(data.bot);
        setNickname(data.bot.nickname || '');
        const updatedAv = data.bot.serverAvatar || data.bot.globalAvatar;
        setAvatarUrl(data.bot.serverAvatar || '');
        setPreviewAvatar(updatedAv || '');

        setSaveStatus({
          type: 'success',
          text: resetAll
            ? 'Bot profili varsayılan ayarlara başarıyla sıfırlandı!'
            : 'Sunucuya özel bot profili başarıyla güncellendi!',
        });
      } else {
        setSaveStatus({
          type: 'error',
          text: data.error || 'Profil güncellenirken bir hata oluştu.',
        });
      }
    } catch (err) {
      setSaveStatus({
        type: 'error',
        text: 'Bağlantı hatası: ' + err.message,
      });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveStatus(null), 5000);
    }
  };

  const guild = guildDetails?.guild;
  const effectiveDisplayName = nickname.trim() || botData?.globalUsername || 'Midnight Bot';
  const effectiveDisplayAvatar = previewAvatar || botData?.globalAvatar || '';

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn">
      {/* Save Status Toast */}
      {saveStatus && (
        <div
          className={`px-4 py-3 rounded-xl flex items-center gap-2.5 text-xs font-medium border transition-all animate-fadeIn ${
            saveStatus.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {saveStatus.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{saveStatus.text}</span>
        </div>
      )}

      {/* ================= ANA 2 SÜTUNLU DÜZEN ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* SOL KOLON: BOT KİMLİĞİ & AYARLAR (7 Kolon) */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="h-6 mb-2 px-1 flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
              Bot Kimliği & Ayarlar
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-zinc-400 text-[12px]">
              Sunucuya Özel
            </span>
          </div>

          <div className="flex-1 bg-[#111113] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* 1. Sunucu Takma Adı */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                    <Bot className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Sunucu Takma Adı</span>
                  </label>
                  <span
                    className={`text-[12px] font-mono tabular-nums ${
                      nickname.length > 30 ? 'text-rose-400' : 'text-zinc-500'
                    }`}
                  >
                    {nickname.length} / 32
                  </span>
                </div>

                <input aria-label="Bot takma adı"
                  type="text"
                  maxLength={32}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder={botData?.globalUsername || 'Midnight Bot'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-sm text-white font-medium placeholder:text-zinc-600 focus:outline-none transition-colors"
                />

                <div className="flex items-center justify-between text-[12px] text-zinc-500">
                  <span>Boş bırakılırsa genel bot kullanıcı adı görünür.</span>
                  {nickname && (
                    <button
                      type="button"
                      onClick={() => setNickname('')}
                      className="text-zinc-300 hover:text-white font-medium cursor-pointer"
                    >
                      Temizle
                    </button>
                  )}
                </div>
              </div>

              {/* 2. Sunucu Profil Fotoğrafı */}
              <div className="pt-4 border-t border-white/[0.06] space-y-3">
                <label className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <ImageIcon className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Sunucu Profil Fotoğrafı</span>
                </label>

                {/* 3-Tab Segmented Switcher */}
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#161618] border border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setAvatarInputType('url')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      avatarInputType === 'url'
                        ? 'bg-white/10 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>Görsel URL</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAvatarInputType('upload')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      avatarInputType === 'upload'
                        ? 'bg-white/10 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Dosya Yükle</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAvatarInputType('preset')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      avatarInputType === 'preset'
                        ? 'bg-white/10 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>Hazır Temalar</span>
                  </button>
                </div>

                {/* TAB 1: URL */}
                {avatarInputType === 'url' && (
                  <div className="space-y-2">
                    <input aria-label="https://i.imgur.com/ornek-avatar.png"
                      type="url"
                      value={avatarUrl.startsWith('data:') ? '' : avatarUrl}
                      onChange={(e) => handleUrlChange(e.target.value)}
                      placeholder="https://i.imgur.com/ornek-avatar.png"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 font-mono placeholder:text-zinc-600 focus:outline-none transition-colors"
                    />
                    <p className="text-[12px] text-zinc-500">
                      PNG, JPG, WEBP veya GIF formatında doğrudan bir görsel bağlantısı girin.
                    </p>
                  </div>
                )}

                {/* TAB 2: UPLOAD */}
                {avatarInputType === 'upload' && (
                  <div className="relative border border-dashed border-white/[0.14] hover:border-white/30 rounded-xl p-6 text-center transition-colors bg-[#161618]">
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/webp, image/gif"
                      onChange={handleFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300">
                        <Upload className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-zinc-200">Görseli buraya sürükleyin veya seçin</p>
                        <p className="text-[12px] text-zinc-500 mt-0.5">PNG, JPG, WEBP, GIF (Maks. 8 MB)</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: PRESETS */}
                {avatarInputType === 'preset' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {PRESET_AVATARS.map((preset) => {
                      const isSelected = avatarUrl === preset.url;
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => handleSelectPreset(preset.url)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-white/[0.08] border-white/40'
                              : 'bg-[#161618] border-white/[0.06] hover:border-white/[0.16]'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={preset.name}
                            className="w-9 h-9 rounded-lg object-cover shrink-0 border border-white/10"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-zinc-100 truncate">{preset.name}</p>
                            <span
                              className="inline-block w-2 h-2 rounded-full mt-1"
                              style={{ backgroundColor: preset.color }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Özel Avatarı Kaldır */}
                {avatarUrl && (
                  <div className="pt-2 flex items-center justify-between text-[12px]">
                    <span className="text-zinc-500">Özel sunucu avatarı seçili.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarUrl('');
                        setPreviewAvatar(botData?.globalAvatar || '');
                      }}
                      className="text-rose-400 hover:text-rose-300 font-medium cursor-pointer"
                    >
                      Özel Avatarı Kaldır
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Aksiyon Çubuğu */}
            <div className="pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
              <span className="text-[12px] text-zinc-500">Yalnızca bu sunucuda geçerlidir.</span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={saving || (!botData?.nickname && !botData?.serverAvatar)}
                  className="bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 text-xs font-medium px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Varsayılana Sıfırla</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={saving}
                  className="bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Kaydediliyor...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Değişiklikleri Kaydet</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* SAĞ KOLON: CANLI ÖNİZLEME (5 Kolon) */}
        <div className="lg:col-span-5 lg:sticky lg:top-5">
          <div className="h-6 mb-2 px-1 flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
              Canlı Önizleme
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[12px] font-medium">
              Gerçek Zamanlı
            </span>
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-4">
            {/* 1. Discord Kanalında Görünüm */}
            <div className="space-y-2">
              <span className="text-[12px] font-medium text-zinc-400">Discord Kanalında Görünüm</span>
              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="relative shrink-0">
                    <img
                      src={effectiveDisplayAvatar}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover border border-white/10"
                      onError={(e) => {
                        e.currentTarget.src = 'https://cdn.discordapp.com/embed/avatars/0.png';
                      }}
                    />
                    <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-[#161618]" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-[13px] text-white">
                        {effectiveDisplayName}
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#5865F2] text-white tracking-wide">
                        BOT
                      </span>
                      <span className="text-[12px] text-zinc-500">
                        Bugün 14:32
                      </span>
                    </div>

                    <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                      Merhaba <strong className="text-white">{guild?.name || 'Sunucu'}</strong> ailesi! Bu sunucuda yeni profilimle aktifim.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Üye Listesi & Profil Kartı */}
            <div className="space-y-2">
              <span className="text-[12px] font-medium text-zinc-400">Üye Listesi & Profil Kartı</span>
              <div className="rounded-xl overflow-hidden bg-[#161618] border border-white/[0.06]">
                <div className="h-14 bg-[#1c1c1f] border-b border-white/[0.06] relative">
                  <div className="absolute -bottom-5 left-4">
                    <div className="relative">
                      <img
                        src={effectiveDisplayAvatar}
                        alt=""
                        className="w-12 h-12 rounded-full object-cover ring-4 ring-[#161618] bg-[#111113]"
                        onError={(e) => {
                          e.currentTarget.src = 'https://cdn.discordapp.com/embed/avatars/0.png';
                        }}
                      />
                      <div className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-[#161618]" />
                    </div>
                  </div>
                </div>

                <div className="pt-7 p-4 space-y-3">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <span className="truncate">{effectiveDisplayName}</span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#5865F2] text-white shrink-0">
                        BOT
                      </span>
                    </h4>
                    <p className="text-[12px] text-zinc-500 font-mono mt-0.5">
                      {botData?.tag || 'Midnight#0000'}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-white/[0.06] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>Sunucu</span>
                      <span className="font-medium text-zinc-200 truncate max-w-[180px]">{guild?.name || 'Bu Sunucu'}</span>
                    </div>
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>Durum</span>
                      <span className="font-medium text-emerald-400">Çevrimiçi</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Bilgi Notu */}
            <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-3 text-[12px] text-zinc-400 leading-relaxed flex items-start gap-2">
              <Sparkles className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
              <span>
                Discord&apos;un <strong className="text-zinc-200">Per-Guild Member Profile</strong> özelliği kullanılır; yapılan değişiklikler yalnızca bu sunucuda görünür, botun diğer sunuculardaki profili değişmez.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
