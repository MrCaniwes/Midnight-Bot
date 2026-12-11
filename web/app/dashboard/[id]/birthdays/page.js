'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Cake,
  Save,
  Send,
  Plus,
  Trash2,
  Search,
  Calendar,
  Gift,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { notifyModuleStatus } from '@/lib/moduleStatus';

const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

export default function BirthdaysPage() {
  const params = useParams();
  const guildId = params?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const [settings, setSettings] = useState({
    enabled: false,
    channelId: '',
    roleId: '',
    announceHour: 9,
    rewardCoins: 500,
    embedColor: '#EC4899',
    messageTemplate: '🎂 Mutlu yıllar {user}! Bugün senin günün, iyi ki aramızdasın! 🎉',
    mentionEveryone: false,
  });

  const [entries, setEntries] = useState([]);
  const [textChannels, setTextChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [manualUser, setManualUser] = useState({
    userId: '',
    day: '15',
    month: '6',
    year: '',
  });
  const [addingUser, setAddingUser] = useState(false);

  const fetchData = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/birthdays`);
      if (res.ok) {
        const data = await res.json();
        if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
        if (Array.isArray(data.entries)) setEntries(data.entries);
        if (Array.isArray(data.textChannels)) setTextChannels(data.textChannels);
        if (Array.isArray(data.roles)) setRoles(data.roles);
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Doğum günü verileri yüklenemedi.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [guildId]);

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/birthdays`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save-settings', settings }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (data.settings) setSettings(data.settings);
        notifyModuleStatus('birthdays', Boolean(settings.enabled));
        setStatusMsg({ type: 'success', text: 'Doğum günü ayarları kaydedildi.' });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Ayarlar kaydedilemedi.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Sunucu bağlantı hatası.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/birthdays`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          channelId: settings.channelId,
          settings,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setStatusMsg({
          type: 'success',
          text: `Önizleme kutlama mesajı #${data.channelName || 'kanal'} kanalına gönderildi.`,
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Test mesajı gönderilemedi.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Test isteği başarısız.' });
    } finally {
      setTesting(false);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!manualUser.userId.trim()) return;
    setAddingUser(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/birthdays`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set-user',
          userId: manualUser.userId.trim(),
          day: Number(manualUser.day),
          month: Number(manualUser.month),
          year: manualUser.year ? Number(manualUser.year) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setManualUser({ userId: '', day: '15', month: '6', year: '' });
        await fetchData();
        setStatusMsg({ type: 'success', text: 'Üye doğum günü takvime eklendi.' });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Üye eklenemedi.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Üye eklenirken hata oluştu.' });
    } finally {
      setAddingUser(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    try {
      const res = await fetch(
        `/api/guilds/${guildId}/birthdays?userId=${encodeURIComponent(userId)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setEntries((prev) => prev.filter((e) => e.userId !== userId));
      }
    } catch {}
  };

  const filteredEntries = entries.filter((e) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(e.userId).includes(q) ||
      String(e.username || '').toLowerCase().includes(q)
    );
  });

  const previewText = String(settings.messageTemplate || '')
    .replace(/\{user\}|<kullanıcıetiket>/gi, '@Ahmet')
    .replace(/\{server\}|<sunucuadı>/gi, 'Sunucumuz')
    .replace(/\{age\}|\{yas\}/gi, '21')
    .replace(/\{coins\}|\{odul\}/gi, String(settings.rewardCoins || 0));

  if (loading) {
    return (
      <div className="p-6 max-w-[1400px] mx-auto w-full flex items-center justify-center min-h-[360px]">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn">
      {/* Üst Çubuk */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111113] border border-white/[0.08] rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-pink-400">
            <Cake className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-white">Doğum Günü & Özel Gün Takvimi</h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  settings.enabled
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-zinc-800/60 text-zinc-400 border-white/[0.08]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${settings.enabled ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
                {settings.enabled ? 'Aktif' : 'Pasif'}
              </span>
            </div>
            <p className="text-xs text-zinc-500">
              Üyelerin doğum günlerini otomatik kutlayın, 24 saatlik rol ve hediye coin tanımlayın.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSettings((s) => ({ ...s, enabled: !s.enabled }))}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              settings.enabled ? 'bg-emerald-500' : 'bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={handleTest}
            disabled={testing || !settings.channelId}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#161618] hover:bg-[#1c1c20] text-zinc-200 border border-white/[0.08] text-xs font-medium disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {testing ? 'Gönderiliyor...' : 'Test Gönder'}
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-semibold disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* 2 Sütunlu Ana Düzen */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sol: Kutlama Yapılandırması */}
        <div className="lg:col-span-6 bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Kutlama & Ödül Yapılandırması
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Kutlama Kanalı</label>
              <select
                value={settings.channelId || ''}
                onChange={(e) => setSettings((s) => ({ ...s, channelId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Kanal Seçin...</option>
                {textChannels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">24 Saatlik Doğum Günü Rolü</label>
              <select
                value={settings.roleId || ''}
                onChange={(e) => setSettings((s) => ({ ...s, roleId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Rol Verme</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    @{r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1.5">
                <Clock className="w-3.5 h-3.5" /> Kutlama Saati (TR)
              </label>
              <select
                value={settings.announceHour ?? 9}
                onChange={(e) => setSettings((s) => ({ ...s, announceHour: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1.5">
                <Gift className="w-3.5 h-3.5" /> Hediye Coin Miktarı
              </label>
              <input
                type="number"
                min={0}
                value={settings.rewardCoins ?? 0}
                onChange={(e) => setSettings((s) => ({ ...s, rewardCoins: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Embed Rengi</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.embedColor || '#EC4899'}
                  onChange={(e) => setSettings((s) => ({ ...s, embedColor: e.target.value }))}
                  className="w-9 h-9 rounded-lg bg-transparent border border-white/[0.08] cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.embedColor || '#EC4899'}
                  onChange={(e) => setSettings((s) => ({ ...s, embedColor: e.target.value }))}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 font-mono"
                />
              </div>
            </div>

            <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] cursor-pointer mt-4 sm:mt-5">
              <span className="text-xs text-zinc-300">@everyone Etiketi At</span>
              <input
                type="checkbox"
                checked={Boolean(settings.mentionEveryone)}
                onChange={(e) => setSettings((s) => ({ ...s, mentionEveryone: e.target.checked }))}
                className="rounded border-zinc-600"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Kutlama Mesaj Şablonu</label>
            <textarea
              rows={3}
              value={settings.messageTemplate || ''}
              onChange={(e) => setSettings((s) => ({ ...s, messageTemplate: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none resize-none"
            />
            <p className="text-[11px] text-zinc-500 mt-1">
              Değişkenler: <code className="text-zinc-300">{'{user}'}</code>,{' '}
              <code className="text-zinc-300">{'{server}'}</code>,{' '}
              <code className="text-zinc-300">{'{age}'}</code>,{' '}
              <code className="text-zinc-300">{'{coins}'}</code>
            </p>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-[11px] text-zinc-400">
            Üyeler Discord üzerinden <code className="text-zinc-200">/dogumgunu ayarla</code>,{' '}
            <code className="text-zinc-200">/dogumgunu yaklasan</code> ve{' '}
            <code className="text-zinc-200">/dogumgunu sil</code> komutlarını kullanabilir.
          </div>
        </div>

        {/* Sağ: Canlı Önizleme + Takvim Listesi */}
        <div className="lg:col-span-6 space-y-5">
          {/* Canlı Önizleme */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Canlı Kutlama Önizlemesi
            </h2>
            <div
              className="rounded-xl bg-[#161618] border border-white/[0.08] p-4 border-l-4"
              style={{ borderLeftColor: settings.embedColor || '#EC4899' }}
            >
              <div className="text-xs font-bold text-white mb-1">🎂 Mutlu Yıllar!</div>
              <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">{previewText}</p>
              <div className="flex flex-wrap gap-4 mt-3 pt-2.5 border-t border-white/[0.06] text-[11px]">
                <div>
                  <span className="text-zinc-500 block">🎈 Yeni Yaş</span>
                  <span className="text-zinc-200 font-semibold">21</span>
                </div>
                {Number(settings.rewardCoins) > 0 && (
                  <div>
                    <span className="text-zinc-500 block">🎁 Hediye</span>
                    <span className="text-emerald-400 font-semibold">
                      +{Number(settings.rewardCoins).toLocaleString('tr-TR')} Coin
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Takvim & Kayıtlı Üyeler */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Kayıtlı Doğum Günleri ({entries.length})
              </h2>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Üye veya ID ara..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 w-44 focus:outline-none"
                />
              </div>
            </div>

            {/* Panelden Manuel Ekleme */}
            <form onSubmit={handleAddUser} className="grid grid-cols-12 gap-2">
              <input
                type="text"
                placeholder="Discord Kullanıcı ID"
                value={manualUser.userId}
                onChange={(e) => setManualUser((u) => ({ ...u, userId: e.target.value }))}
                className="col-span-5 px-2.5 py-1.5 rounded-lg bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
              <input
                type="number"
                min={1}
                max={31}
                placeholder="Gün"
                value={manualUser.day}
                onChange={(e) => setManualUser((u) => ({ ...u, day: e.target.value }))}
                className="col-span-2 px-2 py-1.5 rounded-lg bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
              <select
                value={manualUser.month}
                onChange={(e) => setManualUser((u) => ({ ...u, month: e.target.value }))}
                className="col-span-3 px-2 py-1.5 rounded-lg bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={addingUser || !manualUser.userId.trim()}
                className="col-span-2 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white text-black hover:bg-zinc-200 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" /> Ekle
              </button>
            </form>

            {/* Liste */}
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {filteredEntries.length === 0 ? (
                <div className="text-center py-6 text-xs text-zinc-500">
                  Henüz kayıtlı doğum günü yok.
                </div>
              ) : (
                filteredEntries.map((item) => (
                  <div
                    key={item.id || item.userId}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.06]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-200 truncate">
                        {item.username ? `@${item.username}` : item.userId}
                      </div>
                      <div className="text-[11px] text-zinc-500 font-mono">{item.userId}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="px-2 py-0.5 rounded-md bg-pink-500/10 text-pink-300 border border-pink-500/20 text-[11px] font-medium">
                        {item.day} {MONTHS[(item.month || 1) - 1]}
                        {item.year ? ` ${item.year}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(item.userId)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
