'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Zap,
  Trophy,
  Award,
  Sparkles,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Volume2,
  MessageSquare,
  Flame,
  Shield,
  Hash,
  Eye,
  Sliders,
  Search,
  User,
  Pencil,
  RotateCcw,
  X,
} from 'lucide-react';

function xpForNextLevel(level) {
  const l = Math.max(0, parseInt(level, 10) || 0);
  return 5 * l * l + 50 * l + 100;
}

function totalXpForLevel(level) {
  const target = Math.max(0, Math.min(1000, parseInt(level, 10) || 0));
  let total = 0;
  for (let i = 0; i < target; i++) {
    total += xpForNextLevel(i);
  }
  return total;
}

function calculateLevelFromXp(totalXp) {
  let lvl = 0;
  let remaining = Math.max(0, Number(totalXp) || 0);
  while (remaining >= xpForNextLevel(lvl) && lvl < 1000) {
    remaining -= xpForNextLevel(lvl);
    lvl++;
  }
  return lvl;
}

function sortLeaderboardEntries(list) {
  return [...list].sort(
    (a, b) =>
      (Number(b.level) || 0) - (Number(a.level) || 0) ||
      (Number(b.xp) || 0) - (Number(a.xp) || 0) ||
      (Number(b.totalMessages) || 0) - (Number(a.totalMessages) || 0) ||
      (Number(b.voiceMinutes) || 0) - (Number(a.voiceMinutes) || 0)
  );
}

const LABEL_CLASS =
  'block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const INNER_INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LEVEL_VARIABLES = [
  '<kullanıcı>',
  '<kullanıcıadı>',
  '<seviye>',
  '<sunucu>',
  '<xp>',
];

