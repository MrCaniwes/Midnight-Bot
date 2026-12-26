'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Trophy,
  Zap,
  Coins,
  MessageSquare,
  Volume2,
  RefreshCw,
  Search,
  Crown,
  User,
} from 'lucide-react';

export default function LeaderboardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    levelLeaderboard: [],
    economyLeaderboard: [],
    currencyEmoji: '🪙',
    currencyName: 'Midnight Coin',
  });

  // Active Category: 'level' | 'economy' | 'messages' | 'voice'
  const [activeCategory, setActiveCategory] = useState('level');
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
      if (detailsRes.ok) {
        const detailsData = await detailsRes.json();
        setGuildDetails(detailsData);
      }

      const res = await fetch(`/api/guilds/${guildId}/leaderboard`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error('Liderlik verisi yüklenirken hata:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [guildId]);

  const guild = guildDetails?.guild;

  const getSortedList = () => {
    if (activeCategory === 'economy') {
      return [...(data.economyLeaderboard || [])].sort(
        (a, b) => (b.total || 0) - (a.total || 0)
      );
    }
    if (activeCategory === 'messages') {
      return [...(data.levelLeaderboard || [])].sort(
        (a, b) => (b.totalMessages || 0) - (a.totalMessages || 0)
      );
    }
    if (activeCategory === 'voice') {
      return [...(data.levelLeaderboard || [])].sort(
        (a, b) => (b.voiceMinutes || 0) - (a.voiceMinutes || 0)
      );
    }
    return [...(data.levelLeaderboard || [])].sort(
      (a, b) =>
        (Number(b.level) || 0) - (Number(a.level) || 0) ||
        (Number(b.xp) || 0) - (Number(a.xp) || 0) ||
        (Number(b.totalMessages) || 0) - (Number(a.totalMessages) || 0) ||
        (Number(b.voiceMinutes) || 0) - (Number(a.voiceMinutes) || 0)
    );
  };

  const rawList = getSortedList();
  const filteredList = rawList.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const nameMatch = (item.displayName || '').toLowerCase().includes(q);
    const userMatch = (item.username || '').toLowerCase().includes(q);
    const idMatch = String(item.userId || '').includes(q);
    return nameMatch || userMatch || idMatch;
  });

  const top1 = filteredList[0];
  const top2 = filteredList[1];
  const top3 = filteredList[2];

  const categories = [
    { id: 'level', label: 'Seviye & XP', icon: Zap },
    { id: 'economy', label: 'Ekonomi', icon: Coins },
    { id: 'messages', label: 'Mesaj', icon: MessageSquare },
    { id: 'voice', label: 'Ses', icon: Volume2 },
  ];

  const formatMetric = (item) => {
    if (activeCategory === 'economy') {
      return `${(item.total || 0).toLocaleString()} ${data.currencyEmoji || '🪙'}`;
    }
    if (activeCategory === 'messages') {
      return `${(item.totalMessages || 0).toLocaleString()} Mesaj`;
    }
    if (activeCategory === 'voice') {
      return `${item.voiceMinutes || 0} Dakika`;
    }
    return `Seviye ${item.level || 0} • ${(item.xp || 0).toLocaleString()} XP`;
  };

  const categoryTitle =
    activeCategory === 'economy'
      ? 'Sunucu Zenginler Sıralaması'
      : activeCategory === 'messages'
      ? 'En Çok Sohbet Edenler'
      : activeCategory === 'voice'
      ? 'Ses Kanallarında En Aktif Üyeler'
      : 'Seviye ve XP Sıralaması';

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn text-zinc-100">
      {/* Üst Kontrol Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-2.5">
            <Trophy className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-xs font-medium text-zinc-200">
              Liderlik Tablosu
            </span>
            <span className="text-zinc-600">•</span>
            <span className="text-xs font-mono text-zinc-400">
              {filteredList.length} üye
            </span>
            {guild?.name && (
              <>
                <span className="hidden sm:inline text-zinc-600">•</span>
                <span className="hidden sm:inline text-[12px] text-zinc-500 truncate max-w-[160px]">
                  {guild.name}
                </span>
              </>
            )}
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111113] border border-white/[0.08]">
            {categories.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCategory(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          <span>Yenile</span>
        </button>
      </div>

      {/* Top 3 Kürsü (Podium) */}
      {!loading && filteredList.length >= 2 && !searchQuery && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {/* 2. Sıra */}
          {top2 && (
            <div className="order-2 md:order-1 bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col items-center justify-between text-center gap-3">
              <span className="px-2.5 py-0.5 rounded-md bg-[#161618] border border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                2. Sıra
              </span>

              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full overflow-hidden border border-white/[0.15] bg-[#161618] flex items-center justify-center mb-2.5">
                  {top2.avatar ? (
                    <img
                      src={top2.avatar}
                      alt={top2.username || 'Üye'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-6 h-6 text-zinc-500" />
                  )}
                </div>
                <div className="font-semibold text-zinc-100 text-sm truncate max-w-[210px]">
                  {top2.displayName || top2.username}
                  {top2.isBooster && (
                    <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#f47fff]/15 text-[#f47fff] border border-[#f47fff]/30">
                      Booster
                    </span>
                  )}
                </div>
                <div className="text-[12px] text-zinc-500 font-mono truncate max-w-[210px]">
                  @{top2.username || top2.userId}
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-lg bg-[#161618] border border-white/[0.06] text-xs font-mono text-zinc-200">
                {formatMetric(top2)}
              </div>
            </div>
          )}

          {/* 1. Sıra (Şampiyon) */}
          {top1 && (
            <div className="order-1 md:order-2 bg-[#111113] border border-amber-500/30 rounded-xl p-5 flex flex-col items-center justify-between text-center gap-3">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[11px] font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                <Crown className="w-3 h-3 text-amber-400" />
                <span>Şampiyon</span>
              </span>

              <div className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-amber-500/40 bg-[#161618] flex items-center justify-center mb-2.5">
                  {top1.avatar ? (
                    <img
                      src={top1.avatar}
                      alt={top1.username || 'Şampiyon'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-7 h-7 text-amber-400" />
                  )}
                </div>
                <div className="font-semibold text-white text-sm truncate max-w-[220px]">
                  {top1.displayName || top1.username}
                  {top1.isBooster && (
                    <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#f47fff]/15 text-[#f47fff] border border-[#f47fff]/30">
                      Booster
                    </span>
                  )}
                </div>
                <div className="text-[12px] text-amber-300/80 font-mono truncate max-w-[220px]">
                  @{top1.username || top1.userId}
                </div>
              </div>

              <div className="px-3.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs font-mono font-semibold text-amber-300">
                {formatMetric(top1)}
              </div>
            </div>
          )}

          {/* 3. Sıra */}
          {top3 && (
            <div className="order-3 bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col items-center justify-between text-center gap-3">
              <span className="px-2.5 py-0.5 rounded-md bg-[#161618] border border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-orange-300/90">
                3. Sıra
              </span>

              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full overflow-hidden border border-white/[0.15] bg-[#161618] flex items-center justify-center mb-2.5">
                  {top3.avatar ? (
                    <img
                      src={top3.avatar}
                      alt={top3.username || 'Üye'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-6 h-6 text-zinc-500" />
                  )}
                </div>
                <div className="font-semibold text-zinc-100 text-sm truncate max-w-[210px]">
                  {top3.displayName || top3.username}
                  {top3.isBooster && (
                    <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#f47fff]/15 text-[#f47fff] border border-[#f47fff]/30">
                      Booster
                    </span>
                  )}
                </div>
                <div className="text-[12px] text-zinc-500 font-mono truncate max-w-[210px]">
                  @{top3.username || top3.userId}
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-lg bg-[#161618] border border-white/[0.06] text-xs font-mono text-zinc-200">
                {formatMetric(top3)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sıralama Tablosu Kartı */}
      <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div>
            <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
              <Trophy className="w-3.5 h-3.5 text-zinc-400" />
              <span>{categoryTitle}</span>
            </h2>
            <p className="text-[12px] text-zinc-500 mt-0.5">
              Toplam {filteredList.length} üye listeleniyor
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
            <input aria-label="Üye adı veya ID ile ara..."
              type="text"
              placeholder="Üye adı veya ID ile ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-2 animate-pulse py-4">
            <div className="h-10 rounded-lg bg-[#161618] border border-white/[0.06]" />
            <div className="h-10 rounded-lg bg-[#161618] border border-white/[0.06]" />
            <div className="h-10 rounded-lg bg-[#161618] border border-white/[0.06]" />
            <div className="h-10 rounded-lg bg-[#161618] border border-white/[0.06]" />
          </div>
        ) : filteredList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#161618]/50 py-12 px-4 text-center space-y-1.5">
            <Trophy className="w-6 h-6 text-zinc-500 mx-auto" />
            <p className="text-xs font-medium text-zinc-300">
              Henüz sıralama verisi bulunmuyor.
            </p>
            <p className="text-[12px] text-zinc-500">
              Üyeler sohbet ettikçe veya ekonomi komutlarını kullandıkça burada listelenecektir.
            </p>
          </div>
        ) : (
          <div className="bg-[#161618] border border-white/[0.06] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-zinc-500 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Sıra</th>
                  <th className="py-3 px-4">Üye</th>
                  {activeCategory === 'economy' ? (
                    <>
                      <th className="py-3 px-4">Cüzdan</th>
                      <th className="py-3 px-4">Banka</th>
                      <th className="py-3 px-4">Toplam Varlık</th>
                    </>
                  ) : (
                    <>
                      <th className="py-3 px-4">Seviye</th>
                      <th className="py-3 px-4">Toplam XP</th>
                      <th className="py-3 px-4">Mesaj Sayısı</th>
                      <th className="py-3 px-4">Ses Süresi</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filteredList.map((item, index) => {
                  const rank = index + 1;
                  return (
                    <tr
                      key={item.userId || index}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-[12px] font-semibold border ${
                            rank === 1
                              ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                              : rank === 2
                              ? 'bg-zinc-400/10 text-zinc-200 border-zinc-400/20'
                              : rank === 3
                              ? 'bg-orange-500/10 text-orange-300 border-orange-500/20'
                              : 'bg-[#111113] border-white/[0.06] text-zinc-400'
                          }`}
                        >
                          #{rank}
                        </span>
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-[#111113] border border-white/[0.08] flex items-center justify-center shrink-0">
                            {item.avatar ? (
                              <img
                                src={item.avatar}
                                alt={item.username || 'Üye'}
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
                                <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#f47fff]/15 text-[#f47fff] border border-[#f47fff]/30">
                                  Booster
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-500 font-mono truncate">
                              @{item.username || item.userId}
                            </div>
                          </div>
                        </div>
                      </td>

                      {activeCategory === 'economy' ? (
                        <>
                          <td className="py-2.5 px-4 font-mono text-zinc-300">
                            {(item.wallet || 0).toLocaleString()}{' '}
                            {data.currencyEmoji}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-zinc-300">
                            {(item.bank || 0).toLocaleString()}{' '}
                            {data.currencyEmoji}
                          </td>
                          <td className="py-2.5 px-4 font-mono font-semibold text-zinc-100">
                            {(item.total || 0).toLocaleString()}{' '}
                            {data.currencyEmoji}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.06] text-zinc-200 font-mono text-[12px]">
                              Lvl {item.level || 0}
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
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
