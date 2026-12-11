'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  Save,
  Plus,
  Trash2,
  Search,
  ShieldAlert,
  UserX,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { notifyModuleStatus } from '@/lib/moduleStatus';

const ACTION_OPTIONS = [
  { value: 'TIMEOUT', label: 'Zaman Aşımı (Timeout)' },
  { value: 'JAIL', label: 'Jail Rolü Ver' },
  { value: 'KICK', label: 'Sunucudan At (Kick)' },
  { value: 'BAN', label: 'Kalıcı Yasakla (Ban)' },
];

export default function WarningsPage() {
  const params = useParams();
  const guildId = params?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const [settings, setSettings] = useState({
    enabled: true,
    logChannelId: '',
    jailRoleId: '',
    dmNotify: true,
    rules: [
      { threshold: 3, action: 'TIMEOUT', durationMinutes: 60 },
      { threshold: 5, action: 'JAIL', durationMinutes: 0 },
    ],
  });

  const [warnings, setWarnings] = useState([]);
  const [textChannels, setTextChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [quickWarn, setQuickWarn] = useState({ userId: '', reason: '' });
  const [submittingWarn, setSubmittingWarn] = useState(false);

  const fetchData = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/warnings`);
      if (res.ok) {
        const data = await res.json();
        if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
        if (Array.isArray(data.warnings)) setWarnings(data.warnings);
        if (Array.isArray(data.textChannels)) setTextChannels(data.textChannels);
        if (Array.isArray(data.roles)) setRoles(data.roles);
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Uyarı ve sicil verileri yüklenemedi.' });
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
      const res = await fetch(`/api/guilds/${guildId}/warnings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save-settings', settings }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (data.settings) setSettings(data.settings);
        notifyModuleStatus('warnings', Boolean(settings.enabled));
        setStatusMsg({ type: 'success', text: 'Uyarı ve otomatik yaptırım ayarları kaydedildi.' });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Ayarlar kaydedilemedi.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Sunucu bağlantı hatası.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddRule = () => {
    const nextThreshold =
      settings.rules.length > 0
        ? Math.max(...settings.rules.map((r) => Number(r.threshold) || 0)) + 1
        : 3;
    setSettings((s) => ({
      ...s,
      rules: [...(s.rules || []), { threshold: nextThreshold, action: 'TIMEOUT', durationMinutes: 60 }],
    }));
  };

  const handleUpdateRule = (idx, field, value) => {
    setSettings((s) => ({
      ...s,
      rules: (s.rules || []).map((r, i) => (i === idx ? { ...r, [field]: value } : r)),
    }));
  };

  const handleRemoveRule = (idx) => {
    setSettings((s) => ({
      ...s,
      rules: (s.rules || []).filter((_, i) => i !== idx),
    }));
  };

  const handleQuickWarn = async (e) => {
    e.preventDefault();
    if (!quickWarn.userId.trim() || !quickWarn.reason.trim()) return;
    setSubmittingWarn(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/warnings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'warn',
          userId: quickWarn.userId.trim(),
          reason: quickWarn.reason.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setQuickWarn({ userId: '', reason: '' });
        await fetchData();
        setStatusMsg({
          type: 'success',
          text: data.appliedAction
            ? `Uyarı verildi (Toplam: ${data.activeCount}) ve otomatik yaptırım uygulandı: ${data.appliedAction}`
            : `Uyarı başarıyla kaydedildi (Toplam aktif uyarı: ${data.activeCount}).`,
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Uyarı verilemedi.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Sunucu hatası.' });
    } finally {
      setSubmittingWarn(false);
    }
  };

  const handleDeleteWarning = async (id) => {
    try {
      const res = await fetch(
        `/api/guilds/${guildId}/warnings?id=${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setWarnings((prev) => prev.filter((w) => w.id !== id));
      }
    } catch {}
  };

  const handleClearUserWarnings = async (userId) => {
    if (!confirm('Bu üyenin tüm aktif uyarı sicilini silmek istiyor musunuz?')) return;
    try {
      const res = await fetch(
        `/api/guilds/${guildId}/warnings?userId=${encodeURIComponent(userId)}&clearAll=1`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setWarnings((prev) => prev.filter((w) => w.userId !== userId));
      }
    } catch {}
  };

  const filteredWarnings = warnings.filter((w) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(w.userId).includes(q) ||
      String(w.username || '').toLowerCase().includes(q) ||
      String(w.reason || '').toLowerCase().includes(q) ||
      String(w.id || '').toLowerCase().includes(q)
    );
  });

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
          <div className="w-9 h-9 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-amber-400">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-white">Uyarı & Sicil Sistemi</h1>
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
              Üyelere uyarı verin, sicillerini takip edin ve uyarı eşiğine göre otomatik ceza kademeleri tanımlayın.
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

      {/* 2 Sütunlu Düzen */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sol: Ayarlar & Otomatik Ceza Kademeleri */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Temel Yapılandırma
            </h2>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Uyarı Log Kanalı</label>
                <select
                  value={settings.logChannelId || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, logChannelId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                >
                  <option value="">Log Kanalı Seçilmedi</option>
                  {textChannels.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Jail Rolü (Jail kuralı için)</label>
                <select
                  value={settings.jailRoleId || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, jailRoleId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                >
                  <option value="">Jail Rolü Seçilmedi</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] cursor-pointer">
                <span className="text-xs text-zinc-300">Uyarı Alan Üyeye DM ile Bildir</span>
                <input
                  type="checkbox"
                  checked={settings.dmNotify !== false}
                  onChange={(e) => setSettings((s) => ({ ...s, dmNotify: e.target.checked }))}
                  className="rounded border-zinc-600"
                />
              </label>
            </div>
          </div>

          {/* Ceza Kademeleri */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> Otomatik Ceza Kademeleri
              </h2>
              <button
                type="button"
                onClick={handleAddRule}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#161618] hover:bg-[#1c1c20] border border-white/[0.08] text-xs text-zinc-200"
              >
                <Plus className="w-3.5 h-3.5" /> Kademe Ekle
              </button>
            </div>

            <div className="space-y-2.5">
              {(settings.rules || []).length === 0 ? (
                <div className="text-xs text-zinc-500 py-3 text-center">
                  Otomatik yaptırım kuralı eklenmedi.
                </div>
              ) : (
                (settings.rules || []).map((rule, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#161618] border border-white/[0.06]"
                  >
                    <div className="col-span-3">
                      <label className="block text-[10px] text-zinc-500 mb-0.5">Uyarı Sayısı</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={rule.threshold}
                        onChange={(e) => handleUpdateRule(idx, 'threshold', Number(e.target.value))}
                        className="w-full px-2 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-zinc-200"
                      />
                    </div>

                    <div className={rule.action === 'TIMEOUT' ? 'col-span-5' : 'col-span-8'}>
                      <label className="block text-[10px] text-zinc-500 mb-0.5">Yaptırım</label>
                      <select
                        value={rule.action}
                        onChange={(e) => handleUpdateRule(idx, 'action', e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-zinc-200"
                      >
                        {ACTION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {rule.action === 'TIMEOUT' && (
                      <div className="col-span-3">
                        <label className="block text-[10px] text-zinc-500 mb-0.5">Süre (dk)</label>
                        <input
                          type="number"
                          min={1}
                          max={40320}
                          value={rule.durationMinutes || 60}
                          onChange={(e) =>
                            handleUpdateRule(idx, 'durationMinutes', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-zinc-200"
                        />
                      </div>
                    )}

                    <div className="col-span-1 flex justify-end pt-3">
                      <button
                        type="button"
                        onClick={() => handleRemoveRule(idx)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-[11px] text-zinc-400">
              Komutlar: <code className="text-zinc-200">/uyar</code>,{' '}
              <code className="text-zinc-200">/sicil bak</code>,{' '}
              <code className="text-zinc-200">/sicil sil</code>,{' '}
              <code className="text-zinc-200">/sicil temizle</code>
            </div>
          </div>
        </div>

        {/* Sağ: Hızlı Uyarı + Sicil Kayıtları */}
        <div className="lg:col-span-7 bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Aktif Sicil & Uyarı Kayıtları ({warnings.length})
            </h2>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Üye, ID, sebep ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 w-52 focus:outline-none"
              />
            </div>
          </div>

          {/* Panelden Hızlı Uyarı Ver */}
          <form onSubmit={handleQuickWarn} className="grid grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="Hedef Kullanıcı ID"
              value={quickWarn.userId}
              onChange={(e) => setQuickWarn((w) => ({ ...w, userId: e.target.value }))}
              className="col-span-4 px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Uyarı sebebi..."
              value={quickWarn.reason}
              onChange={(e) => setQuickWarn((w) => ({ ...w, reason: e.target.value }))}
              className="col-span-6 px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submittingWarn || !quickWarn.userId.trim() || !quickWarn.reason.trim()}
              className="col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold disabled:opacity-50"
            >
              {submittingWarn ? '...' : 'Uyar'}
            </button>
          </form>

          {/* Kayıt Listesi */}
          <div className="max-h-[460px] overflow-y-auto space-y-2.5 pr-1">
            {filteredWarnings.length === 0 ? (
              <div className="text-center py-10 text-xs text-zinc-500">
                Kayıtlı aktif uyarı bulunmuyor.
              </div>
            ) : (
              filteredWarnings.map((w) => (
                <div
                  key={w.id}
                  className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white">
                        {w.username ? `@${w.username}` : w.userId}
                      </span>
                      <span className="text-[11px] text-zinc-500 font-mono">{w.userId}</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[10px] font-mono">
                        {w.id}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300">{w.reason}</p>
                    <div className="text-[11px] text-zinc-500">
                      Yetkili: {w.moderatorName || w.moderatorId} •{' '}
                      {w.createdAt ? new Date(w.createdAt).toLocaleString('tr-TR') : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleClearUserWarnings(w.userId)}
                      title="Üyenin Tüm Sicilini Temizle"
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-amber-300 hover:bg-amber-500/10 transition-colors"
                    >
                      <UserX className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWarning(w.id)}
                      title="Bu Uyarıyı Sil"
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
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
  );
}
