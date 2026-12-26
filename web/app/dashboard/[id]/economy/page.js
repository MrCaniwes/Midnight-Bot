'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'next/navigation';
import {
  Coins,
  Briefcase,
  Heart,
  TrendingUp,
  Award,
  Sparkles,
  Plus,
  Trash2,
  Edit2,
  Sliders,
  Users,
  X,
  Search,
  Dices,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import SaveBar from '@/components/dashboard/SaveBar';
import { useSettingsForm } from '@/components/dashboard/useSettingsForm';
import { usePanel } from '@/components/dashboard/PanelProvider';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-[12px] font-medium text-zinc-400 mb-1';

const MODAL_TITLES = {
  job: 'Meslek',
  ring: 'Evlilik Yüzüğü',
  investment: 'Yatırım',
  role: 'Rol Ürünü',
  charm: 'Büyülü Tılsım',
  game: 'Bahis Oyunu',
};

const GAME_TYPE_LABELS = {
  CHANCE: 'Şans Oyunu',
  SLOT: 'Özel Slot',
  CHOICE: 'Seçimli Tahmin',
};

export default function EconomyDashboardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const { failLoad } = usePanel();
  const [mounted, setMounted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  const [activeTab, setActiveTab] = useState('jobs');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState('job'); // 'job' | 'ring' | 'investment' | 'role' | 'charm'
  const [editingIndex, setEditingIndex] = useState(null);
  const [modalForm, setModalForm] = useState({});

  const [leaderboard, setLeaderboard] = useState([]);
  const [searchUser, setSearchUser] = useState('');

  const [settings, setSettings] = useState({
    enabled: true,
    currencyName: 'Midnight Coin',
    currencyEmoji: '🪙',
    startBalance: 1000,
    dailyAmount: 1000,
    dailyCooldownHours: 24,
    workCooldownMinutes: 10,
    workMin: 250,
    workMax: 750,
    maxGambleBet: 100000,
    jobs: [],
    rings: [],
    investments: [],
    roles: [],
    charms: [],
    games: [],
  });

  useEffect(() => {
    setMounted(true);
  }, []);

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

        const ecoRes = await fetch(`/api/guilds/${guildId}/economy`);
        if (ecoRes.ok) {
          const ecoData = await ecoRes.json();
          if (ecoData.settings) {
            setSettings((prev) => ({
              ...prev,
              ...ecoData.settings,
            }));
          }
          if (Array.isArray(ecoData.leaderboard)) {
            setLeaderboard(ecoData.leaderboard);
          }
        } else {
          failLoad();
        }
      } catch (err) {
        console.error('Ekonomi verisi yüklenirken hata:', err);
        failLoad();
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [guildId]);

  const form = useSettingsForm(settings, setSettings, !loading);

  const handleSave = async () => {
    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/economy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSaveStatus({
          type: data.warning ? 'warning' : 'success',
          text: data.warning || 'Ekonomi ve mağaza ayarları kaydedildi.',
        });
        notifyModuleStatus('economy', settings.enabled);
        if (data.settings) setSettings(data.settings);
        form.markSaved(data.settings ? undefined : settings);
      } else {
        setSaveStatus({ type: 'error', text: data.error || 'Kaydetme işlemi başarısız oldu.' });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', text: 'Bağlantı hatası: ' + err.message });
    } finally {
      setSaving(false);
    }
  };

  const openModal = (type, item = null, index = null) => {
    setModalType(type);
    setEditingIndex(index);
    if (item) {
      setModalForm({
        ...item,
        symbolsText: Array.isArray(item.symbols) ? item.symbols.join(', ') : '',
        choicesText: Array.isArray(item.choices) ? item.choices.join(', ') : '',
      });
    } else {
      if (type === 'job') {
        setModalForm({
          id: `job_${Date.now()}`,
          isim: '',
          emoji: '💼',
          fiyat: 10000,
          bonusYuzdesi: 15,
          aciklama: '',
        });
      } else if (type === 'ring') {
        setModalForm({
          id: `ring_${Date.now()}`,
          isim: '',
          emoji: '💍',
          fiyat: 25000,
          bonusYuzdesi: 10,
          aciklama: '',
        });
      } else if (type === 'investment') {
        setModalForm({
          id: `inv_${Date.now()}`,
          isim: '',
          fiyat: 50000,
          saatlikGelir: 500,
          riskOrani: 0.05,
          riskMesaji: 'İşletmede aksilik çıktı!',
          aciklama: '',
        });
      } else if (type === 'role') {
        setModalForm({
          id: `role_${Date.now()}`,
          isim: '',
          roleId: '',
          fiyat: 100000,
          aciklama: '',
        });
      } else if (type === 'charm') {
        setModalForm({
          id: `charm_${Date.now()}`,
          isim: '',
          emoji: '🧿',
          fiyat: 40000,
          tur: 'gelir',
          bonusYuzde: 25,
          sureSaat: 2,
          aciklama: '',
        });
      } else if (type === 'game') {
        setModalForm({
          id: `game_${Date.now()}`,
          builtIn: false,
          enabled: true,
          isim: '',
          emoji: '🎰',
          aciklama: '',
          gameType: 'CHANCE',
          minBet: 10,
          maxBet: 0,
          winChance: 45,
          multiplier: 2,
          jackpotMultiplier: 5,
          symbolsText: '🍒, 🍋, 🍇, 💎, 7️⃣',
          choicesText: '🔴 Kırmızı, ⚫ Siyah, 🟢 Yeşil',
          winMessage: '',
          loseMessage: '',
          cooldownSeconds: 0,
        });
      }
    }
    setModalOpen(true);
  };

  const saveModalForm = (e) => {
    e.preventDefault();
    const listKey =
      modalType === 'job'
        ? 'jobs'
        : modalType === 'ring'
        ? 'rings'
        : modalType === 'investment'
        ? 'investments'
        : modalType === 'role'
        ? 'roles'
        : modalType === 'charm'
        ? 'charms'
        : 'games';

    let payload = { ...modalForm };
    if (modalType === 'game') {
      const { symbolsText, choicesText, ...rest } = payload;
      payload = { ...rest };
      if (payload.gameType === 'SLOT') {
        const parsed = String(symbolsText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        payload.symbols =
          parsed.length >= 3 ? parsed : ['🍒', '🍋', '🍇', '💎', '7️⃣'];
      }
      if (payload.gameType === 'CHOICE') {
        const parsed = String(choicesText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 5);
        payload.choices =
          parsed.length >= 2 ? parsed : ['🔴 Kırmızı', '⚫ Siyah', '🟢 Yeşil'];
      }
    }

    const currentList = [...(settings[listKey] || [])];
    if (editingIndex !== null) {
      currentList[editingIndex] = payload;
    } else {
      currentList.push(payload);
    }

    setSettings({ ...settings, [listKey]: currentList });
    setModalOpen(false);
  };

  const handleToggleGame = (gameIdx) => {
    const currentGames = [...(settings.games || [])];
    if (!currentGames[gameIdx]) return;
    currentGames[gameIdx] = {
      ...currentGames[gameIdx],
      enabled: currentGames[gameIdx].enabled === false ? true : false,
    };
    setSettings({ ...settings, games: currentGames });
  };

  const handleDeleteItem = (listKey, index) => {
    const currentList = [...(settings[listKey] || [])];
    currentList.splice(index, 1);
    setSettings({ ...settings, [listKey]: currentList });
  };

  const roles = (guildDetails?.roles || []).filter((r) => r.name !== '@everyone');

  const catalogConfigs = {
    jobs: {
      modalType: 'job',
      title: 'Dinamik Meslek Listesi',
      desc: 'Üyeler mağazadan bu meslekleri satın alıp /çalış komutuyla maaş bonusu kazanır.',
      addLabel: 'Yeni Meslek',
      emptyText: 'Henüz mağazaya meslek eklenmedi.',
      defaultEmoji: '💼',
      metaRows: (item) => [
        { label: 'Maaş Bonusu', value: `+${item.bonusYuzdesi}% Fazla Kazanç`, tone: 'text-emerald-400' },
      ],
    },
    rings: {
      modalType: 'ring',
      title: 'Evlilik Yüzükleri',
      desc: 'Üyeler yüzük satın alıp /evlen komutuyla eşlerine teklif eder ve ortak kazanç bonusu alır.',
      addLabel: 'Yeni Yüzük',
      emptyText: 'Henüz mağazaya evlilik yüzüğü eklenmedi.',
      defaultEmoji: '💍',
      metaRows: (item) => [
        { label: 'Çift Bonusu', value: `+${item.bonusYuzdesi}% Ortak Kazanç`, tone: 'text-pink-400' },
      ],
    },
    investments: {
      modalType: 'investment',
      title: 'Pasif Gelir Yatırımları',
      desc: 'Üyelerin saatlik pasif gelir elde ettiği işletmeler (Kahve Otomatı, Daire, Otel vb.).',
      addLabel: 'Yeni Yatırım',
      emptyText: 'Henüz mağazaya yatırım ürünü eklenmedi.',
      defaultEmoji: '📈',
      metaRows: (item) => [
        {
          label: 'Saatlik Gelir',
          value: `+${item.saatlikGelir?.toLocaleString()} ${settings.currencyEmoji}/saat`,
          tone: 'text-emerald-400',
        },
        {
          label: 'Risk Oranı',
          value: `%${Math.round((item.riskOrani || 0) * 100)} Aksilik`,
          tone: 'text-rose-400',
        },
      ],
    },
    roles: {
      modalType: 'role',
      title: 'Sunucu Rol Marketi',
      desc: 'Sunucudaki Discord rollerini satışa sunun. Satın alındığında bot rolü otomatik verir.',
      addLabel: 'Rol Ekle',
      emptyText: 'Henüz markete bir Discord rolü eklenmedi.',
      defaultEmoji: '🎭',
      metaRows: (item) => {
        const targetRole = roles.find((r) => r.id === item.roleId);
        return [
          {
            label: 'Hedef Rol',
            value: targetRole ? `@${targetRole.name}` : item.roleId || 'Seçilmedi',
            tone: 'text-zinc-200 font-mono',
          },
        ];
      },
    },
    charms: {
      modalType: 'charm',
      title: 'Büyülü Tılsımlar & Eşyalar',
      desc: 'Şans artırıcı, gelir çoğaltıcı ve nazar koruyucu süreli tılsımlar.',
      addLabel: 'Yeni Tılsım',
      emptyText: 'Henüz mağazaya tılsım eklenmedi.',
      defaultEmoji: '🧿',
      metaRows: (item) => [
        { label: 'Geçerlilik Süresi', value: `${item.sureSaat} Saat`, tone: 'text-emerald-400' },
      ],
    },
  };

  const tabs = [
    { id: 'jobs', label: 'Meslekler', icon: Briefcase, count: settings.jobs?.length || 0 },
    { id: 'rings', label: 'Evlilik Yüzükleri', icon: Heart, count: settings.rings?.length || 0 },
    { id: 'investments', label: 'Yatırımlar', icon: TrendingUp, count: settings.investments?.length || 0 },
    { id: 'roles', label: 'Rol Marketi', icon: Award, count: settings.roles?.length || 0 },
    { id: 'charms', label: 'Büyülü Tılsımlar', icon: Sparkles, count: settings.charms?.length || 0 },
    { id: 'games', label: 'Bahis Oyunları', icon: Dices, count: settings.games?.length || 0 },
    { id: 'settings', label: 'Temel Ayarlar', icon: Sliders },
    { id: 'leaderboard', label: 'Zenginler Sıralaması', icon: Users, count: leaderboard.length },
  ];

  const activeCatalog = catalogConfigs[activeTab];
  const filteredLeaderboard = leaderboard.filter(
    (u) => !searchUser || u.userId.includes(searchUser)
  );

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* Top Compact Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-3">
            <span
              className={`w-2 h-2 rounded-full ${
                settings.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
            <span className="text-xs font-medium text-zinc-200">Ekonomi & Mağaza</span>
            <ToggleSwitch label="Ekonomi & Mağaza"
              enabled={settings.enabled}
              onClick={() => setSettings((prev) => ({ ...prev, enabled: !prev.enabled }))}
            />
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-zinc-400 flex items-center gap-1.5">
            <span>{settings.currencyEmoji || '🪙'}</span>
            <span className="font-mono text-zinc-200">{settings.currencyName || 'Coin'}</span>
          </div>
        </div>

      </div>

      <SaveBar
        dirty={form.dirty}
        saving={saving}
        onSave={handleSave}
        onReset={form.reset}
        status={saveStatus}
      />

      {/* Category Switcher */}
      <div className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl bg-[#111113] border border-white/[0.08] subtle-scroll">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-zinc-400" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="px-1.5 py-0.2 rounded-md bg-[#111113] border border-white/[0.06] text-[11px] font-mono text-zinc-400">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
          <div className="h-44 rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="h-44 rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="h-44 rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-4">
          {/* CATALOG TABS (jobs, rings, investments, roles, charms) */}
          {activeCatalog && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div>
                  <h2 className="text-xs font-semibold text-white">
                    {activeCatalog.title}{' '}
                    <span className="text-zinc-500 font-mono">
                      ({settings[activeTab]?.length || 0})
                    </span>
                  </h2>
                  <p className="text-[12px] text-zinc-500 mt-0.5">{activeCatalog.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() => openModal(activeCatalog.modalType)}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{activeCatalog.addLabel}</span>
                </button>
              </div>

              {!settings[activeTab] || settings[activeTab].length === 0 ? (
                <div className="py-10 rounded-xl border border-dashed border-white/[0.08] text-center space-y-3">
                  <p className="text-xs text-zinc-400">{activeCatalog.emptyText}</p>
                  <button
                    type="button"
                    onClick={() => openModal(activeCatalog.modalType)}
                    className="px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{activeCatalog.addLabel}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {settings[activeTab].map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-[#111113] border border-white/[0.08] flex items-center justify-center text-base shrink-0">
                              {item.emoji || activeCatalog.defaultEmoji}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-semibold text-xs text-white truncate">
                                {item.isim}
                              </h3>
                              <span className="text-[12px] font-mono text-zinc-300">
                                {item.fiyat?.toLocaleString()} {settings.currencyEmoji}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openModal(activeCatalog.modalType, item, idx)}
                              className="p-1.5 rounded-lg bg-[#111113] hover:bg-[#242429] border border-white/[0.06] text-zinc-400 hover:text-white transition-colors"
                              title="Düzenle"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(activeTab, idx)}
                              className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.06] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors"
                              title="Sil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-[12px] text-zinc-400 leading-relaxed line-clamp-2 min-h-[32px]">
                          {item.aciklama || 'Açıklama belirtilmedi.'}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-white/[0.06] space-y-1 text-[12px]">
                        {activeCatalog.metaRows(item).map((row) => (
                          <div key={row.label} className="flex items-center justify-between">
                            <span className="text-zinc-500">{row.label}:</span>
                            <span className={`font-medium ${row.tone}`}>{row.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* GAMES TAB */}
          {activeTab === 'games' &&
            (() => {
              const indexedGames = (settings.games || []).map((g, idx) => ({
                ...g,
                _idx: idx,
              }));
              const builtInGames = indexedGames.filter((g) => g.builtIn !== false);
              const customGames = indexedGames.filter((g) => g.builtIn === false);

              const formatMaxBet = (g) => {
                const maxVal =
                  Number(g.maxBet) > 0
                    ? Number(g.maxBet)
                    : Number(settings.maxGambleBet) || 100000;
                return `${(g.minBet || 10).toLocaleString()} - ${maxVal.toLocaleString()} ${settings.currencyEmoji}`;
              };

              return (
                <div className="space-y-6 animate-fadeIn">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                    <div>
                      <h2 className="text-xs font-semibold text-white">
                        Bahis &amp; Kumarhane Oyunları{' '}
                        <span className="text-zinc-500 font-mono">
                          ({indexedGames.length})
                        </span>
                      </h2>
                      <p className="text-[12px] text-zinc-500 mt-0.5">
                        Yerleşik oyunların oranlarını düzenleyin veya{' '}
                        <code className="text-zinc-300 font-mono">/bahis</code>{' '}
                        komutuyla oynanabilen özel bahis oyunları oluşturun.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openModal('game')}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Yeni Bahis Oyunu</span>
                    </button>
                  </div>

                  {/* Yerleşik Oyunlar */}
                  <div className="space-y-3">
                    <div className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                      Yerleşik Oyunlar
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {builtInGames.map((game) => (
                        <div
                          key={game.id || game._idx}
                          className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3 flex flex-col justify-between"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-lg bg-[#111113] border border-white/[0.08] flex items-center justify-center text-base shrink-0">
                                  {game.emoji || '🎲'}
                                </div>
                                <div className="min-w-0">
                                  <h3 className="font-semibold text-xs text-white truncate">
                                    {game.isim}
                                  </h3>
                                  <span className="text-[11px] font-mono text-zinc-400">
                                    {game.command || `/${game.id}`}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <ToggleSwitch label={game.isim}
                                  enabled={game.enabled !== false}
                                  onClick={() => handleToggleGame(game._idx)}
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModal('game', game, game._idx)
                                  }
                                  className="p-1.5 rounded-lg bg-[#111113] hover:bg-[#242429] border border-white/[0.06] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                                  title="Düzenle"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <p className="text-[12px] text-zinc-400 leading-relaxed line-clamp-2 min-h-[32px]">
                              {game.aciklama}
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-white/[0.06] space-y-1 text-[12px]">
                            <div className="flex items-center justify-between">
                              <span className="text-zinc-500">Bahis Limiti:</span>
                              <span className="font-mono text-zinc-200">
                                {formatMaxBet(game)}
                              </span>
                            </div>

                            {game.gameType === 'BUILTIN_COINFLIP' && (
                              <div className="flex items-center justify-between">
                                <span className="text-zinc-500">
                                  Şans / Çarpan:
                                </span>
                                <span className="font-mono text-emerald-400">
                                  %{game.winChance || 50} • ×
                                  {game.multiplier || 2}
                                </span>
                              </div>
                            )}

                            {game.gameType === 'BUILTIN_BLACKJACK' && (
                              <div className="flex items-center justify-between">
                                <span className="text-zinc-500">
                                  Galibiyet / BJ:
                                </span>
                                <span className="font-mono text-emerald-400">
                                  ×{game.multiplier || 2} • ×
                                  {game.blackjackMultiplier || 2.5}
                                </span>
                              </div>
                            )}

                            {game.gameType === 'BUILTIN_MINES' && (
                              <div className="flex items-center justify-between">
                                <span className="text-zinc-500">
                                  Kasa / Mayın:
                                </span>
                                <span className="font-mono text-emerald-400">
                                  {game.houseEdge || 0.95} • {game.minMines || 1}-
                                  {game.maxMines || 14}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Özel Bahis Oyunları */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                        Özel Bahis Oyunları (/bahis oyna)
                      </span>
                      <span className="text-[12px] font-mono text-zinc-500">
                        {customGames.length} Özel Oyun
                      </span>
                    </div>

                    {customGames.length === 0 ? (
                      <div className="py-10 rounded-xl border border-dashed border-white/[0.08] text-center space-y-2.5">
                        <Dices className="w-6 h-6 text-zinc-500 mx-auto" />
                        <p className="text-xs font-medium text-zinc-300">
                          Henüz özel bahis oyunu eklenmedi.
                        </p>
                        <p className="text-[12px] text-zinc-500 max-w-md mx-auto">
                          Şans Çarkı, Özel Slot veya Seçimli Tahmin motorlarını kullanarak sunucunuza özel oyunlar oluşturabilirsiniz.
                        </p>
                        <button
                          type="button"
                          onClick={() => openModal('game')}
                          className="px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>İlk Özel Oyunu Ekle</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {customGames.map((game) => (
                          <div
                            key={game.id || game._idx}
                            className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3 flex flex-col justify-between"
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-9 h-9 rounded-lg bg-[#111113] border border-white/[0.08] flex items-center justify-center text-base shrink-0">
                                    {game.emoji || '🎲'}
                                  </div>
                                  <div className="min-w-0">
                                    <h3 className="font-semibold text-xs text-white truncate">
                                      {game.isim}
                                    </h3>
                                    <span className="text-[11px] font-mono text-zinc-400">
                                      {GAME_TYPE_LABELS[game.gameType] ||
                                        'Özel Oyun'}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <ToggleSwitch label={game.isim}
                                    enabled={game.enabled !== false}
                                    onClick={() => handleToggleGame(game._idx)}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openModal('game', game, game._idx)
                                    }
                                    className="p-1.5 rounded-lg bg-[#111113] hover:bg-[#242429] border border-white/[0.06] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                                    title="Düzenle"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteItem('games', game._idx)
                                    }
                                    className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.06] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                                    title="Sil"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <p className="text-[12px] text-zinc-400 leading-relaxed line-clamp-2 min-h-[32px]">
                                {game.aciklama || 'Açıklama belirtilmedi.'}
                              </p>
                            </div>

                            <div className="pt-2.5 border-t border-white/[0.06] space-y-1 text-[12px]">
                              <div className="flex items-center justify-between">
                                <span className="text-zinc-500">
                                  Bahis Limiti:
                                </span>
                                <span className="font-mono text-zinc-200">
                                  {formatMaxBet(game)}
                                </span>
                              </div>

                              {game.gameType === 'CHANCE' && (
                                <div className="flex items-center justify-between">
                                  <span className="text-zinc-500">
                                    Şans / Çarpan:
                                  </span>
                                  <span className="font-mono text-emerald-400">
                                    %{game.winChance || 50} • ×
                                    {game.multiplier || 2}
                                  </span>
                                </div>
                              )}

                              {game.gameType === 'SLOT' && (
                                <div className="flex items-center justify-between">
                                  <span className="text-zinc-500">
                                    2&apos;li / Jackpot:
                                  </span>
                                  <span className="font-mono text-emerald-400">
                                    ×{game.multiplier || 1.5} • ×
                                    {game.jackpotMultiplier || 5}
                                  </span>
                                </div>
                              )}

                              {game.gameType === 'CHOICE' && (
                                <div className="flex items-center justify-between">
                                  <span className="text-zinc-500">
                                    Seçenek / Çarpan:
                                  </span>
                                  <span className="font-mono text-emerald-400">
                                    {Array.isArray(game.choices)
                                      ? game.choices.length
                                      : 3}{' '}
                                    Seçenek • ×{game.multiplier || 2}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fadeIn">
              <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3.5">
                <h3 className="text-xs font-semibold text-white pb-2.5 border-b border-white/[0.06]">
                  Para Birimi & Başlangıç Bakiyesi
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="economy-alan-1" className={LABEL_CLASS}>Para Birimi Adı</label>
                    <input id="economy-alan-1"
                      type="text"
                      value={settings.currencyName}
                      onChange={(e) => setSettings({ ...settings, currencyName: e.target.value })}
                      className={INPUT_CLASS}
                      placeholder="Örn: Midnight Coin"
                    />
                  </div>

                  <div>
                    <label htmlFor="economy-alan-2" className={LABEL_CLASS}>Para Emojisi</label>
                    <input id="economy-alan-2"
                      type="text"
                      value={settings.currencyEmoji}
                      onChange={(e) => setSettings({ ...settings, currencyEmoji: e.target.value })}
                      className={INPUT_CLASS}
                      placeholder="Örn: 🪙"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="economy-alan-3" className={LABEL_CLASS}>Yeni Üye Başlangıç Bakiyesi</label>
                  <input id="economy-alan-3"
                    type="number"
                    min="0"
                    value={settings.startBalance}
                    onChange={(e) =>
                      setSettings({ ...settings, startBalance: Number(e.target.value) })
                    }
                    className={`${INPUT_CLASS} font-mono`}
                  />
                  <p className="text-[12px] text-zinc-500 mt-1">
                    İlk kez ekonomi komutu kullanan üyeye otomatik tanımlanır.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3.5">
                <h3 className="text-xs font-semibold text-white pb-2.5 border-b border-white/[0.06]">
                  Günlük Maaş & Çalışma Parametreleri
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="economy-alan-4" className={LABEL_CLASS}>Günlük Ödül (/gunluk)</label>
                    <input id="economy-alan-4"
                      type="number"
                      min="100"
                      value={settings.dailyAmount}
                      onChange={(e) =>
                        setSettings({ ...settings, dailyAmount: Number(e.target.value) })
                      }
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>

                  <div>
                    <label htmlFor="economy-alan-5" className={LABEL_CLASS}>Günlük Bekleme (Saat)</label>
                    <input id="economy-alan-5"
                      type="number"
                      min="1"
                      max="48"
                      value={settings.dailyCooldownHours}
                      onChange={(e) =>
                        setSettings({ ...settings, dailyCooldownHours: Number(e.target.value) })
                      }
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="economy-alan-6" className={LABEL_CLASS}>Çalışma (Dk)</label>
                    <input id="economy-alan-6"
                      type="number"
                      min="1"
                      value={settings.workCooldownMinutes}
                      onChange={(e) =>
                        setSettings({ ...settings, workCooldownMinutes: Number(e.target.value) })
                      }
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>

                  <div>
                    <label htmlFor="economy-alan-7" className={LABEL_CLASS}>Min Maaş</label>
                    <input id="economy-alan-7"
                      type="number"
                      min="10"
                      value={settings.workMin}
                      onChange={(e) =>
                        setSettings({ ...settings, workMin: Number(e.target.value) })
                      }
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>

                  <div>
                    <label htmlFor="economy-alan-8" className={LABEL_CLASS}>Max Maaş</label>
                    <input id="economy-alan-8"
                      type="number"
                      min="50"
                      value={settings.workMax}
                      onChange={(e) =>
                        setSettings({ ...settings, workMax: Number(e.target.value) })
                      }
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="economy-alan-9" className={LABEL_CLASS}>Maksimum Kumar Bahis Limiti</label>
                  <input id="economy-alan-9"
                    type="number"
                    min="1000"
                    value={settings.maxGambleBet}
                    onChange={(e) =>
                      setSettings({ ...settings, maxGambleBet: Number(e.target.value) })
                    }
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* LEADERBOARD TAB */}
          {activeTab === 'leaderboard' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xs font-semibold text-white">
                    Sunucu Zenginler Sıralaması{' '}
                    <span className="text-zinc-500 font-mono">({leaderboard.length} Kayıt)</span>
                  </h2>
                  <p className="text-[12px] text-zinc-500 mt-0.5">
                    Cüzdan ve banka toplamına göre en yüksek bakiyeye sahip üyeler.
                  </p>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
                  <input aria-label="Kullanıcı ID Ara..."
                    type="text"
                    placeholder="Kullanıcı ID Ara..."
                    value={searchUser}
                    onChange={(e) => setSearchUser(e.target.value)}
                    className="pl-8 pr-3 py-1.5 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-200 outline-none font-mono"
                  />
                </div>
              </div>

              {filteredLeaderboard.length === 0 ? (
                <div className="py-10 rounded-xl border border-dashed border-white/[0.08] text-center space-y-1.5">
                  <Coins className="w-6 h-6 text-zinc-500 mx-auto" />
                  <p className="text-xs font-medium text-zinc-300">
                    Kayıtlı ekonomi verisi bulunamadı.
                  </p>
                  <p className="text-[12px] text-zinc-500">
                    Üyeler <code className="text-zinc-300 font-mono">/bakiye</code>,{' '}
                    <code className="text-zinc-300 font-mono">/çalış</code> veya{' '}
                    <code className="text-zinc-300 font-mono">/mağaza</code> kullandıkça burada listelenir.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-[#161618] border border-white/[0.06] overflow-x-auto subtle-scroll">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#111113] text-zinc-500 uppercase text-[11px] tracking-wider border-b border-white/[0.06]">
                      <tr>
                        <th className="px-4 py-3"># Sıra</th>
                        <th className="px-4 py-3">Kullanıcı ID</th>
                        <th className="px-4 py-3">Meslek</th>
                        <th className="px-4 py-3">Cüzdan</th>
                        <th className="px-4 py-3">Banka</th>
                        <th className="px-4 py-3">Toplam Varlık</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-zinc-200">
                      {filteredLeaderboard.map((u) => (
                        <tr key={u.userId} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-4 py-3 font-mono font-semibold text-zinc-300">
                            {u.rank}.
                          </td>
                          <td className="px-4 py-3 font-mono text-zinc-300">{u.userId}</td>
                          <td className="px-4 py-3 text-zinc-400">
                            {settings.jobs?.find((j) => j.id === u.jobId)?.isim || u.jobId || 'İşsiz'}
                          </td>
                          <td className="px-4 py-3 font-mono text-emerald-400">
                            {u.wallet?.toLocaleString()} {settings.currencyEmoji}
                          </td>
                          <td className="px-4 py-3 font-mono text-zinc-300">
                            {u.bank?.toLocaleString()} {settings.currencyEmoji}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-white">
                            {u.total?.toLocaleString()} {settings.currencyEmoji}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Portal Modal for Add / Edit Item */}
      {mounted &&
        modalOpen &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label={editingIndex !== null ? 'Öğeyi Düzenle' : 'Yeni Öğe Ekle'} className="fixed inset-0 z-[9999] overflow-y-auto bg-black/75 backdrop-blur-sm">
            <div className="min-h-full flex items-center justify-center p-4 text-left">
              <div className="w-full max-w-lg rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden animate-fadeIn">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06]">
                  <h3 className="font-semibold text-white text-sm">
                    {editingIndex !== null ? 'Öğeyi Düzenle' : 'Yeni Öğe Ekle'}:{' '}
                    <span className="text-zinc-400 font-normal">
                      {MODAL_TITLES[modalType] || modalType}
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="p-1.5 rounded-lg bg-[#161618] border border-white/[0.08] text-zinc-400 hover:text-white transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={saveModalForm} className="p-5 space-y-3.5">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-1">
                      <label htmlFor="economy-alan-10" className={LABEL_CLASS}>Emoji / Simge</label>
                      <input id="economy-alan-10"
                        type="text"
                        required={modalType === 'job' || modalType === 'ring' || modalType === 'charm'}
                        value={modalForm.emoji || ''}
                        onChange={(e) => setModalForm({ ...modalForm, emoji: e.target.value })}
                        className={INPUT_CLASS}
                        placeholder="💼"
                      />
                    </div>

                    <div className="col-span-2">
                      <label htmlFor="economy-alan-11" className={LABEL_CLASS}>İsim / Başlık</label>
                      <input id="economy-alan-11"
                        type="text"
                        required
                        value={modalForm.isim || ''}
                        onChange={(e) => setModalForm({ ...modalForm, isim: e.target.value })}
                        className={INPUT_CLASS}
                        placeholder="Örn: Yazılımcı"
                      />
                    </div>
                  </div>

                  {modalType !== 'game' && (
                    <div>
                      <label htmlFor="economy-alan-12" className={LABEL_CLASS}>
                        Satış Fiyatı ({settings.currencyEmoji})
                      </label>
                      <input id="economy-alan-12"
                        type="number"
                        required
                        min="0"
                        value={modalForm.fiyat ?? 0}
                        onChange={(e) => setModalForm({ ...modalForm, fiyat: Number(e.target.value) })}
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                  )}

                  {modalType === 'game' && (
                    <>
                      {modalForm.builtIn ? (
                        <div className="px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.06] flex items-center justify-between text-xs">
                          <span className="text-zinc-400">Yerleşik Komut</span>
                          <span className="font-mono font-semibold text-zinc-200">
                            {modalForm.command || `/${modalForm.id}`}
                          </span>
                        </div>
                      ) : (
                        <div>
                          <label htmlFor="economy-alan-13" className={LABEL_CLASS}>Oyun Motoru</label>
                          <select id="economy-alan-13"
                            value={modalForm.gameType || 'CHANCE'}
                            onChange={(e) =>
                              setModalForm({ ...modalForm, gameType: e.target.value })
                            }
                            className={INPUT_CLASS}
                          >
                            <option value="CHANCE">Şans Oyunu (Çark / Zar)</option>
                            <option value="SLOT">Özel Slot Makinesi</option>
                            <option value="CHOICE">Seçimli Tahmin (Butonlu)</option>
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label htmlFor="economy-alan-14" className={LABEL_CLASS}>Min Bahis</label>
                          <input id="economy-alan-14"
                            type="number"
                            min="1"
                            value={modalForm.minBet ?? 10}
                            onChange={(e) =>
                              setModalForm({ ...modalForm, minBet: Number(e.target.value) })
                            }
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>
                        <div>
                          <label htmlFor="economy-alan-15" className={LABEL_CLASS}>Max Bahis (0=Genel)</label>
                          <input id="economy-alan-15"
                            type="number"
                            min="0"
                            value={modalForm.maxBet ?? 0}
                            onChange={(e) =>
                              setModalForm({ ...modalForm, maxBet: Number(e.target.value) })
                            }
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>
                        <div>
                          <label htmlFor="economy-alan-16" className={LABEL_CLASS}>Cooldown (Sn)</label>
                          <input id="economy-alan-16"
                            type="number"
                            min="0"
                            max="3600"
                            value={modalForm.cooldownSeconds ?? 0}
                            onChange={(e) =>
                              setModalForm({
                                ...modalForm,
                                cooldownSeconds: Number(e.target.value),
                              })
                            }
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>
                      </div>

                      {modalForm.gameType === 'BUILTIN_COINFLIP' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="economy-alan-17" className={LABEL_CLASS}>Kazanma Şansı (%)</label>
                            <input id="economy-alan-17"
                              type="number"
                              min="1"
                              max="95"
                              value={modalForm.winChance ?? 50}
                              onChange={(e) =>
                                setModalForm({ ...modalForm, winChance: Number(e.target.value) })
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                          <div>
                            <label htmlFor="economy-alan-18" className={LABEL_CLASS}>Çarpan (Örn: 2 = 2x)</label>
                            <input id="economy-alan-18"
                              type="number"
                              step="0.1"
                              min="1.1"
                              max="50"
                              value={modalForm.multiplier ?? 2}
                              onChange={(e) =>
                                setModalForm({ ...modalForm, multiplier: Number(e.target.value) })
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                        </div>
                      )}

                      {modalForm.gameType === 'BUILTIN_BLACKJACK' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="economy-alan-19" className={LABEL_CLASS}>Normal Galibiyet Çarpanı</label>
                            <input id="economy-alan-19"
                              type="number"
                              step="0.1"
                              min="1.1"
                              max="20"
                              value={modalForm.multiplier ?? 2}
                              onChange={(e) =>
                                setModalForm({ ...modalForm, multiplier: Number(e.target.value) })
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                          <div>
                            <label htmlFor="economy-alan-20" className={LABEL_CLASS}>Doğal Blackjack Çarpanı</label>
                            <input id="economy-alan-20"
                              type="number"
                              step="0.1"
                              min="1.5"
                              max="50"
                              value={modalForm.blackjackMultiplier ?? 2.5}
                              onChange={(e) =>
                                setModalForm({
                                  ...modalForm,
                                  blackjackMultiplier: Number(e.target.value),
                                })
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                        </div>
                      )}

                      {modalForm.gameType === 'BUILTIN_MINES' && (
                        <div className="grid grid-cols-3 gap-2.5">
                          <div>
                            <label htmlFor="economy-alan-21" className={LABEL_CLASS}>Kasa Katsayısı</label>
                            <input id="economy-alan-21"
                              type="number"
                              step="0.01"
                              min="0.5"
                              max="1.0"
                              value={modalForm.houseEdge ?? 0.95}
                              onChange={(e) =>
                                setModalForm({ ...modalForm, houseEdge: Number(e.target.value) })
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                          <div>
                            <label htmlFor="economy-alan-22" className={LABEL_CLASS}>Min Mayın</label>
                            <input id="economy-alan-22"
                              type="number"
                              min="1"
                              max="14"
                              value={modalForm.minMines ?? 1}
                              onChange={(e) =>
                                setModalForm({ ...modalForm, minMines: Number(e.target.value) })
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                          <div>
                            <label htmlFor="economy-alan-23" className={LABEL_CLASS}>Max Mayın</label>
                            <input id="economy-alan-23"
                              type="number"
                              min="1"
                              max="15"
                              value={modalForm.maxMines ?? 14}
                              onChange={(e) =>
                                setModalForm({ ...modalForm, maxMines: Number(e.target.value) })
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                        </div>
                      )}

                      {modalForm.gameType === 'CHANCE' && (
                        <>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label htmlFor="economy-alan-24" className={LABEL_CLASS}>Kazanma Şansı (%)</label>
                              <input id="economy-alan-24"
                                type="number"
                                min="1"
                                max="95"
                                value={modalForm.winChance ?? 45}
                                onChange={(e) =>
                                  setModalForm({ ...modalForm, winChance: Number(e.target.value) })
                                }
                                className={`${INPUT_CLASS} font-mono`}
                              />
                            </div>
                            <div>
                              <label htmlFor="economy-alan-25" className={LABEL_CLASS}>Kazanç Çarpanı (x)</label>
                              <input id="economy-alan-25"
                                type="number"
                                step="0.1"
                                min="1.1"
                                max="100"
                                value={modalForm.multiplier ?? 2}
                                onChange={(e) =>
                                  setModalForm({
                                    ...modalForm,
                                    multiplier: Number(e.target.value),
                                  })
                                }
                                className={`${INPUT_CLASS} font-mono`}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label htmlFor="economy-alan-26" className={LABEL_CLASS}>Kazanma Mesajı (Opsiyonel)</label>
                              <input id="economy-alan-26"
                                type="text"
                                value={modalForm.winMessage || ''}
                                onChange={(e) =>
                                  setModalForm({ ...modalForm, winMessage: e.target.value })
                                }
                                className={INPUT_CLASS}
                                placeholder="<oyuncu> +<kazanc> kazandı!"
                              />
                            </div>
                            <div>
                              <label htmlFor="economy-alan-27" className={LABEL_CLASS}>Kaybetme Mesajı (Opsiyonel)</label>
                              <input id="economy-alan-27"
                                type="text"
                                value={modalForm.loseMessage || ''}
                                onChange={(e) =>
                                  setModalForm({ ...modalForm, loseMessage: e.target.value })
                                }
                                className={INPUT_CLASS}
                                placeholder="<oyuncu> şansını kaybetti..."
                              />
                            </div>
                          </div>
                          <p className="text-[11px] text-zinc-500 font-mono">
                            Değişkenler: &lt;oyuncu&gt;, &lt;kazanc&gt;, &lt;bahis&gt;, &lt;carpan&gt;, &lt;para&gt;
                          </p>
                        </>
                      )}

                      {modalForm.gameType === 'SLOT' && (
                        <>
                          <div>
                            <label htmlFor="economy-alan-28" className={LABEL_CLASS}>
                              Slot Sembolleri (Virgülle Ayırın • Min 3)
                            </label>
                            <input id="economy-alan-28"
                              type="text"
                              value={modalForm.symbolsText ?? ''}
                              onChange={(e) =>
                                setModalForm({ ...modalForm, symbolsText: e.target.value })
                              }
                              className={INPUT_CLASS}
                              placeholder="🍒, 🍋, 🍇, 💎, 7️⃣"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label htmlFor="economy-alan-29" className={LABEL_CLASS}>2&apos;li Eşleşme Çarpanı</label>
                              <input id="economy-alan-29"
                                type="number"
                                step="0.1"
                                min="1.0"
                                max="50"
                                value={modalForm.multiplier ?? 1.5}
                                onChange={(e) =>
                                  setModalForm({
                                    ...modalForm,
                                    multiplier: Number(e.target.value),
                                  })
                                }
                                className={`${INPUT_CLASS} font-mono`}
                              />
                            </div>
                            <div>
                              <label htmlFor="economy-alan-30" className={LABEL_CLASS}>3&apos;lü Jackpot Çarpanı</label>
                              <input id="economy-alan-30"
                                type="number"
                                step="0.5"
                                min="1.5"
                                max="500"
                                value={modalForm.jackpotMultiplier ?? 5}
                                onChange={(e) =>
                                  setModalForm({
                                    ...modalForm,
                                    jackpotMultiplier: Number(e.target.value),
                                  })
                                }
                                className={`${INPUT_CLASS} font-mono`}
                              />
                            </div>
                          </div>
                        </>
                      )}

                      {modalForm.gameType === 'CHOICE' && (
                        <div className="space-y-3">
                          <div>
                            <label htmlFor="economy-alan-31" className={LABEL_CLASS}>
                              Buton Seçenekleri (Virgülle Ayırın • 2-5 Adet)
                            </label>
                            <input id="economy-alan-31"
                              type="text"
                              value={modalForm.choicesText ?? ''}
                              onChange={(e) =>
                                setModalForm({ ...modalForm, choicesText: e.target.value })
                              }
                              className={INPUT_CLASS}
                              placeholder="🔴 Kırmızı, ⚫ Siyah, 🟢 Yeşil"
                            />
                          </div>
                          <div>
                            <label htmlFor="economy-alan-32" className={LABEL_CLASS}>Doğru Tahmin Çarpanı (x)</label>
                            <input id="economy-alan-32"
                              type="number"
                              step="0.1"
                              min="1.1"
                              max="100"
                              value={modalForm.multiplier ?? 2}
                              onChange={(e) =>
                                setModalForm({
                                  ...modalForm,
                                  multiplier: Number(e.target.value),
                                })
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {modalType === 'job' && (
                    <div>
                      <label htmlFor="economy-alan-33" className={LABEL_CLASS}>Maaş Bonus Yüzdesi (%)</label>
                      <input id="economy-alan-33"
                        type="number"
                        min="0"
                        max="500"
                        value={modalForm.bonusYuzdesi ?? 0}
                        onChange={(e) =>
                          setModalForm({ ...modalForm, bonusYuzdesi: Number(e.target.value) })
                        }
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                  )}

                  {modalType === 'ring' && (
                    <div>
                      <label htmlFor="economy-alan-34" className={LABEL_CLASS}>Evli Çift Ortak Bonusu (%)</label>
                      <input id="economy-alan-34"
                        type="number"
                        min="0"
                        max="200"
                        value={modalForm.bonusYuzdesi ?? 0}
                        onChange={(e) =>
                          setModalForm({ ...modalForm, bonusYuzdesi: Number(e.target.value) })
                        }
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                  )}

                  {modalType === 'investment' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="economy-alan-35" className={LABEL_CLASS}>Saatlik Pasif Gelir</label>
                        <input id="economy-alan-35"
                          type="number"
                          min="1"
                          value={modalForm.saatlikGelir ?? 0}
                          onChange={(e) =>
                            setModalForm({ ...modalForm, saatlikGelir: Number(e.target.value) })
                          }
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                      <div>
                        <label htmlFor="economy-alan-36" className={LABEL_CLASS}>Risk Oranı (0.05 = %5)</label>
                        <input id="economy-alan-36"
                          type="number"
                          step="0.01"
                          min="0"
                          max="1"
                          value={modalForm.riskOrani ?? 0.05}
                          onChange={(e) =>
                            setModalForm({ ...modalForm, riskOrani: Number(e.target.value) })
                          }
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                    </div>
                  )}

                  {modalType === 'role' && (
                    <div>
                      <label htmlFor="economy-alan-37" className={LABEL_CLASS}>Teslim Edilecek Discord Rolü</label>
                      <select id="economy-alan-37"
                        required
                        value={modalForm.roleId || ''}
                        onChange={(e) => setModalForm({ ...modalForm, roleId: e.target.value })}
                        className={INPUT_CLASS}
                      >
                        <option value="">Bir rol seçiniz...</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {modalType === 'charm' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="economy-alan-38" className={LABEL_CLASS}>Tılsım Türü</label>
                        <select id="economy-alan-38"
                          value={modalForm.tur || 'gelir'}
                          onChange={(e) => setModalForm({ ...modalForm, tur: e.target.value })}
                          className={INPUT_CLASS}
                        >
                          <option value="gelir">Gelir Bonusu (+%)</option>
                          <option value="sans">Kader Şans Artışı</option>
                          <option value="koruma">Nazar Koruması</option>
                          <option value="yansima">Büyü Yansıtma</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="economy-alan-39" className={LABEL_CLASS}>Süre (Saat)</label>
                        <input id="economy-alan-39"
                          type="number"
                          min="1"
                          value={modalForm.sureSaat ?? 2}
                          onChange={(e) =>
                            setModalForm({ ...modalForm, sureSaat: Number(e.target.value) })
                          }
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="economy-alan-40" className={LABEL_CLASS}>Açıklama (Mağazada Görünür)</label>
                    <textarea id="economy-alan-40"
                      rows={2}
                      value={modalForm.aciklama || ''}
                      onChange={(e) => setModalForm({ ...modalForm, aciklama: e.target.value })}
                      className={`${INPUT_CLASS} resize-none`}
                      placeholder={
                        modalType === 'game'
                          ? 'Oyunun nasıl oynandığını açıklayın...'
                          : 'Ürünün özelliklerini açıklayın...'
                      }
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs font-medium text-zinc-300 transition-colors"
                    >
                      İptal
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
                    >
                      Kaydet
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
