'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'next/navigation';
import {
  Gift,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Users,
  Trophy,
  Clock,
  RotateCcw,
  Flag,
  Trash2,
  X,
  Hash,
  Shield,
  Zap,
  Coins,
} from 'lucide-react';
import { usePanel } from '@/components/dashboard/PanelProvider';

const LABEL_CLASS =
  'block text-[12px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const DURATION_PRESETS = [
  { label: '15 Dk', value: '15m' },
  { label: '30 Dk', value: '30m' },
  { label: '2 Saat', value: '2h' },
  { label: '12 Saat', value: '12h' },
  { label: '1 Gün', value: '1d' },
  { label: '3 Gün', value: '3d' },
  { label: '7 Gün', value: '7d' },
];

export default function GiveawaysDashboardPage() {
  const { confirm, failLoad } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [giveaways, setGiveaways] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'ENDED'
  const [toast, setToast] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    prize: '',
    description: '',
    channelId: '',
    duration: '2h',
    winnerCount: 1,
    requiredRoleId: '',
    minLevel: 0,
    entryCost: 0,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const [detailsRes, gwRes] = await Promise.all([
        fetch(`/api/guilds/${guildId}/details`),
        fetch(`/api/guilds/${guildId}/giveaways`),
      ]);

      if (detailsRes.ok) {
        const d = await detailsRes.json();
        setGuildDetails(d);
        if (!form.channelId && d.textChannels?.length > 0) {
          setForm((prev) => ({ ...prev, channelId: d.textChannels[0].id }));
        }
      }

      if (gwRes.ok) {
        const g = await gwRes.json();
        setGiveaways(Array.isArray(g.giveaways) ? g.giveaways : []);
      } else {
        failLoad();
      }
    } catch (err) {
      console.error('Çekiliş verisi yüklenemedi:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [guildId]);

  const textChannels = guildDetails?.textChannels || [];
  const roles = (guildDetails?.roles || []).filter((r) => r.name !== '@everyone');

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.prize.trim() || !form.channelId) return;

    setCreating(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/giveaways`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          ...form,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setModalOpen(false);
        setForm((prev) => ({
          ...prev,
          prize: '',
          description: '',
          winnerCount: 1,
          requiredRoleId: '',
          minLevel: 0,
          entryCost: 0,
        }));
        showToast('success', 'Çekiliş başarıyla başlatıldı ve kanala gönderildi!');
        notifyModuleStatus('giveaways', true);
        await loadData();
      } else {
        showToast('error', data.error || 'Çekiliş başlatılamadı.');
      }
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleAction = async (id, action) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/guilds/${guildId}/giveaways`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(
          'success',
          action === 'end'
            ? 'Çekiliş sonuçlandırıldı!'
            : 'Yeni kazanan(lar) seçildi (Reroll)!'
        );
        await loadData();
      } else {
        showToast('error', data.error || 'İşlem başarısız.');
      }
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Çekiliş kaydı silinsin mi?', text: 'Bu işlem geri alınamaz.', confirmLabel: 'Çekilişi sil', danger: true }))) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/guilds/${guildId}/giveaways?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setGiveaways((prev) => prev.filter((g) => g.id !== id));
        showToast('success', 'Çekiliş kaydı silindi.');
      } else {
        showToast('error', 'Silme işlemi başarısız.');
      }
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = giveaways.filter((g) => g.status === 'ACTIVE').length;
  const endedCount = giveaways.filter((g) => g.status !== 'ACTIVE').length;
  const totalEntries = giveaways.reduce(
    (acc, g) => acc + (Array.isArray(g.entries) ? g.entries.length : 0),
    0
  );

  const filteredList = giveaways.filter((g) => {
    if (statusFilter === 'ACTIVE') return g.status === 'ACTIVE';
    if (statusFilter === 'ENDED') return g.status !== 'ACTIVE';
    return true;
  });

  const getChannelName = (chId) => {
    const found = textChannels.find((c) => c.id === chId);
    return found ? `#${found.name}` : chId;
  };

  const getRoleName = (roleId) => {
    const found = roles.find((r) => r.id === roleId);
    return found ? `@${found.name}` : roleId;
  };

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn text-zinc-100">
      {/* Üst Kontrol Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-2.5">
            <span
              className={`w-2 h-2 rounded-full ${
                activeCount > 0 ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
            <span className="text-xs font-medium text-zinc-200">
              Çekiliş Sistemi
            </span>
            <span className="text-zinc-600">•</span>
            <span className="text-xs font-mono text-zinc-400">
              {activeCount} aktif
            </span>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#111113] border border-white/[0.08]">
            {[
              { id: 'ALL', label: `Tümü (${giveaways.length})` },
              { id: 'ACTIVE', label: `Aktif (${activeCount})` },
              { id: 'ENDED', label: `Biten (${endedCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="p-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            title="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Çekiliş Başlat</span>
          </button>
        </div>
      </div>

      {/* Toast Bildirimi */}
      {toast && (
        <div
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium border animate-fadeIn ${
            toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* 3 Özet Kartı */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
              Aktif Çekilişler
            </div>
            <div className="text-2xl font-semibold font-mono text-white mt-1">
              {activeCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#161618] border border-white/[0.06] flex items-center justify-center">
            <Gift className="w-4 h-4 text-emerald-400" />
          </div>
        </div>

        <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
              Toplam Katılımcı
            </div>
            <div className="text-2xl font-semibold font-mono text-white mt-1">
              {totalEntries}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#161618] border border-white/[0.06] flex items-center justify-center">
            <Users className="w-4 h-4 text-zinc-400" />
          </div>
        </div>

        <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
              Sonuçlanan
            </div>
            <div className="text-2xl font-semibold font-mono text-white mt-1">
              {endedCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#161618] border border-white/[0.06] flex items-center justify-center">
            <Trophy className="w-4 h-4 text-zinc-400" />
          </div>
        </div>
      </div>

      {/* Çekiliş Listesi */}
      <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
          <div>
            <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
              <Gift className="w-3.5 h-3.5 text-zinc-400" />
              <span>Sunucu Çekilişleri</span>
            </h2>
            <p className="text-[12px] text-zinc-500 mt-0.5">
              Discord üzerinden <code className="font-mono text-zinc-300">/cekilis</code> komutuyla da yönetebilirsiniz.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 animate-pulse">
            <div className="h-44 rounded-xl bg-[#161618] border border-white/[0.06]" />
            <div className="h-44 rounded-xl bg-[#161618] border border-white/[0.06]" />
            <div className="h-44 rounded-xl bg-[#161618] border border-white/[0.06]" />
          </div>
        ) : filteredList.length === 0 ? (
          <div className="py-12 rounded-xl border border-dashed border-white/[0.08] bg-[#161618]/50 text-center space-y-2.5">
            <Gift className="w-6 h-6 text-zinc-500 mx-auto" />
            <p className="text-xs font-medium text-zinc-300">
              Henüz çekiliş kaydı bulunmuyor.
            </p>
            <p className="text-[12px] text-zinc-500 max-w-md mx-auto">
              Rol, minimum seviye veya ekonomi coin katılım şartlı çekilişler başlatabilirsiniz.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>İlk Çekilişi Başlat</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredList.map((gw) => {
              const isActive = gw.status === 'ACTIVE';
              const entryCount = Array.isArray(gw.entries) ? gw.entries.length : 0;
              const winners = Array.isArray(gw.winners) ? gw.winners : [];
              const endText = gw.endAt
                ? new Date(gw.endAt).toLocaleString('tr-TR', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '-';

              return (
                <div
                  key={gw.id}
                  className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                              isActive
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                                : 'bg-[#111113] text-zinc-400 border-white/[0.06]'
                            }`}
                          >
                            {isActive ? 'Aktif' : 'Sona Erdi'}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500 truncate">
                            {getChannelName(gw.channelId)}
                          </span>
                        </div>
                        <h3 className="font-semibold text-sm text-white truncate mt-1.5">
                          {gw.prize}
                        </h3>
                      </div>

                      <button
                        type="button"
                        disabled={busyId === gw.id}
                        onClick={() => handleDelete(gw.id)}
                        className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.06] hover:border-rose-500/30 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                        title="Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {gw.description && (
                      <p className="text-[12px] text-zinc-400 line-clamp-2">
                        {gw.description}
                      </p>
                    )}

                    {/* Şart Rozetleri */}
                    {(gw.requiredRoleId ||
                      Number(gw.minLevel) > 0 ||
                      Number(gw.entryCost) > 0) && (
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {gw.requiredRoleId && (
                          <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.06] text-zinc-300 flex items-center gap-1">
                            <Shield className="w-3 h-3 text-zinc-400" />
                            <span>{getRoleName(gw.requiredRoleId)}</span>
                          </span>
                        )}
                        {Number(gw.minLevel) > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.06] text-zinc-300 flex items-center gap-1">
                            <Zap className="w-3 h-3 text-zinc-400" />
                            <span>Min Lvl {gw.minLevel}</span>
                          </span>
                        )}
                        {Number(gw.entryCost) > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.06] text-zinc-300 flex items-center gap-1 font-mono">
                            <Coins className="w-3 h-3 text-zinc-400" />
                            <span>{Number(gw.entryCost).toLocaleString()}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-2.5 border-t border-white/[0.06] text-[12px]">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-1.5 rounded-lg bg-[#111113] border border-white/[0.06]">
                        <div className="text-[11px] text-zinc-500">Katılım</div>
                        <div className="font-mono font-semibold text-zinc-200">
                          {entryCount}
                        </div>
                      </div>
                      <div className="p-1.5 rounded-lg bg-[#111113] border border-white/[0.06]">
                        <div className="text-[11px] text-zinc-500">Kazanan</div>
                        <div className="font-mono font-semibold text-zinc-200">
                          {gw.winnerCount || 1}
                        </div>
                      </div>
                      <div className="p-1.5 rounded-lg bg-[#111113] border border-white/[0.06]">
                        <div className="text-[11px] text-zinc-500">Bitiş</div>
                        <div className="font-mono text-[11px] text-zinc-300 truncate">
                          {endText}
                        </div>
                      </div>
                    </div>

                    {!isActive && winners.length > 0 && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#111113] border border-white/[0.06] text-[12px] text-emerald-300 font-mono truncate">
                        Kazananlar: {winners.join(', ')}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {isActive ? (
                        <button
                          type="button"
                          disabled={busyId === gw.id}
                          onClick={() => handleAction(gw.id, 'end')}
                          className="flex-1 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Flag className="w-3 h-3" />
                          <span>Erken Bitir</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === gw.id || entryCount === 0}
                          onClick={() => handleAction(gw.id, 'reroll')}
                          className="flex-1 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reroll (Yeniden Çek)</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Yeni Çekiliş Modalı */}
      {mounted &&
        modalOpen &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label="Yeni Çekiliş Başlat" className="fixed inset-0 z-[9999] overflow-y-auto bg-black/75 backdrop-blur-sm">
            <div className="min-h-full flex items-center justify-center p-4 text-left">
              <div className="w-full max-w-lg rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden animate-fadeIn">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06]">
                  <h3 className="font-semibold text-white text-sm flex items-center gap-2">
                    <Gift className="w-4 h-4 text-zinc-400" />
                    <span>Yeni Çekiliş Başlat</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="p-1.5 rounded-lg bg-[#161618] border border-white/[0.08] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleCreate} className="p-5 space-y-3.5">
                  <div>
                    <label htmlFor="giveaways-alan-1" className={LABEL_CLASS}>Ödül Başlığı *</label>
                    <input id="giveaways-alan-1"
                      type="text"
                      required
                      value={form.prize}
                      onChange={(e) =>
                        setForm({ ...form, prize: e.target.value })
                      }
                      className={INPUT_CLASS}
                      placeholder="Örn: 1 Aylık Discord Nitro veya 50.000 Coin"
                    />
                  </div>

                  <div>
                    <label htmlFor="giveaways-alan-2" className={LABEL_CLASS}>
                      Açıklama (Opsiyonel)
                    </label>
                    <textarea id="giveaways-alan-2"
                      rows={2}
                      value={form.description}
                      onChange={(e) =>
                        setForm({ ...form, description: e.target.value })
                      }
                      className={`${INPUT_CLASS} resize-none`}
                      placeholder="Katılımcılara özel not..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="giveaways-alan-3" className={LABEL_CLASS}>Hedef Kanal *</label>
                      <select id="giveaways-alan-3"
                        required
                        value={form.channelId}
                        onChange={(e) =>
                          setForm({ ...form, channelId: e.target.value })
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="">Kanal seçin...</option>
                        {textChannels.map((c) => (
                          <option key={c.id} value={c.id}>
                            # {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="giveaways-alan-4" className={LABEL_CLASS}>Kazanan Sayısı</label>
                      <input id="giveaways-alan-4"
                        type="number"
                        min="1"
                        max="20"
                        value={form.winnerCount}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            winnerCount: Number(e.target.value),
                          })
                        }
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="giveaways-alan-5" className={LABEL_CLASS}>Çekiliş Süresi *</label>
                    <input id="giveaways-alan-5"
                      type="text"
                      required
                      value={form.duration}
                      onChange={(e) =>
                        setForm({ ...form, duration: e.target.value })
                      }
                      className={`${INPUT_CLASS} font-mono`}
                      placeholder="Örn: 30m, 2h, 3d"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {DURATION_PRESETS.map((p) => (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() => setForm({ ...form, duration: p.value })}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-mono border transition-colors cursor-pointer ${
                            form.duration === p.value
                              ? 'bg-white text-zinc-950 border-white font-semibold'
                              : 'bg-[#161618] text-zinc-400 border-white/[0.06] hover:text-zinc-200'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/[0.06] space-y-3">
                    <div className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                      Katılım Şartları (Opsiyonel)
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label htmlFor="giveaways-alan-6" className={LABEL_CLASS}>Gerekli Rol</label>
                        <select id="giveaways-alan-6"
                          value={form.requiredRoleId}
                          onChange={(e) =>
                            setForm({ ...form, requiredRoleId: e.target.value })
                          }
                          className={INPUT_CLASS}
                        >
                          <option value="">Şart Yok</option>
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              @{r.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="giveaways-alan-7" className={LABEL_CLASS}>Min Seviye</label>
                        <input id="giveaways-alan-7"
                          type="number"
                          min="0"
                          max="500"
                          value={form.minLevel}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              minLevel: Number(e.target.value),
                            })
                          }
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>

                      <div>
                        <label htmlFor="giveaways-alan-8" className={LABEL_CLASS}>Bilet Ücreti</label>
                        <input id="giveaways-alan-8"
                          type="number"
                          min="0"
                          value={form.entryCost}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              entryCost: Number(e.target.value),
                            })
                          }
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
                    >
                      İptal
                    </button>
                    <button
                      type="submit"
                      disabled={creating}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {creating ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Gift className="w-3.5 h-3.5" />
                      )}
                      <span>{creating ? 'Gönderiliyor...' : 'Çekilişi Başlat'}</span>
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
