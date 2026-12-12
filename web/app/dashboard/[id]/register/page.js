'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import DiscordMarkdown from '@/components/DiscordMarkdown';
import {
  Save,
  CheckCircle2,
  AlertCircle,
  Hash,
  RefreshCw,
  Check,
  Copy,
  Info,
  Edit3,
  UserX,
} from 'lucide-react';

const VARIABLES_LIST = [
  { key: '{kullanıcı}', desc: 'Kullanıcıyı etiketler (@Kullanıcı)' },
  { key: '{kullanıcıadı}', desc: 'Kullanıcının saf kullanıcı adı' },
  { key: '{yetkilirol}', desc: 'Kayıt yetkilisi rol etiketi (@GÖZCÜ)' },
  { key: '{yetkili}', desc: 'Kaydı yapan yetkili (@Yetkili)' },
  { key: '{sunucuadı}', desc: 'Sunucunun tam ismi' },
  { key: '{üyesayısı}', desc: 'Güncel toplam üye sayısı' },
  { key: '{roller}', desc: 'Kayıt sonrası verilen rol etiketi' },
  { key: '{isim}', desc: 'Formda girilen isim' },
  { key: '{yaş}', desc: 'Formda girilen yaş' },
];

const MESSAGE_TABS = [
  { id: 'welcome', label: '1. Kayıt Kanalı', previewLabel: 'Kayıt Kanalı' },
  { id: 'success', label: '2. Kayıt Yanıtı', previewLabel: 'Kayıt Yanıtı' },
  { id: 'chat', label: '3. Sohbet Duyurusu', previewLabel: 'Sohbet' },
];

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

function ColorPickerField({ label, value, defaultHex, onChange }) {
  return (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value || defaultHex}
          onChange={(e) => onChange(e.target.value)}
          className="w-9 h-9 rounded-lg bg-[#161618] border border-white/[0.08] p-0.5 cursor-pointer shrink-0"
        />
        <input
          type="text"
          value={value || defaultHex}
          onChange={(e) => onChange(e.target.value)}
          className={`${INPUT_CLASS} font-mono`}
        />
      </div>
    </div>
  );
}

