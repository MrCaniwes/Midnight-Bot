'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Mic,
  Sliders,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Users,
  Edit3,
  UserX,
  Crown,
  Volume2,
} from 'lucide-react';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-zinc-300 mb-1.5';

function ToggleSwitch({ enabled, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={onClick}
      className={`relative inline-flex h-5 w-9 p-0.5 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none ${
        enabled ? 'bg-emerald-500' : 'bg-zinc-700'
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

const SLASH_COMMANDS = [
  { cmd: '/ozel-oda otomatik-kur', desc: 'Tek tıkla kategori ve oluşturucu kanalı kurar' },
  { cmd: '/ozel-oda panel', desc: 'Odadayken yönetim panelini tekrar gönderir' },
  { cmd: '/ozel-oda kapat', desc: 'Sistemi devre dışı bırakır' },
];

export default function TempVoiceDashboardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [sectionTab, setSectionTab] = useState('config'); // 'config' | 'commands'

  const [settings, setSettings] = useState({
    enabled: false,
    creatorChannelId: '',
    categoryId: '',
    defaultName: '{user} Odası',
    defaultUserLimit: 0,
    panelEnabled: true,
  });

  const [voiceChannels, setVoiceChannels] = useState([]);
  const [categories, setCategories] = useState([]);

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

        const res = await fetch(`/api/guilds/${guildId}/tempvoice`);
        if (res.ok) {
          const data = await res.json();
          if (data.settings) {
            setSettings({
              enabled: data.settings.enabled ?? false,
              creatorChannelId: data.settings.creatorChannelId || '',
              categoryId: data.settings.categoryId || '',
              defaultName: data.settings.defaultName || '{user} Odası',
              defaultUserLimit: data.settings.defaultUserLimit ?? 0,
              panelEnabled: data.settings.panelEnabled ?? true,
            });
          }
          if (data.voiceChannels) setVoiceChannels(data.voiceChannels);
          if (data.categories) setCategories(data.categories);
        }
      } catch (err) {
        console.error('TempVoice yükleme hatası:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [guildId]);

  const selectedCreatorChannel = voiceChannels.find((c) => c.id === settings.creatorChannelId);
  const selectedCategory = categories.find((c) => c.id === settings.categoryId);

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!guildId) return;

    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/tempvoice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSaveStatus({ type: 'success', text: 'Özel ses odası ayarları başarıyla kaydedildi!' });
        notifyModuleStatus('tempvoice', settings.enabled);
        if (data.settings) setSettings(data.settings);
      } else {
        setSaveStatus({ type: 'error', text: data.error || 'Kaydetme işlemi başarısız oldu.' });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', text: 'Bağlantı hatası: ' + err.message });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveStatus(null), 4000);
    }
  };

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* Top Compact Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-3">
          <span
            className={`w-2 h-2 rounded-full ${
              settings.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
            }`}
          />
          <span className="text-xs font-medium text-zinc-200">Özel Ses Odası (JTC)</span>
          <ToggleSwitch
            enabled={settings.enabled}
            onClick={() => updateSetting('enabled', !settings.enabled)}
          />
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
        >
          {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
        </button>
      </div>

      {/* Save Status Toast */}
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

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pulse">
          <div className="lg:col-span-7 h-[400px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[360px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Configuration Studio (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                ÖZEL SES ODASI YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'config', label: 'Oda Ayarları' },
                  { id: 'commands', label: 'Hızlı Komutlar' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSectionTab(tab.id)}
                    className={`px-3 py-1 rounded-md transition-colors ${
                      sectionTab === tab.id
                        ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-4">
              {sectionTab === 'config' ? (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Oluşturucu Ses Kanalı *</label>
                      <select
                        value={settings.creatorChannelId}
                        onChange={(e) => updateSetting('creatorChannelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Bir Ses Kanalı Seçin...</option>
                        {voiceChannels.map((vc) => (
                          <option key={vc.id} value={vc.id}>
                            🔊 {vc.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Üye bu kanala girdiğinde bot otomatik özel oda açar.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Hedef Kategori</label>
                      <select
                        value={settings.categoryId}
                        onChange={(e) => updateSetting('categoryId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Otomatik (Oluşturucu kategorisi)</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            📁 {cat.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Yeni odaların oluşturulacağı kategori klasörü.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Varsayılan Oda İsim Şablonu</label>
                      <input
                        type="text"
                        value={settings.defaultName}
                        onChange={(e) => updateSetting('defaultName', e.target.value)}
                        placeholder="{user} Odası"
                        className={INPUT_CLASS}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Kullanılabilir etiket: <code className="text-zinc-300 font-mono">{'{user}'}</code>
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Varsayılan Kişi Limiti (0 = Limitsiz)</label>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={settings.defaultUserLimit}
                        onChange={(e) =>
                          updateSetting('defaultUserLimit', parseInt(e.target.value, 10) || 0)
                        }
                        className={`${INPUT_CLASS} font-mono`}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Oda sahibi panelden limiti sonradan değiştirebilir.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div
                    onClick={() => updateSetting('panelEnabled', !settings.panelEnabled)}
                    className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] flex items-center justify-between gap-4 cursor-pointer select-none transition-colors"
                  >
                    <div>
                      <div className="text-xs font-medium text-zinc-100">
                        Kanal İçi Butonlu Kontrol Paneli
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Oda açıldığında odanın sohbetine yönetim butonlarını otomatik gönderir
                      </p>
                    </div>
                    <ToggleSwitch
                      enabled={settings.panelEnabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateSetting('panelEnabled', !settings.panelEnabled);
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 animate-fadeIn">
                  <p className="text-xs text-zinc-400">
                    Panel yerine doğrudan Discord üzerinden de komut kullanarak sistemi kurabilirsiniz:
                  </p>

                  <div className="space-y-2.5">
                    {SLASH_COMMANDS.map((item) => (
                      <div
                        key={item.cmd}
                        className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] flex flex-wrap items-center justify-between gap-3"
                      >
                        <code className="px-2.5 py-1 rounded-lg bg-[#111113] border border-white/[0.08] text-zinc-200 font-mono text-xs">
                          {item.cmd}
                        </code>
                        <span className="text-xs text-zinc-400">{item.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Live Preview (5 Cols, compact height) */}
          <div className="lg:col-span-5 lg:sticky lg:top-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                CANLI ÖNİZLEME
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-400 bg-[#111113] border border-white/[0.08] px-2 py-0.5 rounded-md">
                <Volume2 className="w-3 h-3 text-zinc-500" />
                {selectedCreatorChannel ? selectedCreatorChannel.name : 'Oda Oluştur'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                {/* Bot Header */}
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white font-semibold text-xs">
                    M
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white">Midnight Bot</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[9px] font-bold uppercase tracking-wider">
                      BOT
                    </span>
                    <span className="text-[10px] text-zinc-500 ml-1">Bugün 20:40</span>
                  </div>
                </div>

                {/* Control Panel Embed */}
                <div className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 border-l-[#5865F2] p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-[#8ea1e1]" />
                    <span>Özel Ses Odası Kontrol Paneli</span>
                  </div>

                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Hoş geldin <span className="text-[#8ea1e1] font-medium">@Kullanıcı</span>! Aşağıdaki butonlarla odanı yönetebilirsin:
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2 rounded-lg bg-[#111113] border border-white/[0.06]">
                      <div className="font-medium text-zinc-200 mb-0.5 flex items-center gap-1">
                        <Lock className="w-3 h-3 text-amber-400" />
                        <span>Güvenlik</span>
                      </div>
                      <div className="text-[10px] text-zinc-500">• Kilitle / Aç • Gizle / Göster</div>
                    </div>

                    <div className="p-2 rounded-lg bg-[#111113] border border-white/[0.06]">
                      <div className="font-medium text-zinc-200 mb-0.5 flex items-center gap-1">
                        <Sliders className="w-3 h-3 text-[#8ea1e1]" />
                        <span>Oda Ayarları</span>
                      </div>
                      <div className="text-[10px] text-zinc-500">• Limit (0-99) • İsim / At</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                    {[
                      { icon: Lock, label: 'Kilitle' },
                      { icon: Unlock, label: 'Aç' },
                      { icon: EyeOff, label: 'Gizle' },
                      { icon: Eye, label: 'Göster' },
                    ].map((btn) => {
                      const Icon = btn.icon;
                      return (
                        <div
                          key={btn.label}
                          className="px-2 py-1.5 rounded-lg bg-[#4e5058] text-white text-[10px] font-semibold flex items-center justify-center gap-1"
                        >
                          <Icon className="w-2.5 h-2.5" />
                          <span>{btn.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {[
                      { icon: Users, label: 'Limit', cls: 'bg-[#5865F2]' },
                      { icon: Edit3, label: 'İsim', cls: 'bg-[#5865F2]' },
                      { icon: UserX, label: 'At', cls: 'bg-[#da373c]' },
                      { icon: Crown, label: 'Devret', cls: 'bg-[#23a55a]' },
                    ].map((btn) => {
                      const Icon = btn.icon;
                      return (
                        <div
                          key={btn.label}
                          className={`px-2 py-1.5 rounded-lg ${btn.cls} text-white text-[10px] font-semibold flex items-center justify-center gap-1`}
                        >
                          <Icon className="w-2.5 h-2.5" />
                          <span>{btn.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-white/[0.06] text-[10px] text-zinc-500">
                    Odadaki herkes çıktığında kanal otomatik olarak silinir.
                  </div>
                </div>
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Kategori:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {selectedCategory ? selectedCategory.name : 'Otomatik'}
                  </strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[10px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    {settings.defaultUserLimit === 0
                      ? 'Limitsiz'
                      : `${settings.defaultUserLimit} Kişi`}
                  </span>
                  <span
                    className={`font-medium flex items-center gap-1.5 ${
                      settings.enabled ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        settings.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
                      }`}
                    />
                    {settings.enabled ? 'Aktif' : 'Devre Dışı'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