function ToggleSwitch({ enabled, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={onClick}
      className={`relative inline-flex h-5 w-9 p-0.5 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none ${
        enabled ? 'bg-emerald-500' : 'bg-zinc-800'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
          enabled ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export default function LevelsDashboardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  const [activeTab, setActiveTab] = useState('settings'); // 'settings' | 'notification' | 'rewards' | 'leaderboard'

  const [newRewardLevel, setNewRewardLevel] = useState(5);
  const [newRewardRoleId, setNewRewardRoleId] = useState('');
  const [searchUser, setSearchUser] = useState('');
  const [channelSearch, setChannelSearch] = useState('');
  const [roleSearch, setRoleSearch] = useState('');

  const [settings, setSettings] = useState({
    enabled: true,
    minXp: 15,
    maxXp: 25,
    cooldownSeconds: 60,
    voiceXpEnabled: true,
    voiceXpPerMinute: 10,
    channelType: 'CURRENT', // 'CURRENT', 'CUSTOM', 'DM'
    logChannelId: '',
    messageType: 'CONTAINER', // 'CONTAINER', 'EMBED'
    levelUpMessage:
      'Tebrikler <kullanıcı>! Seviye atladın ve Seviye **<seviye>** oldun! 🎉',
    rewards: [], // [{ level: 5, roleId: "...", roleName: "..." }]
    ignoredChannelIds: [],
    ignoredRoleIds: [],
    boosterMultiplier: 1.5,
  });

  const [leaderboard, setLeaderboard] = useState([]);
  const [editingUser, setEditingUser] = useState(null);
  const [editLevel, setEditLevel] = useState(0);
  const [editXp, setEditXp] = useState(0);
  const [resettingUser, setResettingUser] = useState(null);
  const [resetIncludeStats, setResetIncludeStats] = useState(true);
  const [userActionLoading, setUserActionLoading] = useState(false);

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

        const res = await fetch(`/api/guilds/${guildId}/levels`);
        if (res.ok) {
          const data = await res.json();
          if (data.settings) {
            setSettings((prev) => ({
              ...prev,
              ...data.settings,
              rewards: Array.isArray(data.settings.rewards)
                ? data.settings.rewards
                : [],
              ignoredChannelIds: Array.isArray(data.settings.ignoredChannelIds)
                ? data.settings.ignoredChannelIds
                : [],
              ignoredRoleIds: Array.isArray(data.settings.ignoredRoleIds)
                ? data.settings.ignoredRoleIds
                : [],
            }));
          }
          if (Array.isArray(data.leaderboard)) {
            setLeaderboard(data.leaderboard);
          }
        }
      } catch (err) {
        console.error('Seviye verisi yüklenirken hata:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [guildId]);

  const guild = guildDetails?.guild;
  const roles = (guildDetails?.roles || []).filter((r) => r.name !== '@everyone');
  const textChannels = guildDetails?.textChannels || [];

  useEffect(() => {
    if (roles.length > 0 && !newRewardRoleId) {
      setNewRewardRoleId(roles[0].id);
    }
  }, [roles, newRewardRoleId]);

  const showToast = (type, text) => {
    setSaveStatus({ type, text });
    setTimeout(() => setSaveStatus(null), 4000);
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!guildId) return;

    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/levels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast('success', 'Seviye ve XP ayarları başarıyla kaydedildi!');
        notifyModuleStatus('levels', settings.enabled);
        if (data.settings) setSettings(data.settings);
      } else {
        showToast('error', data.error || 'Kaydetme işlemi başarısız oldu.');
      }
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddReward = () => {
    if (!newRewardRoleId) return;
    const foundRole = roles.find((r) => r.id === newRewardRoleId);
    const roleName = foundRole ? foundRole.name : 'Rol';

    const existing = settings.rewards.find(
      (r) => r.level === Number(newRewardLevel)
    );
    if (existing) {
      showToast(
        'error',
        `Seviye ${newRewardLevel} için zaten bir rol ödülü tanımlanmış.`
      );
      return;
    }

    const updated = [
      ...settings.rewards,
      {
        level: Number(newRewardLevel),
        roleId: newRewardRoleId,
        roleName,
      },
    ].sort((a, b) => a.level - b.level);

    setSettings({ ...settings, rewards: updated });
    setNewRewardLevel((prev) => Number(prev) + 5);
  };

  const handleRemoveReward = (index) => {
    const updated = [...settings.rewards];
    updated.splice(index, 1);
    setSettings({ ...settings, rewards: updated });
  };

  const toggleIgnoredChannel = (chId) => {
    const list = [...(settings.ignoredChannelIds || [])];
    const idx = list.indexOf(chId);
    if (idx > -1) {
      list.splice(idx, 1);
    } else {
      list.push(chId);
    }
    setSettings({ ...settings, ignoredChannelIds: list });
  };

  const toggleIgnoredRole = (rId) => {
    const list = [...(settings.ignoredRoleIds || [])];
    const idx = list.indexOf(rId);
    if (idx > -1) {
      list.splice(idx, 1);
    } else {
      list.push(rId);
    }
    setSettings({ ...settings, ignoredRoleIds: list });
  };

  const appendVariable = (variable) => {
    const current = settings.levelUpMessage || '';
    const separator =
      current.length > 0 && !current.endsWith(' ') ? ' ' : '';
    setSettings({
      ...settings,
      levelUpMessage: `${current}${separator}${variable}`,
    });
  };

  const openEditModal = (userItem) => {
    setEditingUser(userItem);
    setEditLevel(Number(userItem.level) || 0);
    setEditXp(Number(userItem.xp) || 0);
  };

  const handleEditLevelChange = (val) => {
    if (val === '') {
      setEditLevel('');
      return;
    }
    const parsed = Math.max(0, Math.min(1000, Math.floor(Number(val) || 0)));
    setEditLevel(parsed);
    setEditXp(totalXpForLevel(parsed));
  };

  const handleEditXpChange = (val) => {
    if (val === '') {
      setEditXp('');
      return;
    }
    const parsed = Math.max(0, Math.min(1000000000, Math.floor(Number(val) || 0)));
    setEditXp(parsed);
    setEditLevel(calculateLevelFromXp(parsed));
  };

  const refreshLeaderboardFromServer = async () => {
    try {
      const res = await fetch(`/api/guilds/${guildId}/levels`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.leaderboard)) {
          setLeaderboard(data.leaderboard);
        }
      }
    } catch {
      // Sessiz geç
    }
  };

  const handleSaveUserLevel = async (e) => {
    if (e) e.preventDefault();
    if (!guildId || !editingUser || userActionLoading) return;

    const finalLevel = Math.max(0, Math.min(1000, Math.floor(Number(editLevel) || 0)));
    const finalXp = Math.max(0, Math.min(1000000000, Math.floor(Number(editXp) || 0)));

    setUserActionLoading(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/levels/user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editingUser.userId,
          level: finalLevel,
          xp: finalXp,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast('error', data.error || 'Üye seviyesi güncellenemedi.');
        return;
      }

      setLeaderboard((prev) =>
        sortLeaderboardEntries(
          prev.map((u) =>
            u.userId === editingUser.userId
              ? { ...u, level: finalLevel, xp: finalXp }
              : u
          )
        )
      );
      showToast(
        'success',
        `${editingUser.displayName || editingUser.username} seviyesi güncellendi (Lvl ${finalLevel}).`
      );
      setEditingUser(null);
      refreshLeaderboardFromServer();
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    } finally {
      setUserActionLoading(false);
    }
  };

  const openResetModal = (userItem) => {
    setResettingUser(userItem);
    setResetIncludeStats(true);
  };

  const handleConfirmResetUser = async () => {
    if (!guildId || !resettingUser || userActionLoading) return;

    setUserActionLoading(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/levels/user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: resettingUser.userId,
          action: 'reset',
          resetStats: resetIncludeStats,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast('error', data.error || 'Üye seviyesi sıfırlanamadı.');
        return;
      }

      setLeaderboard((prev) =>
        sortLeaderboardEntries(
          prev.map((u) =>
            u.userId === resettingUser.userId
              ? {
                  ...u,
                  level: 0,
                  xp: 0,
                  totalMessages: resetIncludeStats ? 0 : u.totalMessages,
                  voiceMinutes: resetIncludeStats ? 0 : u.voiceMinutes,
                }
              : u
          )
        )
      );
      showToast(
        'success',
        `${resettingUser.displayName || resettingUser.username} seviyesi sıfırlandı.`
      );
      setResettingUser(null);
      refreshLeaderboardFromServer();
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    } finally {
      setUserActionLoading(false);
    }
  };

  const filteredChannels = textChannels.filter((ch) =>
    ch.name.toLowerCase().includes(channelSearch.toLowerCase())
  );

  const filteredRoles = roles.filter((r) =>
    r.name.toLowerCase().includes(roleSearch.toLowerCase())
  );

  const filteredLeaderboard = leaderboard.filter((u) => {
    if (!searchUser) return true;
    const q = searchUser.toLowerCase();
    const nameMatch = (u.displayName || '').toLowerCase().includes(q);
    const userMatch = (u.username || '').toLowerCase().includes(q);
    const idMatch = String(u.userId || '').includes(q);
    return nameMatch || userMatch || idMatch;
  });

  const selectedLogChannel = textChannels.find(
    (ch) => ch.id === settings.logChannelId
  );

  const previewTargetLabel =
    settings.channelType === 'DM'
      ? 'Özel Mesaj (DM)'
      : settings.channelType === 'CUSTOM'
      ? `#${selectedLogChannel?.name || 'seviye-log'}`
      : '#mevcut-kanal';

  const parsedLevelUpPreview =
    settings.levelUpMessage
      ?.replace(/<kullanıcı>/gi, '@Can')
      ?.replace(/<kullanıcıadı>/gi, 'Can')
      ?.replace(/<seviye>/gi, '15')
      ?.replace(/<sunucu>/gi, guild?.name || 'Midnight Sunucusu')
      ?.replace(/<xp>/gi, '2,450') || 'Tebrikler! Seviye atladın!';

  const tabs = [
    { id: 'settings', label: 'Genel & XP Oranları', icon: Sliders },
    { id: 'notification', label: 'Seviye Bildirimi', icon: MessageSquare },
    {
      id: 'rewards',
      label: 'Rol Ödülleri',
      icon: Award,
      count: settings.rewards?.length || 0,
    },
    {
      id: 'leaderboard',
      label: 'Liderlik Tablosu',
      icon: Trophy,
      count: leaderboard.length,
    },
  ];

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn text-zinc-100">
      {/* Üst Kontrol Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-3">
            <span
              className={`w-2 h-2 rounded-full ${
                settings.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
            <span className="text-xs font-medium text-zinc-200">
              Seviye & XP Sistemi
            </span>
            <ToggleSwitch
              enabled={settings.enabled}
              onClick={() =>
                setSettings((prev) => ({ ...prev, enabled: !prev.enabled }))
              }
            />
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-zinc-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-zinc-400" />
            <span>Booster</span>
            <span className="font-mono text-zinc-200">
              ×{settings.boosterMultiplier || 1}
            </span>
          </div>

          {settings.voiceXpEnabled && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-zinc-400 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
              <span>Ses XP:</span>
              <span className="font-mono text-zinc-200">
                {settings.voiceXpPerMinute}/dk
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {saving ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
        </button>
      </div>

      {/* Kaydetme Durumu Bildirimi */}
      {saveStatus && (
        <div
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium border animate-fadeIn ${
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

      {/* 4 Sekmeli Monokrom Pill Bar */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111113] border border-white/[0.08]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-zinc-400" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#161618] border border-white/[0.06] text-[10px] font-mono text-zinc-400">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* İçerik Alanı */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
          <div className="h-56 rounded-xl bg-[#111113] border border-white/[0.08]" />
          <div className="h-56 rounded-xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <>
          {/* SEKME 1: Genel & XP Oranları */}
          {activeTab === 'settings' && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 1. Mesaj Başına XP */}
                <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-4 space-y-4">
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/[0.06]">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                        <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Mesaj Başına XP</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Metin kanallarında her mesajda verilecek rastgele XP aralığı ve bekleme süresi.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Minimum XP</label>
                      <input
                        type="number"
                        min="1"
                        max="500"
                        value={settings.minXp}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            minXp: Number(e.target.value),
                          })
                        }
                        className={INNER_INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Maksimum XP</label>
                      <input
                        type="number"
                        min="1"
                        max="500"
                        value={settings.maxXp}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            maxXp: Number(e.target.value),
                          })
                        }
                        className={INNER_INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>
                        Mesaj Cooldown (Saniye)
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="600"
                        value={settings.cooldownSeconds}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            cooldownSeconds: Number(e.target.value),
                          })
                        }
                        className={INNER_INPUT_CLASS}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Spam koruması için üyenin XP kazanma aralığı.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>
                        Booster (Takviyeci) Çarpanı
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="1.0"
                        max="5.0"
                        value={settings.boosterMultiplier}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            boosterMultiplier: parseFloat(e.target.value) || 1,
                          })
                        }
                        className={INNER_INPUT_CLASS}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Örn: 1.5x = %50 daha fazla XP kazancı.
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. Sesli Kanal XP */}
                <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-4 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                          <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Sesli Kanal XP</span>
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          Aktif seste bulunan üyelere dakikada bir XP verir (kulaklığı kapalı/tek üyeler hariç).
                        </p>
                      </div>
                      <ToggleSwitch
                        enabled={settings.voiceXpEnabled}
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            voiceXpEnabled: !prev.voiceXpEnabled,
                          }))
                        }
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>
                        Dakika Başına Ses XP
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={settings.voiceXpPerMinute}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            voiceXpPerMinute: Number(e.target.value),
                          })
                        }
                        className={INNER_INPUT_CLASS}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Ses odasında geçirilen her 60 saniye için eklenecek temel deneyim puanı.
                      </p>
                    </div>
                  </div>

                  {/* Seviye Formülü */}
                  <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06] space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                        <Zap className="w-3 h-3 text-zinc-400" />
                        <span>Seviye Formülü</span>
                      </span>
                      <span className="text-[11px] font-mono text-zinc-300">
                        XP(seviye) = 5 × (seviye²) + 50 × seviye + 100
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-400">
                      <span>
                        Seviye 1: <strong className="text-zinc-200">100 XP</strong>
                      </span>
                      <span>
                        Seviye 5: <strong className="text-zinc-200">475 XP</strong>
                      </span>
                      <span>
                        Seviye 10:{' '}
                        <strong className="text-zinc-200">1,100 XP</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. XP Kazanımı Engellenen Kanallar */}
                <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                        <Hash className="w-3.5 h-3.5 text-zinc-400" />
                        <span>XP Kazanımı Engellenen Kanallar</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Seçili kanallarda gönderilen mesajlar için XP verilmez.
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.06] text-[10px] font-mono text-zinc-300 shrink-0">
                      {settings.ignoredChannelIds?.length || 0} Engellendi
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
                    <input
                      type="text"
                      placeholder="Kanallarda ara..."
                      value={channelSearch}
                      onChange={(e) => setChannelSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#111113] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
                    />
                  </div>

                  <div className="max-h-56 overflow-y-auto subtle-scroll space-y-1.5 pr-1">
                    {filteredChannels.map((ch) => {
                      const isIgnored = settings.ignoredChannelIds?.includes(
                        ch.id
                      );
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => toggleIgnoredChannel(ch.id)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer border ${
                            isIgnored
                              ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                              : 'bg-[#111113] hover:bg-[#18181b] border-white/[0.06] text-zinc-300'
                          }`}
                        >
                          <span className="truncate font-medium">
                            # {ch.name}
                          </span>
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                              isIgnored ? 'text-rose-400' : 'text-zinc-500'
                            }`}
                          >
                            {isIgnored ? 'Engellendi' : 'Aktif'}
                          </span>
                        </button>
                      );
                    })}
                    {filteredChannels.length === 0 && (
                      <div className="text-center py-6 text-zinc-500 text-xs">
                        Eşleşen kanal bulunamadı.
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. XP Kazanımı Engellenen Roller */}
                <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                        <Shield className="w-3.5 h-3.5 text-zinc-400" />
                        <span>XP Kazanımı Engellenen Roller</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Bu rollere sahip üyeler metin ve ses kanallarından XP kazanamaz.
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.06] text-[10px] font-mono text-zinc-300 shrink-0">
                      {settings.ignoredRoleIds?.length || 0} Engellendi
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
                    <input
                      type="text"
                      placeholder="Rollerde ara..."
                      value={roleSearch}
                      onChange={(e) => setRoleSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#111113] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
                    />
                  </div>

                  <div className="max-h-56 overflow-y-auto subtle-scroll space-y-1.5 pr-1">
                    {filteredRoles.map((r) => {
                      const isIgnored = settings.ignoredRoleIds?.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => toggleIgnoredRole(r.id)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer border ${
                            isIgnored
                              ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                              : 'bg-[#111113] hover:bg-[#18181b] border-white/[0.06] text-zinc-300'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate font-medium">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: r.color || '#99aab5' }}
                            />
                            <span className="truncate">@{r.name}</span>
                          </span>
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                              isIgnored ? 'text-rose-400' : 'text-zinc-500'
                            }`}
                          >
                            {isIgnored ? 'Engellendi' : 'Aktif'}
                          </span>
                        </button>
                      );
                    })}
                    {filteredRoles.length === 0 && (
                      <div className="text-center py-6 text-zinc-500 text-xs">
                        Eşleşen rol bulunamadı.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SEKME 2: Seviye Bildirimi */}
          {activeTab === 'notification' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Sol Yapılandırma Kartı */}
              <div className="lg:col-span-7 bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                    <MessageSquare className="w-4 h-4 text-zinc-400" />
                    <span>Seviye Atlama Bildirimi Ayarları</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>Bildirim Kanalı Hedefi</label>
                    <select
                      value={settings.channelType}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          channelType: e.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="CURRENT">
                        Mevcut Kanal (Kullanıcının yazdığı kanal)
                      </option>
                      <option value="CUSTOM">Belirli Özel Log Kanalı</option>
                      <option value="DM">Kullanıcının Özel Mesajı (DM)</option>
                    </select>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Kart Formatı</label>
                    <select
                      value={settings.messageType}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          messageType: e.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="CONTAINER">
                        Modern Kart (Components V2)
                      </option>
                      <option value="EMBED">Klasik Embed Kartı</option>
                    </select>
                  </div>
                </div>

                {settings.channelType === 'CUSTOM' && (
                  <div>
                    <label className={LABEL_CLASS}>Özel Log Kanalı</label>
                    <select
                      value={settings.logChannelId || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          logChannelId: e.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">Bir kanal seçin...</option>
                      {textChannels.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          # {ch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className={LABEL_CLASS}>
                    Seviye Atlama Mesaj Şablonu
                  </label>
                  <textarea
                    rows={4}
                    value={settings.levelUpMessage}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        levelUpMessage: e.target.value,
                      })
                    }
                    placeholder="Tebrikler <kullanıcı>! Seviye <seviye> oldun!"
                    className={`${INPUT_CLASS} resize-none`}
                  />

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500 mr-1">
                      Değişken ekle:
                    </span>
                    {LEVEL_VARIABLES.map((variable) => (
                      <button
                        key={variable}
                        type="button"
                        onClick={() => appendVariable(variable)}
                        className="px-2 py-0.5 rounded-md bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-[11px] font-mono text-zinc-300 transition-colors cursor-pointer"
                      >
                        {variable}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sağ Canlı Önizleme (Sabit kompakt yükseklik + sticky) */}
              <div className="lg:col-span-5 lg:sticky lg:top-5 bg-[#111113] border border-white/[0.08] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <Eye className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Canlı Önizleme</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#161618] border border-white/[0.06] text-[10px] font-mono text-zinc-400">
                      {previewTargetLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#161618] border border-white/[0.06] text-[10px] font-mono text-zinc-300">
                      {settings.messageType === 'CONTAINER'
                        ? 'Components V2'
                        : 'Embed'}
                    </span>
                  </div>
                </div>

                {/* Discord Önizleme Kartı */}
                <div className="rounded-xl bg-[#1c1d22] border border-white/[0.06] p-4 space-y-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-zinc-800 border border-white/[0.08] flex items-center justify-center text-[11px] font-semibold text-zinc-200">
                      M
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white">
                        Midnight Bot
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-zinc-700 text-[9px] font-semibold uppercase tracking-wider text-zinc-200">
                        BOT
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        Bugün 14:30
                      </span>
                    </div>
                  </div>

                  <div
                    className={`rounded-lg bg-[#161618] p-3.5 space-y-2.5 border border-white/[0.06] ${
                      settings.messageType === 'EMBED'
                        ? 'border-l-2 border-l-emerald-500'
                        : ''
                    }`}
                  >
                    <div className="text-sm font-semibold text-white flex items-center gap-2">
                      <span>🏆</span>
                      <span>Seviye Atladın!</span>
                    </div>

                    <p className="text-zinc-300 leading-relaxed break-words">
                      {parsedLevelUpPreview}
                    </p>

                    <div className="border-t border-white/[0.06] pt-2.5 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                        <span>
                          Yeni Seviye:{' '}
                          <code className="px-1.5 py-0.5 rounded bg-[#111113] border border-white/[0.06] text-zinc-200 font-mono">
                            15
                          </code>
                        </span>
                        <span>•</span>
                        <span>
                          Toplam XP:{' '}
                          <code className="px-1.5 py-0.5 rounded bg-[#111113] border border-white/[0.06] text-zinc-200 font-mono">
                            2,450
                          </code>
                        </span>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-[#111113] overflow-hidden border border-white/[0.06]">
                        <div className="h-full w-[52%] bg-emerald-500 rounded-full" />
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">
                        %52 • 280 / 540 XP
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SEKME 3: Rol Ödülleri */}
          {activeTab === 'rewards' && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-5">
              {/* Yeni Rol Ödülü Ekleme Barı */}
              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-4 space-y-3">
                <div>
                  <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                    <Plus className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Yeni Rol Ödülü Tanımla</span>
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Üyeler belirli bir seviyeye ulaştığında seçilen Discord rolünü otomatik alır.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className={LABEL_CLASS}>Hedef Seviye</label>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={newRewardLevel}
                      onChange={(e) =>
                        setNewRewardLevel(Number(e.target.value))
                      }
                      className={INNER_INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Verilecek Rol</label>
                    <select
                      value={newRewardRoleId}
                      onChange={(e) => setNewRewardRoleId(e.target.value)}
                      className={INNER_INPUT_CLASS}
                    >
                      {roles.length === 0 ? (
                        <option value="">Sunucuda rol bulunamadı</option>
                      ) : (
                        roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddReward}
                    disabled={!newRewardRoleId}
                    className="w-full px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ödülü Ekle</span>
                  </button>
                </div>
              </div>

              {/* Tanımlı Ödüller */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                    <Award className="w-3.5 h-3.5 text-zinc-400" />
                    <span>
                      Aktif Seviye Rol Ödülleri ({settings.rewards?.length || 0}
                      )
                    </span>
                  </h3>
                </div>

                {!settings.rewards || settings.rewards.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#161618]/50 py-10 px-4 text-center space-y-1.5">
                    <Award className="w-5 h-5 text-zinc-500 mx-auto" />
                    <div className="text-xs font-medium text-zinc-300">
                      Henüz rol ödülü tanımlanmamış
                    </div>
                    <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
                      Yukarıdaki formu kullanarak Seviye 5, 10, 20 gibi aşamalara özel roller bağlayabilirsiniz.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {settings.rewards.map((rw, idx) => {
                      const matchedRole = roles.find((r) => r.id === rw.roleId);
                      return (
                        <div
                          key={`${rw.level}-${rw.roleId}-${idx}`}
                          className="flex items-center justify-between p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] text-xs"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
                              <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span>Seviye {rw.level}</span>
                            </div>
                            <div className="text-zinc-100 font-medium flex items-center gap-2 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    matchedRole?.color || '#a1a1aa',
                                }}
                              />
                              <span className="truncate">
                                @{matchedRole?.name || rw.roleName || rw.roleId}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveReward(idx)}
                            className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                            title="Ödülü Kaldır"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SEKME 4: Liderlik Tablosu */}
          {activeTab === 'leaderboard' && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div>
                  <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                    <Trophy className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Sunucu Seviye Sıralaması</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#161618] border border-white/[0.06] text-[10px] font-mono text-zinc-400">
                      {filteredLeaderboard.length}
                    </span>
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Sunucunuzun en aktif ilk 50 üyesi XP ve seviyelerine göre sıralanır.
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Üye adı veya ID ile ara..."
                    value={searchUser}
                    onChange={(e) => setSearchUser(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
                  />
                </div>
              </div>

              {filteredLeaderboard.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#161618]/50 py-10 text-center text-zinc-500 text-xs">
                  Henüz XP kazanmış veya aramayla eşleşen üye bulunmuyor.
                </div>
              ) : (
                <div className="bg-[#161618] border border-white/[0.06] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.06] text-zinc-500 font-semibold uppercase tracking-wider text-[10px]">
                        <th className="py-3 px-4">Sıra</th>
                        <th className="py-3 px-4">Üye</th>
                        <th className="py-3 px-4">Seviye</th>
                        <th className="py-3 px-4">Toplam XP</th>
                        <th className="py-3 px-4">Mesaj Sayısı</th>
                        <th className="py-3 px-4">Ses Süresi</th>
                        <th className="py-3 px-4 text-right">İşlemler</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {filteredLeaderboard.map((item, i) => (
                        <tr
                          key={item.userId || i}
                          className="hover:bg-white/[0.02] transition-colors"
                        >
                          <td className="py-2.5 px-4 font-mono">
                            <span
                              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-[11px] font-semibold border ${
                                i === 0
                                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                                  : i === 1
                                  ? 'bg-zinc-400/10 text-zinc-200 border-zinc-400/20'
                                  : i === 2
                                  ? 'bg-orange-500/10 text-orange-300 border-orange-500/20'
                                  : 'bg-[#111113] border-white/[0.06] text-zinc-400'
                              }`}
                            >
                              #{i + 1}
                            </span>
                          </td>

                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full overflow-hidden bg-[#111113] border border-white/[0.08] flex items-center justify-center shrink-0">
                                {item.avatar ? (
                                  <img
                                    src={item.avatar}
                                    alt={item.username}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <User className="w-3.5 h-3.5 text-zinc-500" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-medium text-zinc-100 text-xs truncate max-w-[160px]">
                                    {item.displayName || item.username}
                                  </span>
                                  {item.isBooster && (
                                    <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#f47fff]/15 text-[#f47fff] border border-[#f47fff]/30">
                                      Booster
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-zinc-500 font-mono truncate">
                                  @{item.username || item.userId}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.06] text-zinc-200 font-mono text-[11px]">
                              Lvl {item.level}
                            </span>
                          </td>

                          <td className="py-2.5 px-4 font-mono font-medium text-zinc-200">
                            {(item.xp || 0).toLocaleString()} XP
                          </td>

                          <td className="py-2.5 px-4 font-mono text-zinc-400">
                            {(item.totalMessages || 0).toLocaleString()}
                          </td>

                          <td className="py-2.5 px-4 font-mono text-zinc-400">
                            {item.voiceMinutes || 0} dk
                          </td>

                          <td className="py-2.5 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111113] hover:bg-white/[0.06] border border-white/[0.08] text-[11px] font-medium text-zinc-200 transition-colors cursor-pointer"
                                title="Seviye / XP Düzenle"
                              >
                                <Pencil className="w-3 h-3 text-zinc-400" />
                                <span className="hidden sm:inline">Düzenle</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openResetModal(item)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/30 text-[11px] font-medium text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                                title="Seviyeyi Sıfırla"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span className="hidden sm:inline">Sıfırla</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Üye Seviye / XP Düzenleme Modalı */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => !userActionLoading && setEditingUser(null)}
        >
          <div
            className="w-full max-w-md bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full overflow-hidden bg-[#161618] border border-white/[0.08] flex items-center justify-center shrink-0">
                  {editingUser.avatar ? (
                    <img
                      src={editingUser.avatar}
                      alt={editingUser.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-4 h-4 text-zinc-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold text-zinc-100 truncate">
                    {editingUser.displayName || editingUser.username}
                  </h3>
                  <p className="text-[11px] text-zinc-500 font-mono truncate">
                    @{editingUser.username || editingUser.userId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={userActionLoading}
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserLevel} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Seviye</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={editLevel}
                    onChange={(e) => handleEditLevelChange(e.target.value)}
                    className={INPUT_CLASS}
                    required
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Toplam XP</label>
                  <input
                    type="number"
                    min={0}
                    max={1000000000}
                    value={editXp}
                    onChange={(e) => handleEditXpChange(e.target.value)}
                    className={INPUT_CLASS}
                    required
                  />
                </div>
              </div>

              <div className="rounded-lg bg-[#161618] border border-white/[0.06] px-3 py-2 text-[11px] text-zinc-400">
                Seviye değiştiğinde o seviye için gereken minimum XP otomatik hesaplanır; dilerseniz Toplam XP alanını ayrıca ayarlayabilirsiniz.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  disabled={userActionLoading}
                  onClick={() => setEditingUser(null)}
                  className="px-3.5 py-2 rounded-lg bg-[#161618] hover:bg-[#1c1c1f] border border-white/[0.06] text-xs font-medium text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={userActionLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{userActionLoading ? 'Kaydediliyor...' : 'Kaydet'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Üye Seviye Sıfırlama Onay Modalı */}
      {resettingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => !userActionLoading && setResettingUser(null)}
        >
          <div
            className="w-full max-w-md bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <RotateCcw className="w-4 h-4 text-rose-400" />
                <span>Üye Seviyesini Sıfırla</span>
              </div>
              <button
                type="button"
                disabled={userActionLoading}
                onClick={() => setResettingUser(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-zinc-300 leading-relaxed">
                <strong className="text-zinc-100">
                  {resettingUser.displayName || resettingUser.username}
                </strong>{' '}
                adlı üyenin seviyesi (<span className="font-mono">Lvl {resettingUser.level}</span>) ve XP değeri (<span className="font-mono">{(resettingUser.xp || 0).toLocaleString()} XP</span>) sıfırlanacak.
              </p>

              <label className="flex items-center gap-2.5 p-3 rounded-lg bg-[#161618] border border-white/[0.06] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={resetIncludeStats}
                  onChange={(e) => setResetIncludeStats(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-700 bg-[#111113] accent-rose-500 cursor-pointer"
                />
                <span className="text-xs text-zinc-300">
                  Mesaj sayısı ve ses süresini de sıfırla
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                disabled={userActionLoading}
                onClick={() => setResettingUser(null)}
                className="px-3.5 py-2 rounded-lg bg-[#161618] hover:bg-[#1c1c1f] border border-white/[0.06] text-xs font-medium text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={userActionLoading}
                onClick={handleConfirmResetUser}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{userActionLoading ? 'Sıfırlanıyor...' : 'Evet, Sıfırla'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