export default function RegisterSystemPage() {
  const params = useParams();
  const guildId = params?.id;

  const [user, setUser] = useState(null);
  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [sectionTab, setSectionTab] = useState('general'); // 'general' | 'naming' | 'messages'
  const [previewTab, setPreviewTab] = useState('welcome'); // 'welcome' | 'success' | 'chat'
  const [customizeTab, setCustomizeTab] = useState('welcome'); // 'welcome' | 'success' | 'chat'
  const [copiedVar, setCopiedVar] = useState(null);

  const [settings, setSettings] = useState({
    enabled: false,
    registerChannelId: '',
    chatChannelId: '',
    staffRoleId: '',
    unregisteredRoleId: '',
    genderMode: true,
    maleRoleId: '',
    femaleRoleId: '',
    registeredRoleId: '',
    autoRename: true,
    nameFormat: '{isim} | {yaş}',
    ageRequired: false,
    welcomePingText: '{yetkilirol}, {kullanıcı} sunucuya giriş yaptı.',
    welcomeTitle: '👋 Yeni Bir Kullanıcı Katıldı, {kullanıcıadı}!',
    welcomeSubtitle: '{sunucuadı}',
    welcomeDescription:
      '{sunucuadı} sunucumuza hoş geldin **{kullanıcıadı}**!\nSeninle birlikte **{üyesayısı}** kişiyiz. Kayıt olmak için {yetkilirol} rolündeki yetkililerimizi beklemen yeterlidir.',
    welcomeColor: '#3B82F6',
    welcomeFooter: 'Midnight Kayıt Sistemi',
    successTitle: 'Kayıt Yapıldı!',
    successColor: '#10B981',
    chatWelcomeTitle: 'Kayıt Yapıldı!',
    chatWelcomeText:
      '{kullanıcı} aramıza {roller} rolleriyle katıldı.\n\n• **Kaydı Gerçekleştiren Yetkili:** {yetkili}\n• **Aramıza Hoş Geldin:** {kullanıcı}',
    chatWelcomeColor: '#8B5CF6',
    chatWelcomeFooter: 'Midnight Kayıt Sistemi',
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

        const regRes = await fetch(`/api/guilds/${guildId}/register`);
        if (regRes.ok) {
          const regData = await regRes.json();
          if (regData.settings) {
            setSettings((prev) => ({
              ...prev,
              ...regData.settings,
            }));
          }
        }
      } catch (err) {
        console.error('Kayıt ayarları yüklenemedi:', err);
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
      const res = await fetch(`/api/guilds/${guildId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });

      if (!res.ok) throw new Error('Kaydedilemedi');
      const data = await res.json();
      if (data.settings) {
        setSettings(data.settings);
      }

      setSaveStatus({ type: 'success', message: 'Kayıt sistemi ayarları başarıyla kaydedildi!' });
      notifyModuleStatus('register', settings.enabled);
      setTimeout(() => setSaveStatus(null), 3500);
    } catch (err) {
      setSaveStatus({ type: 'error', message: err.message || 'Bir hata oluştu.' });
    } finally {
      setSaving(false);
    }
  };

  const copyVariable = (v) => {
    navigator.clipboard.writeText(v);
    setCopiedVar(v);
    setTimeout(() => setCopiedVar(null), 2000);
  };

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const selectedRegisterChannel = guildDetails?.textChannels?.find(
    (c) => c.id === settings.registerChannelId
  );
  const selectedChatChannel = guildDetails?.textChannels?.find(
    (c) => c.id === settings.chatChannelId
  );
  const selectedStaffRole = guildDetails?.roles?.find((r) => r.id === settings.staffRoleId);
  const selectedMaleRole = guildDetails?.roles?.find((r) => r.id === settings.maleRoleId);
  const selectedRegisteredRole = guildDetails?.roles?.find(
    (r) => r.id === settings.registeredRoleId
  );

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d?.user) setUser(d.user);
      })
      .catch(() => {});
  }, []);

  const viewerName = user?.global_name || user?.username || 'Kullanıcı';
  const viewerId = user?.id || '100000000000000000';

  const parsePreviewText = (text) => {
    if (!text) return '';
    const gName = guildDetails?.guild?.name || 'Sunucumuz';
    const staffName = selectedStaffRole?.name || 'Yetkili';
    const roleName = selectedMaleRole?.name || selectedRegisteredRole?.name || 'Üye';
    const memberCount = guildDetails?.guild?.memberCount || 40;
    return text
      .replace(/{sunucuadı}/gi, gName)
      .replace(/{sunucuadi}/gi, gName)
      .replace(/{kullanıcıadı}/gi, viewerName)
      .replace(/{kullaniciadi}/gi, viewerName)
      .replace(/{kullanıcı}/gi, `@${viewerName}`)
      .replace(/{kullanici}/gi, `@${viewerName}`)
      .replace(/{yetkilirol}/gi, `@${staffName}`)
      .replace(/{yetkili}/gi, `@${viewerName}`)
      .replace(/{roller}/gi, `@${roleName}`)
      .replace(/{üyesayısı}/gi, String(memberCount))
      .replace(/{uyesayisi}/gi, String(memberCount))
      .replace(/<sunucuadı>/gi, gName)
      .replace(/<sunucuadi>/gi, gName);
  };

  const liveNicknameExample = (settings.nameFormat || '{isim} | {yaş}')
    .replace(/{isim}/gi, 'Ahmet')
    .replace(/{yaş}/gi, '20')
    .replace(/{yas}/gi, '20');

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
            <span className="text-xs font-medium text-zinc-200">Kayıt Sistemi</span>
            <ToggleSwitch
              enabled={settings.enabled}
              onClick={() => updateSetting('enabled', !settings.enabled)}
            />
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-3">
            <span className="text-xs font-medium text-zinc-300">Cinsiyet Modu (Erkek / Kız)</span>
            <ToggleSwitch
              enabled={settings.genderMode}
              onClick={() => updateSetting('genderMode', !settings.genderMode)}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
        >
          {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
        </button>
      </div>

      {/* Toast Alert */}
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
          <span>{saveStatus.message}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pulse">
          <div className="lg:col-span-7 h-[460px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[420px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Configuration Studio (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                KAYIT YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'general', label: 'Kanallar & Roller' },
                  { id: 'naming', label: 'İsim & Form' },
                  { id: 'messages', label: 'Mesaj Tasarımı' },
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
              {/* TAB 1: Kanallar & Roller */}
              {sectionTab === 'general' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Kayıt Kanalı (#kayıt) *</label>
                      <select
                        value={settings.registerChannelId || ''}
                        onChange={(e) => updateSetting('registerChannelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Bir metin kanalı seçin...</option>
                        {guildDetails?.textChannels?.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            #{ch.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Butonlu kayıt karşılama mesajı bu kanala gider.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Sohbet Duyuru Kanalı (İsteğe Bağlı)</label>
                      <select
                        value={settings.chatChannelId || ''}
                        onChange={(e) => updateSetting('chatChannelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Kanal seçilmedi (Duyuru gönderilmez)</option>
                        {guildDetails?.textChannels?.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            #{ch.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Kayıt sonrası genel &ldquo;Aramıza Katıldı&rdquo; duyurusu buraya gider.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Kayıt Yetkilisi Rolü *</label>
                      <select
                        value={settings.staffRoleId || ''}
                        onChange={(e) => updateSetting('staffRoleId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Yetkili rolü seçin...</option>
                        {guildDetails?.roles?.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Yalnızca bu role sahip yetkililer ve yöneticiler butonları kullanabilir.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Kayıtsız Üye Rolü *</label>
                      <select
                        value={settings.unregisteredRoleId || ''}
                        onChange={(e) => updateSetting('unregisteredRoleId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Kayıtsız rolü seçin...</option>
                        {guildDetails?.roles?.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Girişte otomatik verilir, kayıt tamamlandığında alınır.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {settings.genderMode && (
                      <>
                        <div>
                          <label className={LABEL_CLASS}>Erkek Rolü *</label>
                          <select
                            value={settings.maleRoleId || ''}
                            onChange={(e) => updateSetting('maleRoleId', e.target.value)}
                            className={INPUT_CLASS}
                          >
                            <option value="">Erkek rolü seçin...</option>
                            {guildDetails?.roles?.map((r) => (
                              <option key={r.id} value={r.id}>
                                @{r.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className={LABEL_CLASS}>Kız Rolü *</label>
                          <select
                            value={settings.femaleRoleId || ''}
                            onChange={(e) => updateSetting('femaleRoleId', e.target.value)}
                            className={INPUT_CLASS}
                          >
                            <option value="">Kız rolü seçin...</option>
                            {guildDetails?.roles?.map((r) => (
                              <option key={r.id} value={r.id}>
                                @{r.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}

                    <div className="sm:col-span-2">
                      <label className={LABEL_CLASS}>
                        Genel Kayıtlı Üye Rolü{' '}
                        {settings.genderMode ? '(Erkek/Kız ile birlikte verilir)' : '*'}
                      </label>
                      <select
                        value={settings.registeredRoleId || ''}
                        onChange={(e) => updateSetting('registeredRoleId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Genel üye rolü seçin (İsteğe bağlı)...</option>
                        {guildDetails?.roles?.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                      {!settings.genderMode && (
                        <p className="text-[11px] text-zinc-500 mt-1">
                          Cinsiyet modu kapalı olduğu için tekli &ldquo;Kayıt Et&rdquo; butonu bu rolü verir.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: İsim & Form */}
              {sectionTab === 'naming' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div
                      onClick={() => updateSetting('autoRename', !settings.autoRename)}
                      className="flex items-center justify-between p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] transition-colors cursor-pointer select-none"
                    >
                      <div className="pr-3">
                        <div className="text-xs font-medium text-zinc-100">
                          Otomatik İsim Güncelleme
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          Formdaki isim sunucu takma adı yapılır
                        </div>
                      </div>
                      <ToggleSwitch
                        enabled={settings.autoRename}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateSetting('autoRename', !settings.autoRename);
                        }}
                      />
                    </div>

                    <div
                      onClick={() => updateSetting('ageRequired', !settings.ageRequired)}
                      className="flex items-center justify-between p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] transition-colors cursor-pointer select-none"
                    >
                      <div className="pr-3">
                        <div className="text-xs font-medium text-zinc-100">Yaş Girişi Zorunlu</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          Yetkilinin formda yaş girmesini şart koşar
                        </div>
                      </div>
                      <ToggleSwitch
                        enabled={settings.ageRequired}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateSetting('ageRequired', !settings.ageRequired);
                        }}
                      />
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-medium text-zinc-300">
                        İsim Formatı Şablonu
                      </label>
                      <span className="text-[11px] font-mono text-zinc-400 bg-[#161618] border border-white/[0.06] px-2 py-0.5 rounded-md">
                        Örnek: {liveNicknameExample}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={settings.nameFormat || '{isim} | {yaş}'}
                      onChange={(e) => updateSetting('nameFormat', e.target.value)}
                      placeholder="{isim} | {yaş}"
                      className={`${INPUT_CLASS} font-mono`}
                    />
                    <p className="text-[11px] text-zinc-500 mt-1.5">
                      Örnekler: <code className="text-zinc-300">{'{isim} | {yaş}'}</code> (Ahmet | 20) veya yalnızca{' '}
                      <code className="text-zinc-300">{'{isim}'}</code> (Ahmet).
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 3: Mesaj Tasarımı */}
              {sectionTab === 'messages' && (
                <div className="space-y-4 animate-fadeIn">
                  {/* Sub-tabs */}
                  <div className="grid grid-cols-3 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-xs font-medium">
                    {MESSAGE_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setCustomizeTab(tab.id);
                          setPreviewTab(tab.id);
                        }}
                        className={`py-1.5 px-2 rounded-lg transition-colors truncate ${
                          customizeTab === tab.id
                            ? 'bg-[#242429] text-white border border-white/[0.08]'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Variable Chips */}
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 block mb-1.5">
                      Kullanılabilir Değişkenler (Tıklayarak Kopyala)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {VARIABLES_LIST.map((v) => (
                        <button
                          key={v.key}
                          type="button"
                          onClick={() => copyVariable(v.key)}
                          title={v.desc}
                          className="px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.06] hover:border-white/[0.14] text-zinc-300 hover:text-white text-[11px] font-mono flex items-center gap-1.5 transition-colors"
                        >
                          <span>{v.key}</span>
                          {copiedVar === v.key ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-zinc-500" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  {/* 1. Welcome Card Fields */}
                  {customizeTab === 'welcome' && (
                    <div className="space-y-3.5 animate-fadeIn">
                      <div>
                        <label className={LABEL_CLASS}>Dış Bildirim / Ping Metni</label>
                        <input
                          type="text"
                          value={settings.welcomePingText || ''}
                          onChange={(e) => updateSetting('welcomePingText', e.target.value)}
                          placeholder="{yetkilirol}, {kullanıcı} sunucuya giriş yaptı."
                          className={`${INPUT_CLASS} font-mono`}
                        />
                        <p className="text-[11px] text-zinc-500 mt-1">
                          Kayıt kanalına mesaj atılırken yetkililere ve kullanıcıya ping gönderir.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className={LABEL_CLASS}>Kart Başlığı</label>
                          <input
                            type="text"
                            value={settings.welcomeTitle || ''}
                            onChange={(e) => updateSetting('welcomeTitle', e.target.value)}
                            placeholder="👋 Yeni Bir Kullanıcı Katıldı, {kullanıcıadı}!"
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className={LABEL_CLASS}>Üst Küçük Başlık (Author)</label>
                          <input
                            type="text"
                            value={settings.welcomeSubtitle || ''}
                            onChange={(e) => updateSetting('welcomeSubtitle', e.target.value)}
                            placeholder="{sunucuadı}"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Kart Açıklama Metni</label>
                        <textarea
                          rows={3}
                          value={settings.welcomeDescription || ''}
                          onChange={(e) => updateSetting('welcomeDescription', e.target.value)}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                        <p className="text-[11px] text-zinc-500 mt-1">
                          Kullanıcı ID, hesap açılış tarihi ve güvenilirlik durumu otomatik altına eklenir.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <ColorPickerField
                          label="Kart Vurgu Rengi (Hex)"
                          value={settings.welcomeColor}
                          defaultHex="#3B82F6"
                          onChange={(val) => updateSetting('welcomeColor', val)}
                        />

                        <div>
                          <label className={LABEL_CLASS}>Alt Bilgi (Footer)</label>
                          <input
                            type="text"
                            value={settings.welcomeFooter || ''}
                            onChange={(e) => updateSetting('welcomeFooter', e.target.value)}
                            placeholder="Midnight Kayıt Sistemi"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. Success Card Fields */}
                  {customizeTab === 'success' && (
                    <div className="space-y-3.5 animate-fadeIn">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className={LABEL_CLASS}>Yanıt Kartı Başlığı</label>
                          <input
                            type="text"
                            value={settings.successTitle || 'Kayıt Yapıldı!'}
                            onChange={(e) => updateSetting('successTitle', e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </div>

                        <ColorPickerField
                          label="Kart Vurgu Rengi (Hex)"
                          value={settings.successColor}
                          defaultHex="#10B981"
                          onChange={(val) => updateSetting('successColor', val)}
                        />
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] text-xs text-zinc-400 space-y-1">
                        <div className="font-medium text-zinc-200 flex items-center gap-1.5">
                          <Info className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Otomatik Format Bilgisi</span>
                        </div>
                        <p className="leading-relaxed">
                          Yetkili formu onayladığında bu kart; Kayıt Edilen, Kayıt Eden Yetkili, Verilen Roller, Yeni İsim ve Kayıt Türü bilgilerini otomatik listeler. Altında{' '}
                          <strong className="text-zinc-200">İsim Değiştir</strong> ve{' '}
                          <strong className="text-zinc-200">Kayıtsız Ver</strong> butonları yer alır.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* 3. Chat Welcome Fields */}
                  {customizeTab === 'chat' && (
                    <div className="space-y-3.5 animate-fadeIn">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className={LABEL_CLASS}>Sohbet Duyuru Başlığı</label>
                          <input
                            type="text"
                            value={settings.chatWelcomeTitle || 'Kayıt Yapıldı!'}
                            onChange={(e) => updateSetting('chatWelcomeTitle', e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </div>

                        <ColorPickerField
                          label="Kart Vurgu Rengi (Hex)"
                          value={settings.chatWelcomeColor}
                          defaultHex="#8B5CF6"
                          onChange={(val) => updateSetting('chatWelcomeColor', val)}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Sohbet Duyuru Metni</label>
                        <textarea
                          rows={3}
                          value={settings.chatWelcomeText || ''}
                          onChange={(e) => updateSetting('chatWelcomeText', e.target.value)}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Alt Bilgi (Footer)</label>
                        <input
                          type="text"
                          value={settings.chatWelcomeFooter || ''}
                          onChange={(e) => updateSetting('chatWelcomeFooter', e.target.value)}
                          placeholder="Midnight Kayıt Sistemi"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Live Preview (5 Cols, never stretches vertically) */}
          <div className="lg:col-span-5 lg:sticky lg:top-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                CANLI ÖNİZLEME
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-400 bg-[#111113] border border-white/[0.08] px-2 py-0.5 rounded-md">
                <Hash className="w-3 h-3 text-zinc-500" />
                {previewTab === 'chat'
                  ? selectedChatChannel?.name || 'genel-sohbet'
                  : selectedRegisterChannel?.name || 'kayıt-kanalı'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              {/* Preview Tab Switcher */}
              <div className="grid grid-cols-3 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-[11px] font-medium">
                {MESSAGE_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewTab(tab.id)}
                    className={`py-1.5 px-2 rounded-lg transition-colors truncate ${
                      previewTab === tab.id
                        ? 'bg-[#242429] text-white border border-white/[0.08]'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    {tab.previewLabel}
                  </button>
                ))}
              </div>

              {/* Discord Chat Area */}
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
                    <span className="text-[10px] text-zinc-500 ml-1">Bugün 20:04</span>
                  </div>
                </div>

                {/* PREVIEW 1: Kayıt Kanalı */}
                {previewTab === 'welcome' && (
                  <div className="space-y-2 animate-fadeIn">
                    <div className="text-xs text-zinc-300 font-mono break-words">
                      {parsePreviewText(
                        settings.welcomePingText || '{yetkilirol}, {kullanıcı} sunucuya giriş yaptı.'
                      )}
                    </div>

                    <div className="rounded-xl bg-[#1c1d22] border border-white/[0.08] p-3.5 space-y-3 relative overflow-hidden">
                      <div
                        className="absolute top-0 left-0 right-0 h-1"
                        style={{ backgroundColor: settings.welcomeColor || '#3B82F6' }}
                      />

                      <div className="inline-flex items-center px-2 py-0.5 rounded text-[9px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                        COMPONENTS V2 • CONTAINER
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white">
                            {parsePreviewText(
                              settings.welcomeTitle || '👋 Yeni Bir Kullanıcı Katıldı, {kullanıcıadı}!'
                            )}
                          </div>
                          <div className="text-[11px] font-medium text-zinc-400">
                            {parsePreviewText(settings.welcomeSubtitle || '{sunucuadı}')}
                          </div>
                          <div className="text-xs text-zinc-300 leading-relaxed pt-1 whitespace-pre-wrap">
                            <DiscordMarkdown
                              text={parsePreviewText(
                                settings.welcomeDescription ||
                                  '**{sunucuadı}** sunucumuza hoş geldin **{kullanıcıadı}**!\nSeninle birlikte **{üyesayısı}** kişiyiz. Kayıt olmak için {yetkilirol} rolündeki yetkililerimizi beklemen yeterlidir.'
                              )}
                            />
                          </div>
                        </div>

                        <div className="w-12 h-12 rounded-lg bg-[#242429] border border-white/[0.08] shrink-0 hidden sm:flex items-center justify-center text-sm">
                          🌄
                        </div>
                      </div>

                      <div className="border-t border-white/[0.06]" />

                      <div className="space-y-1 text-[11px] text-zinc-300">
                        <div>
                          • <strong className="text-zinc-200">Kullanıcı ID:</strong>{' '}
                          <span className="font-mono bg-[#111113] border border-white/[0.06] px-1.5 py-0.5 rounded text-[10px]">
                            {viewerId}
                          </span>
                        </div>
                        <div>
                          • <strong className="text-zinc-200">Hesap Tarihi:</strong>{' '}
                          <span className="font-mono bg-[#111113] border border-white/[0.06] px-1.5 py-0.5 rounded text-[10px]">
                            05 Eylül 2026 18:17
                          </span>
                        </div>
                        <div>
                          • <strong className="text-zinc-200">Güvenilirlik:</strong>{' '}
                          <span className="font-mono bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded text-[10px]">
                            Güvenilir
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-white/[0.06]" />

                      <div className="flex flex-wrap gap-2">
                        {settings.genderMode ? (
                          <>
                            <button
                              type="button"
                              className="px-3.5 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
                            >
                              <span>♂️</span>
                              <span>Erkek Kayıt</span>
                            </button>
                            <button
                              type="button"
                              className="px-3.5 py-1.5 rounded-lg bg-[#DA373C] hover:bg-[#BA2D32] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
                            >
                              <span>♀️</span>
                              <span>Kız Kayıt</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="px-3.5 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
                          >
                            <span>👤</span>
                            <span>Kayıt Et</span>
                          </button>
                        )}
                      </div>

                      <div className="pt-2 border-t border-white/[0.06] text-[10px] text-zinc-500">
                        {parsePreviewText(settings.welcomeFooter || 'Midnight Kayıt Sistemi')}
                      </div>
                    </div>
                  </div>
                )}

                {/* PREVIEW 2: Kayıt Yanıtı */}
                {previewTab === 'success' && (
                  <div className="space-y-2 animate-fadeIn">
                    <div className="text-[11px] text-zinc-500 italic">
                      ↳ Mesajı görmek için tıkla
                    </div>

                    <div className="rounded-xl bg-[#1c1d22] border border-white/[0.08] p-3.5 space-y-3 relative overflow-hidden">
                      <div
                        className="absolute top-0 left-0 right-0 h-1"
                        style={{ backgroundColor: settings.successColor || '#10B981' }}
                      />

                      <div className="inline-flex items-center px-2 py-0.5 rounded text-[9px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                        COMPONENTS V2 • YANIT KARTI
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white">
                            {parsePreviewText(settings.successTitle || 'Kayıt Yapıldı!')}
                          </div>

                          <div className="space-y-1 text-[11px] text-zinc-300">
                            <div>
                              • <strong className="text-zinc-200">Kayıt Edilen:</strong>{' '}
                              <span className="text-[#8ea1e1] bg-[#5865F2]/15 px-1.5 py-0.5 rounded font-mono text-[10px]">
                                @{viewerName}
                              </span>
                            </div>
                            <div>
                              • <strong className="text-zinc-200">Kayıt Eden:</strong>{' '}
                              <span className="text-[#8ea1e1] bg-[#5865F2]/15 px-1.5 py-0.5 rounded font-mono text-[10px]">
                                @{viewerName}
                              </span>
                            </div>
                            <div>
                              • <strong className="text-zinc-200">Verilen Roller:</strong>{' '}
                              <span className="text-[#8ea1e1] bg-[#5865F2]/15 px-1.5 py-0.5 rounded font-mono text-[10px]">
                                @{selectedMaleRole?.name || selectedRegisteredRole?.name || 'Anomali XY'}
                              </span>
                            </div>
                            <div>
                              • <strong className="text-zinc-200">Yeni İsim:</strong>{' '}
                              <span className="bg-[#111113] border border-white/[0.06] px-1.5 py-0.5 rounded font-mono text-[10px]">
                                Alp
                              </span>
                            </div>
                            <div>
                              • <strong className="text-zinc-200">Kayıt Türü:</strong>{' '}
                              <span className="bg-[#111113] border border-white/[0.06] px-1.5 py-0.5 rounded font-mono text-[10px]">
                                {settings.genderMode ? 'Erkek' : 'Normal'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="w-11 h-11 rounded-lg bg-[#242429] border border-white/[0.08] shrink-0 hidden sm:flex items-center justify-center text-sm">
                          🐱
                        </div>
                      </div>

                      <div className="border-t border-white/[0.06]" />

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg bg-[#242429] hover:bg-[#2c2c32] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors border border-white/[0.08]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>İsim Değiştir</span>
                        </button>
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg bg-[#DA373C] hover:bg-[#BA2D32] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Kayıtsız Ver</span>
                        </button>
                      </div>

                      <div className="pt-2 border-t border-white/[0.06] text-[10px] text-zinc-500">
                        {viewerName} • Erkek kayıt sayın: 16
                      </div>
                    </div>
                  </div>
                )}

                {/* PREVIEW 3: Sohbet Duyurusu */}
                {previewTab === 'chat' && (
                  <div className="space-y-2 animate-fadeIn">
                    <div className="rounded-xl bg-[#1c1d22] border border-white/[0.08] p-3.5 space-y-3 relative overflow-hidden">
                      <div
                        className="absolute top-0 left-0 right-0 h-1"
                        style={{ backgroundColor: settings.chatWelcomeColor || '#8B5CF6' }}
                      />

                      <div className="inline-flex items-center px-2 py-0.5 rounded text-[9px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                        COMPONENTS V2 • DUYURU KARTI
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white">
                            {parsePreviewText(settings.chatWelcomeTitle || 'Kayıt Yapıldı!')}
                          </div>

                          <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
                            <DiscordMarkdown
                              text={parsePreviewText(
                                settings.chatWelcomeText ||
                                  '{kullanıcı} aramıza {roller} rolleriyle katıldı.\n\n• **Kaydı Gerçekleştiren Yetkili:** {yetkili}\n• **Aramıza Hoş Geldin:** {kullanıcı}'
                              )}
                            />
                          </div>
                        </div>

                        <div className="w-11 h-11 rounded-lg bg-[#242429] border border-white/[0.08] shrink-0 hidden sm:flex items-center justify-center text-sm">
                          🐱
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/[0.06] text-[10px] text-zinc-500">
                        {parsePreviewText(settings.chatWelcomeFooter || 'Midnight Kayıt Sistemi')}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Kayıt Kanalı:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {selectedRegisterChannel ? `#${selectedRegisterChannel.name}` : 'Kanal Seçilmedi'}
                  </strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[10px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    Components V2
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
