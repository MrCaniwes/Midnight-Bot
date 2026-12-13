'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  ShieldCheck,
  Save,
  Send,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  Mail,
  Globe,
} from 'lucide-react';

const MODES = [
  {
    id: 'IMAGE_CHANNEL',
    title: 'Kanalda Resimli Kod',
    desc: 'Üye katılınca veya butona basınca kanala karıştırılmış görsel kodu gönderir.',
    icon: ImageIcon,
  },
  {
    id: 'IMAGE_DM',
    title: 'DM Kutusu Resimli Kod',
    desc: 'Görsel kodu doğrudan üyenin DM kutusuna yollar (DM kapalıysa kanala düşer).',
    icon: Mail,
  },
  {
    id: 'WEB_TURNSTILE',
    title: 'Web + Cloudflare Turnstile',
    desc: 'Butona basınca siteye yönlendirir: Discord girişi + Cloudflare doğrulaması sonrası rol verir.',
    icon: Globe,
  },
];

export default function CaptchaSettingsPage() {
  const params = useParams();
  const guildId = params?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingPanel, setSendingPanel] = useState(false);
  const [textChannels, setTextChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [statusMsg, setStatusMsg] = useState(null);

  const [settings, setSettings] = useState({
    enabled: false,
    mode: 'IMAGE_CHANNEL',
    verifyChannelId: '',
    logChannelId: '',
    verifiedRoleId: '',
    unverifiedRoleId: '',
    timeoutSeconds: 120,
    maxAttempts: 3,
    kickOnFail: false,
    notifyDeleteSeconds: 10,
    panelTitle: '🛡️ Sunucu Doğrulama',
    panelDescription:
      'Sunucuya erişmek için aşağıdaki butona tıklayarak robot olmadığınızı doğrulayın.',
    panelButtonLabel: 'Ben Robot Değilim',
  });

  useEffect(() => {
    if (!guildId) return;
    setLoading(true);
    fetch(`/api/guilds/${guildId}/captcha`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d?.settings) setSettings((prev) => ({ ...prev, ...d.settings }));
        if (Array.isArray(d?.textChannels)) setTextChannels(d.textChannels);
        if (Array.isArray(d?.roles)) setRoles(d.roles);
      })
      .catch(() => {
        setStatusMsg({ type: 'error', text: 'Captcha ayarları yüklenemedi.' });
      })
      .finally(() => setLoading(false));
  }, [guildId]);

  const emitStatus = (enabled) => {
    try {
      window.dispatchEvent(
        new CustomEvent('midnight-module-status', {
          detail: { module: 'captcha', enabled: Boolean(enabled) },
        })
      );
    } catch {}
  };

  const handleSave = async (action = 'save-settings') => {
    if (action === 'send-panel') setSendingPanel(true);
    else setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/captcha`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, settings }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'İşlem başarısız oldu.' });
        return;
      }
      if (data.settings) {
        setSettings((prev) => ({ ...prev, ...data.settings }));
        emitStatus(data.settings.enabled);
      }
      setStatusMsg({
        type: 'success',
        text:
          action === 'send-panel'
            ? 'Doğrulama paneli kanala gönderildi!'
            : 'Captcha doğrulama ayarları kaydedildi.',
      });
    } catch {
      setStatusMsg({ type: 'error', text: 'Sunucuyla iletişim kurulurken hata oluştu.' });
    } finally {
      setSaving(false);
      setSendingPanel(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-[1400px] mx-auto w-full flex items-center justify-center min-h-[360px]">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn">
      {/* Üst Çubuk (Otorol stili pill switch) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#111113] border border-white/[0.08]">
          <span className="text-xs font-medium text-zinc-200 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            <span>Captcha Doğrulama</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            onClick={() => setSettings((s) => ({ ...s, enabled: !s.enabled }))}
            className={`relative inline-flex h-5 w-9 p-0.5 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none ${
              settings.enabled ? 'bg-white' : 'bg-zinc-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full shadow transition duration-200 ${
                settings.enabled ? 'translate-x-4 bg-zinc-950' : 'translate-x-0 bg-white'
              }`}
            />
          </button>
          <span className={`text-[11px] font-medium ${settings.enabled ? 'text-emerald-400' : 'text-zinc-500'}`}>
            {settings.enabled ? 'Aktif' : 'Kapalı'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSave('send-panel')}
            disabled={saving || sendingPanel || !settings.verifyChannelId}
            className="px-3.5 py-2 rounded-xl bg-[#111113] hover:bg-[#1a1a1f] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sendingPanel ? 'Gönderiliyor...' : 'Paneli Kanala Gönder'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave('save-settings')}
            disabled={saving || sendingPanel}
            className="bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-4 py-2 rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium border ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* 3 Mod Seçimi */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = settings.mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSettings((s) => ({ ...s, mode: m.id }))}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer space-y-1.5 ${
                active
                  ? 'bg-[#161618] border-white/25 text-white'
                  : 'bg-[#111113] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-zinc-500'}`} />
                <span>{m.title}</span>
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">{m.desc}</p>
            </button>
          );
        })}
      </div>

      {settings.mode === 'WEB_TURNSTILE' && (
        <div className="p-4 rounded-xl bg-[#111113] border border-white/[0.08] text-xs text-zinc-300 space-y-1">
          <div className="font-semibold text-white">Cloudflare Turnstile Kurulumu</div>
          <p className="text-zinc-400">
            Web doğrulama sayfasının çalışması için sunucu <code>.env</code> dosyasında{' '}
            <code>TURNSTILE_SITE_KEY</code> ve <code>TURNSTILE_SECRET_KEY</code> değişkenlerinin tanımlı olması gerekir.
            Doğrulama bağlantısı: <code className="text-zinc-200">/verify/{guildId}</code>
          </p>
        </div>
      )}

      {/* Kanal, Rol ve Kurallar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">Kanal &amp; Rol Ayarları</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Doğrulama Kanalı</label>
              <select
                value={settings.verifyChannelId}
                onChange={(e) => setSettings((s) => ({ ...s, verifyChannelId: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Kanal seçin...</option>
                {textChannels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Log Kanalı (Opsiyonel)</label>
              <select
                value={settings.logChannelId}
                onChange={(e) => setSettings((s) => ({ ...s, logChannelId: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Kapalı</option>
                {textChannels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Doğrulanınca Verilecek Rol</label>
              <select
                value={settings.verifiedRoleId}
                onChange={(e) => setSettings((s) => ({ ...s, verifiedRoleId: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Rol seçin...</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    @{r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Kayıtsız/Bekleme Rolü (Opsiyonel)</label>
              <select
                value={settings.unverifiedRoleId}
                onChange={(e) => setSettings((s) => ({ ...s, unverifiedRoleId: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Yok</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    @{r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.06]">
            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">Süre (sn)</label>
              <input
                type="number"
                min={30}
                max={600}
                value={settings.timeoutSeconds}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, timeoutSeconds: Number(e.target.value) || 120 }))
                }
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">Deneme Hakkı</label>
              <input
                type="number"
                min={1}
                max={10}
                value={settings.maxAttempts}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, maxAttempts: Number(e.target.value) || 3 }))
                }
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">Başarı Mesajı Silinme (sn)</label>
              <input
                type="number"
                min={0}
                max={300}
                value={settings.notifyDeleteSeconds}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, notifyDeleteSeconds: Number(e.target.value) || 0 }))
                }
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06] cursor-pointer">
            <div>
              <div className="text-xs font-medium text-zinc-200">Başarısız Olursa Sunucudan At</div>
              <div className="text-[11px] text-zinc-500">
                Süre biterse veya hak dolarsa üye sunucudan çıkarılır.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.kickOnFail}
              onChange={(e) => setSettings((s) => ({ ...s, kickOnFail: e.target.checked }))}
              className="accent-white cursor-pointer"
            />
          </label>
        </div>

        {/* Panel Mesajı Özelleştirme */}
        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">Doğrulama Kanalı Buton Kartı</h2>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Kart Başlığı</label>
              <input
                type="text"
                value={settings.panelTitle}
                onChange={(e) => setSettings((s) => ({ ...s, panelTitle: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Açıklama</label>
              <textarea
                rows={3}
                value={settings.panelDescription}
                onChange={(e) => setSettings((s) => ({ ...s, panelDescription: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Buton Metni</label>
              <input
                type="text"
                value={settings.panelButtonLabel}
                onChange={(e) => setSettings((s) => ({ ...s, panelButtonLabel: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
            </div>
          </div>

          {/* Mini Önizleme */}
          <div className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 border-l-emerald-500 p-4 space-y-2.5">
            <div className="text-xs font-bold text-white">{settings.panelTitle || '🛡️ Sunucu Doğrulama'}</div>
            <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
              {settings.panelDescription}
            </p>
            <div className="pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23a55a] text-white text-xs font-semibold">
                🛡️ {settings.panelButtonLabel || 'Ben Robot Değilim'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
