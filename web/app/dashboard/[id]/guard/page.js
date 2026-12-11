'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  Flame,
  Clock,
  MessageSquareWarning,
  EyeOff,
  UserX,
  Save,
  Hash,
} from 'lucide-react';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const INNER_INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-zinc-300 mb-1.5';

const SHIELD_META = [
  { key: 'honeypotEnabled', label: 'Tuzak Kanalı (Honeypot)', tab: 'raid', sim: 'honeypot' },
  { key: 'fakeAccountEnabled', label: 'Fake & Yeni Hesap', tab: 'raid', sim: 'fake' },
  { key: 'rateLimitEnabled', label: 'Yetkili Limit (Anti-Nuke)', tab: 'raid', sim: 'limit' },
  { key: 'antiSpamEnabled', label: 'Spam & Flood', tab: 'chat', sim: 'spam' },
  { key: 'antiProfanityEnabled', label: 'Küfür & Argo', tab: 'chat', sim: 'profanity' },
  { key: 'antiCapsEnabled', label: 'Büyük Harf (Caps Lock)', tab: 'chat', sim: 'caps' },
  { key: 'antiLinkEnabled', label: 'Reklam & Link', tab: 'chat', sim: null },
];

const SIM_TABS = [
  { id: 'honeypot', label: '🪤 Tuzak' },
  { id: 'spam', label: '🚫 Spam' },
  { id: 'profanity', label: '🤬 Küfür' },
  { id: 'caps', label: '🔠 Caps' },
  { id: 'fake', label: '👶 Fake' },
  { id: 'limit', label: '🚨 Limit' },
];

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

function ShieldCardHeader({ title, subtitle, enabled, onToggle }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <h3 className="text-xs font-semibold text-zinc-100">{title}</h3>
        <p className="text-[11px] text-zinc-500 mt-0.5">{subtitle}</p>
      </div>
      <ToggleSwitch enabled={enabled} onClick={onToggle} />
    </div>
  );
}

