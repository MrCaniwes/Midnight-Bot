'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'next/navigation';
import {
  Radio,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  Send,
  X,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import { usePanel } from '@/components/dashboard/PanelProvider';

const LABEL_CLASS =
  'block text-[12px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const PLATFORM_META = {
  KICK: {
    label: 'Kick',
    badgeClass: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
    placeholder: 'Örn: elraenn',
  },
  TWITCH: {
    label: 'Twitch',
    badgeClass: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
    placeholder: 'Örn: wtcn',
  },
  YOUTUBE: {
    label: 'YouTube',
    badgeClass: 'bg-rose-500/10 text-rose-300 border-rose-500/20',
    placeholder: 'Örn: @BarisOzcan veya UC... kanal ID',
  },
  TIKTOK: {
    label: 'TikTok',
    badgeClass: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20',
    placeholder: 'Örn: @kullaniciadi',
  },
};

export default function StreamsDashboardPage() {
  const { confirm, failLoad } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [toast, setToast] = useState(null);
  const [testingId, setTestingId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    id: '',
    platform: 'KICK',
    username: '',
    displayName: '',
    channelId: '',
    mentionRoleId: '',
    customMessage:
      '🔴 **{yayinci}** şu an **{platform}** üzerinde yayında! Kaçırma!',
    enabled: true,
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
      const [detailsRes, streamRes] = await Promise.all([
        fetch(`/api/guilds/${guildId}/details`),
        fetch(`/api/guilds/${guildId}/streams`),
      ]);

      if (detailsRes.ok) {
        const d = await detailsRes.json();
        setGuildDetails(d);
      }

      if (streamRes.ok) {
        const s = await streamRes.json();
        setItems(Array.isArray(s.items) ? s.items : []);
      } else {
        failLoad();
      }
    } catch (err) {
      console.error('Yayın bildirim verisi yüklenemedi:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [guildId]);

  const textChannels = guildDetails?.textChannels || [];
  const roles = (guildDetails?.roles || []).filter((r) => r.name !== '@everyone');

  const openModal = (item = null) => {
    if (item) {
      setForm({
        id: item.id,
        platform: item.platform || 'KICK',
        username: item.username || '',
        displayName: item.displayName || '',
        channelId: item.channelId || textChannels[0]?.id || '',
        mentionRoleId: item.mentionRoleId || '',
        customMessage:
          item.customMessage ||
          '🔴 **{yayinci}** şu an **{platform}** üzerinde yayında! Kaçırma!',
        enabled: item.enabled !== false,
      });
    } else {
      setForm({
        id: '',
        platform: 'KICK',
        username: '',
        displayName: '',
        channelId: textChannels[0]?.id || '',
        mentionRoleId: '',
        customMessage:
          '🔴 **{yayinci}** şu an **{platform}** üzerinde yayında! Kaçırma!',
        enabled: true,
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.username.trim() || !form.channelId) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/streams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: form }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setModalOpen(false);
        showToast(data.warning ? 'error' : 'success', data.warning || 'Yayın bildirimi kaydedildi.');
        notifyModuleStatus('streams', true);
        await loadData();
      } else {
        showToast('error', data.error || 'Kaydetme başarısız oldu.');
      }
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (item) => {
    const nextItem = { ...item, enabled: item.enabled === false };
    setItems((prev) => prev.map((x) => (x.id === item.id ? nextItem : x)));
    try {
      const res = await fetch(`/api/guilds/${guildId}/streams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: nextItem }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setItems((prev) => prev.map((x) => (x.id === item.id ? item : x)));
      showToast('error', 'Durum değiştirilemedi.');
    }
  };

  const handleTest = async (item) => {
    setTestingId(item.id);
    try {
      const res = await fetch(`/api/guilds/${guildId}/streams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test', item }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(
          'success',
          `${item.displayName || item.username} için test bildirimi kanala gönderildi!`
        );
      } else {
        showToast('error', data.error || 'Test bildirimi gönderilemedi.');
      }
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Yayın takibi silinsin mi?', text: 'Bu işlem geri alınamaz.', confirmLabel: 'Takibi sil', danger: true }))) return;
    try {
      const res = await fetch(`/api/guilds/${guildId}/streams?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setItems((prev) => prev.filter((x) => x.id !== id));
        showToast('success', 'Yayın takibi kaldırıldı.');
      } else {
        showToast('error', 'Silme işlemi başarısız.');
      }
    } catch (err) {
      showToast('error', 'Bağlantı hatası: ' + err.message);
    }
  };

  const enabledCount = items.filter((x) => x.enabled !== false).length;
  const filteredItems = items.filter(
    (x) => platformFilter === 'ALL' || x.platform === platformFilter
  );

  const getChannelName = (chId) => {
    const found = textChannels.find((c) => c.id === chId);
    return found ? `#${found.name}` : chId;
  };

  const getMentionLabel = (roleId) => {
    if (!roleId) return 'Etiket Yok';
    if (roleId === 'everyone') return '@everyone';
    if (roleId === 'here') return '@here';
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
                enabledCount > 0 ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
            <span className="text-xs font-medium text-zinc-200">
              Canlı Yayın Bildirimi
            </span>
            <span className="text-zinc-600">•</span>
            <span className="text-xs font-mono text-zinc-400">
              {enabledCount} aktif takip
            </span>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111113] border border-white/[0.08]">
            {[
              { id: 'ALL', label: `Tümü (${items.length})` },
              { id: 'KICK', label: 'Kick' },
              { id: 'TWITCH', label: 'Twitch' },
              { id: 'YOUTUBE', label: 'YouTube' },
              { id: 'TIKTOK', label: 'TikTok' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPlatformFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  platformFilter === tab.id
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
            onClick={() => openModal()}
            className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Takip Ekle</span>
          </button>
        </div>
      </div>

      {/* Toast */}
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

      {/* Takip Listesi */}
      <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
          <div>
            <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-zinc-400" />
              <span>Takip Edilen Yayıncılar &amp; Kanallar</span>
            </h2>
            <p className="text-[12px] text-zinc-500 mt-0.5">
              Bot her 2 dakikada bir Kick, Twitch, YouTube ve TikTok kanallarını otomatik kontrol eder.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 animate-pulse">
            <div className="h-44 rounded-xl bg-[#161618] border border-white/[0.06]" />
            <div className="h-44 rounded-xl bg-[#161618] border border-white/[0.06]" />
            <div className="h-44 rounded-xl bg-[#161618] border border-white/[0.06]" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-12 rounded-xl border border-dashed border-white/[0.08] bg-[#161618]/50 text-center space-y-2.5">
            <Radio className="w-6 h-6 text-zinc-500 mx-auto" />
            <p className="text-xs font-medium text-zinc-300">
              Henüz eklenmiş bir yayıncı veya kanal takibi yok.
            </p>
            <p className="text-[12px] text-zinc-500 max-w-md mx-auto">
              Kick, Twitch, TikTok yayınlarını veya yeni yüklenen YouTube videolarını seçili Discord kanalınıza anında bildirebilirsiniz.
            </p>
            <button
              type="button"
              onClick={() => openModal()}
              className="px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>İlk Takibi Ekle</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredItems.map((item) => {
              const meta =
                PLATFORM_META[item.platform] || PLATFORM_META.KICK;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          {item.platform !== 'YOUTUBE' && item.isLive && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                              CANLI
                            </span>
                          )}
                        </div>
                        <h3 className="font-semibold text-sm text-white truncate mt-1.5">
                          {item.displayName || item.username}
                        </h3>
                        <div className="text-[12px] font-mono text-zinc-500 truncate">
                          {item.username}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <ToggleSwitch label={meta.label}
                          enabled={item.enabled !== false}
                          onClick={() => handleToggleEnabled(item)}
                        />
                        <button
                          type="button"
                          onClick={() => openModal(item)}
                          className="p-1.5 rounded-lg bg-[#111113] hover:bg-[#242429] border border-white/[0.06] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                          title="Düzenle"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.06] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-[12px] text-zinc-400 line-clamp-2 bg-[#111113] border border-white/[0.06] rounded-lg px-2.5 py-2">
                      {item.customMessage}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2.5 border-t border-white/[0.06] text-[12px]">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">Bildirim Kanalı:</span>
                      <span className="font-mono text-zinc-200">
                        {getChannelName(item.channelId)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">Etiket:</span>
                      <span className="font-mono text-zinc-300">
                        {getMentionLabel(item.mentionRoleId)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={testingId === item.id}
                      onClick={() => handleTest(item)}
                      className="w-full py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {testingId === item.id ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      <span>Test Bildirimi Gönder</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Takip Ekleme / Düzenleme Modalı */}
      {mounted &&
        modalOpen &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label={form.id ? 'Yayın Takibini Düzenle' : 'Yeni Yayın Takibi Ekle'} className="fixed inset-0 z-[9999] overflow-y-auto bg-black/75 backdrop-blur-sm">
            <div className="min-h-full flex items-center justify-center p-4 text-left">
              <div className="w-full max-w-lg rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden animate-fadeIn">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06]">
                  <h3 className="font-semibold text-white text-sm flex items-center gap-2">
                    <Radio className="w-4 h-4 text-zinc-400" />
                    <span>
                      {form.id ? 'Yayın Takibini Düzenle' : 'Yeni Yayın Takibi Ekle'}
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="p-1.5 rounded-lg bg-[#161618] border border-white/[0.08] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSave} className="p-5 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="streams-alan-1" className={LABEL_CLASS}>Platform *</label>
                      <select id="streams-alan-1"
                        value={form.platform}
                        onChange={(e) =>
                          setForm({ ...form, platform: e.target.value })
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="KICK">Kick (Canlı Yayın)</option>
                        <option value="TWITCH">Twitch (Canlı Yayın)</option>
                        <option value="YOUTUBE">YouTube (Yeni Video)</option>
                        <option value="TIKTOK">TikTok (Canlı Yayın)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="streams-alan-2" className={LABEL_CLASS}>
                        Kullanıcı Adı / Kanal *
                      </label>
                      <input id="streams-alan-2"
                        type="text"
                        required
                        value={form.username}
                        onChange={(e) =>
                          setForm({ ...form, username: e.target.value })
                        }
                        className={INPUT_CLASS}
                        placeholder={
                          PLATFORM_META[form.platform]?.placeholder || ''
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="streams-alan-3" className={LABEL_CLASS}>
                      Görünen İsim (Opsiyonel)
                    </label>
                    <input id="streams-alan-3"
                      type="text"
                      value={form.displayName}
                      onChange={(e) =>
                        setForm({ ...form, displayName: e.target.value })
                      }
                      className={INPUT_CLASS}
                      placeholder="Boş bırakılırsa kanal adı kullanılır"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="streams-alan-4" className={LABEL_CLASS}>Bildirim Kanalı *</label>
                      <select id="streams-alan-4"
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
                      <label htmlFor="streams-alan-5" className={LABEL_CLASS}>Etiketlenecek Rol</label>
                      <select id="streams-alan-5"
                        value={form.mentionRoleId}
                        onChange={(e) =>
                          setForm({ ...form, mentionRoleId: e.target.value })
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="">Etiket Yok</option>
                        <option value="everyone">@everyone</option>
                        <option value="here">@here</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="streams-alan-6" className={LABEL_CLASS}>Özel Bildirim Mesajı</label>
                    <textarea id="streams-alan-6"
                      rows={3}
                      value={form.customMessage}
                      onChange={(e) =>
                        setForm({ ...form, customMessage: e.target.value })
                      }
                      className={`${INPUT_CLASS} resize-none`}
                    />
                    <p className="text-[11px] text-zinc-500 font-mono mt-1">
                      Değişkenler: {'{yayinci}'}, {'{platform}'}, {'{baslik}'},{' '}
                      {'{link}'}
                    </p>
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
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {saving && (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>{saving ? 'Kaydediliyor...' : 'Kaydet'}</span>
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