export default function AntiRaidGuardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [sectionTab, setSectionTab] = useState('general'); // 'general' | 'raid' | 'chat'
  const [simTab, setSimTab] = useState('honeypot'); // 'honeypot' | 'spam' | 'profanity' | 'caps' | 'fake' | 'limit'

  const [settings, setSettings] = useState({
    enabled: false,
    logChannelId: '',
    jailRoleId: '',
    exemptRoleIds: '',
    exemptChannelIds: '',

    // 1. Tuzak Kanalı
    honeypotEnabled: false,
    honeypotChannelId: '',
    honeypotAction: 'JAIL',

    // 2. Spam Koruması
    antiSpamEnabled: false,
    spamThreshold: 5,
    spamAction: 'TIMEOUT',

    // 3. Küfür / Argo
    antiProfanityEnabled: false,
    customBlacklistWords: '',

    // 4. Büyük Harf
    antiCapsEnabled: false,
    capsPercentage: 70,

    // 5. Fake Hesap
    fakeAccountEnabled: false,
    minAccountAgeDays: 7,
    fakeAccountAction: 'JAIL',

    // 6. Limit Koruması
    rateLimitEnabled: false,
    maxChannelDeletes: 3,
    maxRoleDeletes: 3,
    maxBans: 5,
    rateLimitAction: 'STRIP_ROLES',

    // 7. Reklam & Link
    antiLinkEnabled: false,
    blockInvites: true,
    blockAllLinks: false,
  });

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

        const guardRes = await fetch(`/api/guilds/${guildId}/guard`);
        if (guardRes.ok) {
          const guardData = await guardRes.json();
          if (guardData.settings) {
            setSettings((prev) => ({
              ...prev,
              ...guardData.settings,
            }));
          }
        }
      } catch (err) {
        console.error('Guard verisi yüklenirken hata:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [guildId]);

  const handleSave = async () => {
    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/guard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSaveStatus({ type: 'success', text: 'Koruma ayarları başarıyla kaydedildi!' });
        notifyModuleStatus('guard', settings.enabled);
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

  const textChannels = guildDetails?.textChannels || [];
  const roles = (guildDetails?.roles || []).filter((r) => r.name !== '@everyone');
  const selectedLogChannel = textChannels.find((c) => c.id === settings.logChannelId);
  const activeShieldCount = SHIELD_META.filter((s) => Boolean(settings[s.key])).length;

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
            <span className="text-xs font-medium text-zinc-200">Anti-Raid Kalkanı</span>
            <ToggleSwitch
              enabled={settings.enabled}
              onClick={() => updateSetting('enabled', !settings.enabled)}
            />
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-[11px] font-mono text-zinc-400">
            <span className="text-zinc-200 font-semibold">{activeShieldCount}</span>/7 kalkan aktif
          </div>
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
          <div className="lg:col-span-7 h-[460px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[380px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Configuration Studio (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                KORUMA YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'general', label: 'Genel & Muafiyet' },
                  { id: 'raid', label: 'Raid & Anti-Nuke' },
                  { id: 'chat', label: 'Sohbet Filtreleri' },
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
              {/* TAB 1: Genel & Muafiyet */}
              {sectionTab === 'general' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Koruma Log Kanalı</label>
                      <select
                        value={settings.logChannelId || ''}
                        onChange={(e) => updateSetting('logChannelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Seçilmedi (Log gönderilmez)</option>
                        {textChannels.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            #{ch.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        İhlal ve alarm raporları bu kanala iletilir.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Cezalı / Karantina Rolü</label>
                      <select
                        value={settings.jailRoleId || ''}
                        onChange={(e) => updateSetting('jailRoleId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Rol Seçilmedi</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Karantinaya alınan üyeye otomatik atanır.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Muaf Roller (Virgülle ID)</label>
                      <input
                        type="text"
                        placeholder="Örn: 123456789, 987654321"
                        value={settings.exemptRoleIds || ''}
                        onChange={(e) => updateSetting('exemptRoleIds', e.target.value)}
                        className={`${INPUT_CLASS} font-mono`}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Filtrelere takılmayacak rol ID&apos;leri.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Muaf Kanallar (Virgülle ID)</label>
                      <input
                        type="text"
                        placeholder="Örn: 123456789, 987654321"
                        value={settings.exemptChannelIds || ''}
                        onChange={(e) => updateSetting('exemptChannelIds', e.target.value)}
                        className={`${INPUT_CLASS} font-mono`}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Filtrelerin denetlenmeyeceği kanal ID&apos;leri.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 block mb-2">
                      Hızlı Kalkan Durumu (Düzenlemek için tıklayın)
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {SHIELD_META.map((shield) => (
                        <div
                          key={shield.key}
                          onClick={() => {
                            setSectionTab(shield.tab);
                            if (shield.sim) setSimTab(shield.sim);
                          }}
                          className="px-3 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06] hover:border-white/[0.14] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                        >
                          <span className="text-xs font-medium text-zinc-200 truncate">
                            {shield.label}
                          </span>
                          <ToggleSwitch
                            enabled={Boolean(settings[shield.key])}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateSetting(shield.key, !settings[shield.key]);
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Raid & Anti-Nuke */}
              {sectionTab === 'raid' && (
                <div className="space-y-3.5 animate-fadeIn">
                  {/* 1. Honeypot */}
                  <div
                    onFocus={() => setSimTab('honeypot')}
                    className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3"
                  >
                    <ShieldCardHeader
                      title="1. Tuzak Kanalı (Honeypot)"
                      subtitle="Raid botlarını ve selfbotları sahte yem kanalında yakalar"
                      enabled={settings.honeypotEnabled}
                      onToggle={() => {
                        updateSetting('honeypotEnabled', !settings.honeypotEnabled);
                        setSimTab('honeypot');
                      }}
                    />

                    <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Tuzak Metin Kanalı
                        </label>
                        <select
                          value={settings.honeypotChannelId || ''}
                          onChange={(e) => updateSetting('honeypotChannelId', e.target.value)}
                          className={INNER_INPUT_CLASS}
                        >
                          <option value="">Kanal Seçilmedi</option>
                          {textChannels.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              #{ch.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Uygulanacak Ceza
                        </label>
                        <select
                          value={settings.honeypotAction}
                          onChange={(e) => updateSetting('honeypotAction', e.target.value)}
                          className={INNER_INPUT_CLASS}
                        >
                          <option value="JAIL">Karantinaya Al (Rol Ver)</option>
                          <option value="BAN">Kalıcı Yasakla (Ban)</option>
                          <option value="KICK">Sunucudan At (Kick)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* 2. Fake & Yeni Hesap */}
                  <div
                    onFocus={() => setSimTab('fake')}
                    className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3"
                  >
                    <ShieldCardHeader
                      title="2. Fake & Yeni Hesap Kalkanı"
                      subtitle="Raid amacıyla yeni açılmış hesapların girişini engeller"
                      enabled={settings.fakeAccountEnabled}
                      onToggle={() => {
                        updateSetting('fakeAccountEnabled', !settings.fakeAccountEnabled);
                        setSimTab('fake');
                      }}
                    />

                    <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Minimum Hesap Yaşı (Gün)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="60"
                          value={settings.minAccountAgeDays}
                          onChange={(e) =>
                            updateSetting('minAccountAgeDays', Number(e.target.value))
                          }
                          className={`${INNER_INPUT_CLASS} font-mono`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Uygulanacak Eylem
                        </label>
                        <select
                          value={settings.fakeAccountAction}
                          onChange={(e) => updateSetting('fakeAccountAction', e.target.value)}
                          className={INNER_INPUT_CLASS}
                        >
                          <option value="JAIL">Karantinaya Al (Rol Ver)</option>
                          <option value="KICK">Sunucudan At (Kick)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* 3. Anti-Nuke Limit */}
                  <div
                    onFocus={() => setSimTab('limit')}
                    className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3"
                  >
                    <ShieldCardHeader
                      title="3. Yetkili Limit Koruması (Anti-Nuke)"
                      subtitle="Ele geçirilen yetkili hesapların toplu silme ve ban işlemlerini durdurur"
                      enabled={settings.rateLimitEnabled}
                      onToggle={() => {
                        updateSetting('rateLimitEnabled', !settings.rateLimitEnabled);
                        setSimTab('limit');
                      }}
                    />

                    <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Max Kanal Silme (10dk)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={settings.maxChannelDeletes}
                          onChange={(e) =>
                            updateSetting('maxChannelDeletes', Number(e.target.value))
                          }
                          className={`${INNER_INPUT_CLASS} font-mono`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Max Rol Silme (10dk)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={settings.maxRoleDeletes}
                          onChange={(e) => updateSetting('maxRoleDeletes', Number(e.target.value))}
                          className={`${INNER_INPUT_CLASS} font-mono`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Max Yasaklama (10dk)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={settings.maxBans}
                          onChange={(e) => updateSetting('maxBans', Number(e.target.value))}
                          className={`${INNER_INPUT_CLASS} font-mono`}
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-zinc-500 leading-relaxed">
                      Eşik aşıldığında yetkilinin tüm yönetici rolleri alınır, karantinaya sevk edilir ve sunucu sahibine alarm gönderilir.
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 3: Sohbet Filtreleri */}
              {sectionTab === 'chat' && (
                <div className="space-y-3.5 animate-fadeIn">
                  {/* 4. Spam & Flood */}
                  <div
                    onFocus={() => setSimTab('spam')}
                    className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3"
                  >
                    <ShieldCardHeader
                      title="4. Spam & Flood Koruması"
                      subtitle="3 saniye içinde art arda atılan seri mesajları sınırlar"
                      enabled={settings.antiSpamEnabled}
                      onToggle={() => {
                        updateSetting('antiSpamEnabled', !settings.antiSpamEnabled);
                        setSimTab('spam');
                      }}
                    />

                    <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Spam Eşiği (3sn max mesaj)
                        </label>
                        <input
                          type="number"
                          min="2"
                          max="20"
                          value={settings.spamThreshold}
                          onChange={(e) => updateSetting('spamThreshold', Number(e.target.value))}
                          className={`${INNER_INPUT_CLASS} font-mono`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                          Uygulanacak Ceza
                        </label>
                        <select
                          value={settings.spamAction}
                          onChange={(e) => updateSetting('spamAction', e.target.value)}
                          className={INNER_INPUT_CLASS}
                        >
                          <option value="TIMEOUT">5 Dakika Zaman Aşımı</option>
                          <option value="JAIL">Karantinaya Al (Rol Ver)</option>
                          <option value="WARN">Mesajları Sil ve Uyar</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* 5. Küfür & Argo */}
                  <div
                    onFocus={() => setSimTab('profanity')}
                    className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3"
                  >
                    <ShieldCardHeader
                      title="5. Küfür & Argo Filtresi"
                      subtitle="Karakter gizleme (1, 0, @, $) ve boşlukla ayrılmış küfürleri otomatik yakalar"
                      enabled={settings.antiProfanityEnabled}
                      onToggle={() => {
                        updateSetting('antiProfanityEnabled', !settings.antiProfanityEnabled);
                        setSimTab('profanity');
                      }}
                    />

                    <div className="pt-3 border-t border-white/[0.06]">
                      <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                        Özel Sunucu Kara Listesi (Virgül veya alt alta)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Yasaklamak istediğiniz ekstra kelimeleri yazın..."
                        value={settings.customBlacklistWords || ''}
                        onChange={(e) => updateSetting('customBlacklistWords', e.target.value)}
                        className={`${INNER_INPUT_CLASS} resize-none`}
                      />
                    </div>
                  </div>

                  {/* 6. Büyük Harf */}
                  <div
                    onFocus={() => setSimTab('caps')}
                    className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3"
                  >
                    <ShieldCardHeader
                      title="6. Büyük Harf (Caps Lock) Koruması"
                      subtitle="Aşırı büyük harfli mesajları engeller"
                      enabled={settings.antiCapsEnabled}
                      onToggle={() => {
                        updateSetting('antiCapsEnabled', !settings.antiCapsEnabled);
                        setSimTab('caps');
                      }}
                    />

                    <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-400">
                          Maksimum Oran:{' '}
                          <strong className="text-zinc-200 font-mono">%{settings.capsPercentage}</strong>
                        </span>
                        <span className="text-zinc-400 font-medium">
                          {settings.capsPercentage >= 80
                            ? 'Toleranslı'
                            : settings.capsPercentage >= 65
                            ? 'Standart'
                            : 'Hassas'}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="95"
                        step="5"
                        value={settings.capsPercentage}
                        onChange={(e) => updateSetting('capsPercentage', Number(e.target.value))}
                        className="w-full accent-white bg-zinc-800 rounded-lg cursor-pointer h-1.5"
                      />
                    </div>
                  </div>

                  {/* 7. Reklam & Link */}
                  <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                    <ShieldCardHeader
                      title="7. Reklam & Link Engelleyici"
                      subtitle="Discord davet linklerini ve harici URL paylaşımlarını engeller"
                      enabled={settings.antiLinkEnabled}
                      onToggle={() => updateSetting('antiLinkEnabled', !settings.antiLinkEnabled)}
                    />

                    <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#111113] border border-white/[0.06] cursor-pointer hover:border-white/[0.12] transition-colors">
                        <input
                          type="checkbox"
                          checked={settings.blockInvites}
                          onChange={(e) => updateSetting('blockInvites', e.target.checked)}
                          className="w-3.5 h-3.5 rounded accent-white bg-zinc-900 border-white/20"
                        />
                        <div>
                          <div className="text-xs font-medium text-zinc-200">Discord Davetleri</div>
                          <div className="text-[10px] text-zinc-500">discord.gg bağlantıları</div>
                        </div>
                      </label>

                      <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#111113] border border-white/[0.06] cursor-pointer hover:border-white/[0.12] transition-colors">
                        <input
                          type="checkbox"
                          checked={settings.blockAllLinks}
                          onChange={(e) => updateSetting('blockAllLinks', e.target.checked)}
                          className="w-3.5 h-3.5 rounded accent-white bg-zinc-900 border-white/20"
                        />
                        <div>
                          <div className="text-xs font-medium text-zinc-200">Tüm Web Linkleri</div>
                          <div className="text-[10px] text-zinc-500">http:// ve https://</div>
                        </div>
                      </label>
                    </div>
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
                <Hash className="w-3 h-3 text-zinc-500" />
                {selectedLogChannel ? selectedLogChannel.name : 'koruma-log'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              {/* 6 Scenario Switcher */}
              <div className="grid grid-cols-3 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-[11px] font-medium">
                {SIM_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSimTab(tab.id)}
                    className={`py-1.5 px-2 rounded-lg transition-colors truncate ${
                      simTab === tab.id
                        ? 'bg-[#242429] text-white border border-white/[0.08]'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Discord Chat Area */}
              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white font-semibold text-xs">
                    M
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white">Midnight Bot</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[9px] font-bold uppercase tracking-wider">
                      BOT
                    </span>
                    <span className="text-[10px] text-zinc-500 ml-1">Bugün 19:42</span>
                  </div>
                </div>

                {simTab === 'honeypot' && (
                  <div className="p-3.5 rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 border-l-amber-500 space-y-2 text-xs">
                    <div className="font-semibold text-amber-400 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      <span>Midnight Koruma | Tuzak Kanalı Tetiklendi</span>
                    </div>
                    <p className="text-zinc-300 leading-relaxed">
                      <strong className="text-white">@SaldırganBot#0001</strong> sunucu tuzak kanalına (#yetkili-sohbet) izinsiz mesaj gönderdi ve cezalandırıldı.
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06] text-[11px]">
                      <div>
                        <span className="text-zinc-500">Kullanıcı:</span>
                        <div className="text-zinc-200 font-medium">@SaldırganBot</div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Ceza:</span>
                        <div className="text-amber-400 font-semibold">
                          {settings.honeypotAction === 'BAN'
                            ? '🚫 Kalıcı Yasakla'
                            : settings.honeypotAction === 'KICK'
                            ? '👢 Sunucudan At'
                            : '🔒 Karantina Rolü'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {simTab === 'spam' && (
                  <div className="p-3.5 rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 border-l-orange-500 space-y-2 text-xs">
                    <div className="font-semibold text-orange-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Midnight Koruma | Spam Koruması</span>
                    </div>
                    <p className="text-zinc-300 leading-relaxed">
                      <strong className="text-white">@Spammer#1337</strong> kısa süre içinde (3 saniyede{' '}
                      <strong className="text-white">{settings.spamThreshold}+ mesaj</strong>) flood yaptığı için sınırlandırıldı.
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06] text-[11px]">
                      <div>
                        <span className="text-zinc-500">Kanal:</span>
                        <div className="text-zinc-200 font-medium">#genel-sohbet</div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Eylem:</span>
                        <div className="text-orange-400 font-semibold">
                          {settings.spamAction === 'TIMEOUT'
                            ? '⏳ 5 Dk Timeout'
                            : settings.spamAction === 'JAIL'
                            ? '🔒 Karantina Rolü'
                            : '⚠️ Sil & Uyar'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {simTab === 'profanity' && (
                  <div className="p-3.5 rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 border-l-rose-500 space-y-2 text-xs">
                    <div className="font-semibold text-rose-400 flex items-center gap-1.5">
                      <MessageSquareWarning className="w-3.5 h-3.5 shrink-0" />
                      <span>Midnight Koruma | Küfür Filtresi</span>
                    </div>
                    <p className="text-zinc-300 leading-relaxed">
                      <strong className="text-white">@Kullanıcı#2024</strong> tarafından gönderilen mesaj akıllı Türkçe küfür/argo filtresine takıldı ve silindi.
                    </p>
                    <div className="p-2 rounded-lg bg-[#111113] text-[11px] font-mono text-zinc-400 border border-white/[0.06]">
                      [Uygunsuz içerik sansürlendi ve silindi]
                    </div>
                  </div>
                )}

                {simTab === 'caps' && (
                  <div className="p-3.5 rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 border-l-yellow-500 space-y-2 text-xs">
                    <div className="font-semibold text-yellow-400 flex items-center gap-1.5">
                      <EyeOff className="w-3.5 h-3.5 shrink-0" />
                      <span>Midnight Koruma | Büyük Harf Engellendi</span>
                    </div>
                    <p className="text-zinc-300 leading-relaxed">
                      <strong className="text-white">@Kullanıcı#2024</strong> yüksek oranda (%88) büyük harf kullandığı için mesajı silindi. Eşik: %{settings.capsPercentage}.
                    </p>
                  </div>
                )}

                {simTab === 'fake' && (
                  <div className="p-3.5 rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 border-l-purple-500 space-y-2 text-xs">
                    <div className="font-semibold text-purple-400 flex items-center gap-1.5">
                      <UserX className="w-3.5 h-3.5 shrink-0" />
                      <span>Midnight Koruma | Şüpheli Yeni Hesap</span>
                    </div>
                    <p className="text-zinc-300 leading-relaxed">
                      <strong className="text-white">@YeniHesap#9999</strong> hesabı henüz 2 günlük (Minimum istenen:{' '}
                      <strong className="text-white">{settings.minAccountAgeDays} gün</strong>).
                    </p>
                    <div className="pt-2 border-t border-white/[0.06] text-[11px]">
                      <span className="text-zinc-500">Uygulanan Eylem:</span>
                      <span className="ml-1.5 font-semibold text-purple-400">
                        {settings.fakeAccountAction === 'KICK'
                          ? '👢 Sunucudan Atıldı (Kick)'
                          : '🔒 Karantina Rolü Verildi'}
                      </span>
                    </div>
                  </div>
                )}

                {simTab === 'limit' && (
                  <div className="p-3.5 rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 border-l-rose-500 space-y-2 text-xs">
                    <div className="font-semibold text-rose-400 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>ACİL: Yetkili Limit Koruması Tetiklendi</span>
                    </div>
                    <p className="text-zinc-200 leading-relaxed">
                      Yetkili <strong className="text-white">@HackedAdmin</strong> 10 dakika içinde Kanal Silme limitini ({settings.maxChannelDeletes}/{settings.maxChannelDeletes}) aştı!
                    </p>
                    <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300">
                      Yetkilinin tüm Yönetici ve Silme rolleri geri alındı ve Karantinaya sevk edildi.
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Aktif Kalkan:{' '}
                  <strong className="text-zinc-200 font-mono">{activeShieldCount}/7</strong>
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
                  {settings.enabled ? 'Kalkan Aktif' : 'Devre Dışı'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
