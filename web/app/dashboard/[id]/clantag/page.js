'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import DiscordMarkdown from '@/components/DiscordMarkdown';
import {
  Hash,
  Check,
  Copy,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import SaveBar from '@/components/dashboard/SaveBar';
import { useSettingsForm } from '@/components/dashboard/useSettingsForm';
import { usePanel } from '@/components/dashboard/PanelProvider';

const VARIABLES_LIST = [
  { key: '<kullanıcı>', desc: 'Kullanıcıyı etiketler (@Kullanıcı)' },
  { key: '{kullanıcıadı}', desc: 'Kullanıcının kullanıcı adı' },
  { key: '{sunucuadı}', desc: 'Sunucunun tam ismi' },
];

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-zinc-300 mb-1.5';

export default function ClanTagSystemPage() {
  const params = useParams();
  const guildId = params?.id;

  const [user, setUser] = useState(null);
  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const { failLoad } = usePanel();
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [sectionTab, setSectionTab] = useState('general'); // 'general' | 'messages'
  const [previewTab, setPreviewTab] = useState('add'); // 'add' | 'remove'
  const [copiedVar, setCopiedVar] = useState(null);

  const [settings, setSettings] = useState({
    enabled: false,
    roleId: '',
    logChannelId: '',
    tagText: '',
    checkClanTag: true,
    checkNameTag: false,
    messageType: 'CONTAINER', // 'CONTAINER' | 'EMBED'
    addMessageTitle: '🎗️ Sunucu Etiketi Alındı!',
    addMessageDesc: '<kullanıcı> sunucu etiketimizi profiline eklediği için yetkilendirildi.',
    removeMessageTitle: '🎗️ Sunucu Etiketi Çıkarıldı',
    removeMessageDesc: '<kullanıcı> sunucu etiketini profilinden çıkardığı için yetkileri alındı.',
  });

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        const authRes = await fetch('/api/auth/me');
        const authData = await authRes.json().catch(() => ({}));
        if (authData?.user) setUser(authData.user);

        const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
        const detailsData = await detailsRes.json();
        setGuildDetails(detailsData);

        const tagRes = await fetch(`/api/guilds/${guildId}/clantag`);
        const tagData = await tagRes.json();
        if (!tagRes.ok) {
          failLoad(tagData.error);
          return;
        }
        if (tagData.settings) {
          setSettings(tagData.settings);
        }
      } catch (err) {
        console.error('Klan tag verisi yüklenemedi:', err);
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
      const res = await fetch(`/api/guilds/${guildId}/clantag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSettings(data.settings);
        form.markSaved();
        setSaveStatus({ type: data.warning ? 'warning' : 'success', message: data.warning || 'Klan tag ayarları kaydedildi.' });
        notifyModuleStatus('clantag', settings.enabled);
      } else {
        setSaveStatus({ type: 'error', message: data.error || 'Kaydedilirken bir hata oluştu.' });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', message: 'Bağlantı hatası: ' + err.message });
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

  const selectedRole = guildDetails?.roles?.find((r) => r.id === settings.roleId);
  const selectedLogChannel = guildDetails?.textChannels?.find((c) => c.id === settings.logChannelId);

  const viewerName = user?.global_name || user?.username || 'Kullanıcı';
  const viewerId = user?.id || '100000000000000000';

  const parsePreview = (text) => {
    if (!text) return '';
    const gName = guildDetails?.guild?.name || 'Sunucumuz';
    return text
      .replace(/<kullanıcı>/gi, `@${viewerName}`)
      .replace(/{kullanıcı}/gi, `@${viewerName}`)
      .replace(/{kullanıcıadı}/gi, viewerName)
      .replace(/{sunucuadı}/gi, gName)
      .replace(/<sunucuadı>/gi, gName);
  };

  const messageBlocks = [
    {
      tab: 'add',
      dotClass: 'bg-emerald-400',
      heading: 'Tag Alındığında',
      titleKey: 'addMessageTitle',
      titlePlaceholder: '🎗️ Sunucu Etiketi Alındı!',
      descKey: 'addMessageDesc',
    },
    {
      tab: 'remove',
      dotClass: 'bg-rose-400',
      heading: 'Tag Çıkarıldığında',
      titleKey: 'removeMessageTitle',
      titlePlaceholder: '🎗️ Sunucu Etiketi Çıkarıldı',
      descKey: 'removeMessageDesc',
    },
  ];

  const activeTitle =
    previewTab === 'add'
      ? settings.addMessageTitle || '🎗️ Sunucu Etiketi Alındı!'
      : settings.removeMessageTitle || '🎗️ Sunucu Etiketi Çıkarıldı';

  const activeDesc =
    previewTab === 'add'
      ? settings.addMessageDesc || '<kullanıcı> sunucu etiketimizi profiline eklediği için yetkilendirildi.'
      : settings.removeMessageDesc || '<kullanıcı> sunucu etiketini profilinden çıkardığı için yetkileri alındı.';

  const accentHex = previewTab === 'add' ? '#2ECC71' : '#E74C3C';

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
          <span className="text-xs font-medium text-zinc-200">Klan Tag Sistemi</span>
          <ToggleSwitch label="Klan Tag Sistemi"
            enabled={settings.enabled}
            onClick={() => updateSetting('enabled', !settings.enabled)}
          />
        </div>

      </div>

      <SaveBar
        dirty={form.dirty}
        saving={saving}
        onSave={handleSave}
        onReset={form.reset}
        status={saveStatus}
      />

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pulse">
          <div className="lg:col-span-7 h-[420px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[360px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Configuration Studio (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                KLAN TAG YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'general', label: 'Genel & Kontrol' },
                  { id: 'messages', label: 'Log Mesajları' },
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
              {/* TAB 1: Genel & Kontrol */}
              {sectionTab === 'general' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="clantag-alan-1" className={LABEL_CLASS}>Verilecek / Alınacak Rol *</label>
                      <select id="clantag-alan-1"
                        value={settings.roleId || ''}
                        onChange={(e) => updateSetting('roleId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Bir rol seçin...</option>
                        {guildDetails?.roles?.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[12px] text-zinc-500 mt-1">
                        Etiketi alan üyeye verilir, çıkarandan geri alınır.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="clantag-alan-2" className={LABEL_CLASS}>Log Bildirim Kanalı (İsteğe Bağlı)</label>
                      <select id="clantag-alan-2"
                        value={settings.logChannelId || ''}
                        onChange={(e) => updateSetting('logChannelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Kanal seçilmedi (Log gönderilmez)</option>
                        {guildDetails?.textChannels?.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            #{ch.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[12px] text-zinc-500 mt-1">
                        Tag alan ve bırakan üyelerin duyurusu buraya gider.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div className="space-y-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 block">
                      Etiket Kontrol Yöntemleri
                    </span>

                    {/* Discord Klan Etiketi */}
                    <div
                      onClick={() => updateSetting('checkClanTag', !settings.checkClanTag)}
                      className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] flex items-center justify-between gap-4 transition-colors cursor-pointer select-none"
                    >
                      <div>
                        <div className="text-xs font-medium text-zinc-100 flex items-center gap-2">
                          <span>Discord Klan Etiketi (Guild Identity)</span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-mono">
                            Önerilen
                          </span>
                        </div>
                        <p className="text-[12px] text-zinc-500 mt-0.5">
                          Kullanıcının profilinde bu sunucunun birincil klan rozeti aktif olduğunda algılar.
                        </p>
                      </div>
                      <ToggleSwitch label="Discord Klan Etiketi"
                        enabled={settings.checkClanTag}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateSetting('checkClanTag', !settings.checkClanTag);
                        }}
                      />
                    </div>

                    {/* İsim / Sembol Tagı */}
                    <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] space-y-3">
                      <div
                        onClick={() => updateSetting('checkNameTag', !settings.checkNameTag)}
                        className="flex items-center justify-between gap-4 cursor-pointer select-none"
                      >
                        <div>
                          <div className="text-xs font-medium text-zinc-100">
                            İsim / Sembol Tagı (Metin Tagı)
                          </div>
                          <p className="text-[12px] text-zinc-500 mt-0.5">
                            Kullanıcı adında veya takma adında belirlenen sembolü arar.
                          </p>
                        </div>
                        <ToggleSwitch label="İsim / Sembol Tagı"
                          enabled={settings.checkNameTag}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateSetting('checkNameTag', !settings.checkNameTag);
                          }}
                        />
                      </div>

                      {settings.checkNameTag && (
                        <div className="pt-3 border-t border-white/[0.06]">
                          <label htmlFor="clantag-alan-3" className={LABEL_CLASS}>Aranacak Tag Metni / Sembolü *</label>
                          <input id="clantag-alan-3"
                            type="text"
                            value={settings.tagText || ''}
                            onChange={(e) => updateSetting('tagText', e.target.value)}
                            placeholder="Örn: ⚡ veya | veya TAG"
                            className={`${INPUT_CLASS} font-mono bg-[#111113]`}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Log Mesajları */}
              {sectionTab === 'messages' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-zinc-300">Log Mesaj Formatı</span>
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#161618] border border-white/[0.06] text-xs font-medium">
                      {[
                        { id: 'CONTAINER', label: 'Components V2 Kutu' },
                        { id: 'EMBED', label: 'Zengin Embed' },
                      ].map((fmt) => (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => updateSetting('messageType', fmt.id)}
                          className={`px-3 py-1 rounded-lg transition-colors ${
                            settings.messageType === fmt.id
                              ? 'bg-[#242429] text-white border border-white/[0.08]'
                              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                          }`}
                        >
                          {fmt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 block mb-1.5">
                      Kullanılabilir Değişkenler (Tıklayarak Kopyala)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {VARIABLES_LIST.map((v) => (
                        <button
                          key={v.key}
                          type="button"
                          onClick={() => copyVariable(v.key)}
                          title={v.desc}
                          className="px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.06] hover:border-white/[0.14] text-zinc-300 hover:text-white text-[12px] font-mono flex items-center gap-1.5 transition-colors"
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {messageBlocks.map((block) => (
                      <div
                        key={block.tab}
                        className="space-y-3 p-3.5 rounded-xl bg-[#161618] border border-white/[0.06]"
                      >
                        <div className="text-xs font-medium text-zinc-200 flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${block.dotClass}`} />
                          <span>{block.heading}</span>
                        </div>
                        <div>
                          <label htmlFor={`clantag-alan-4-${block.tab}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                            Başlık
                          </label>
                          <input id={`clantag-alan-4-${block.tab}`}
                            type="text"
                            value={settings[block.titleKey] || ''}
                            onFocus={() => setPreviewTab(block.tab)}
                            onChange={(e) => updateSetting(block.titleKey, e.target.value)}
                            placeholder={block.titlePlaceholder}
                            className="w-full px-3 py-2 rounded-xl bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
                          />
                        </div>
                        <div>
                          <label htmlFor={`clantag-alan-5-${block.tab}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                            Açıklama
                          </label>
                          <textarea id={`clantag-alan-5-${block.tab}`}
                            rows={3}
                            value={settings[block.descKey] || ''}
                            onFocus={() => setPreviewTab(block.tab)}
                            onChange={(e) => updateSetting(block.descKey, e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors font-mono"
                          />
                        </div>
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
              <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                CANLI ÖNİZLEME
              </span>
              <span className="inline-flex items-center gap-1 text-[12px] font-mono text-zinc-400 bg-[#111113] border border-white/[0.08] px-2 py-0.5 rounded-md">
                <Hash className="w-3 h-3 text-zinc-500" />
                {selectedLogChannel ? selectedLogChannel.name : 'tag-log'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              {/* Preview Tab Switcher */}
              <div className="grid grid-cols-2 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setPreviewTab('add')}
                  className={`py-1.5 px-2 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                    previewTab === 'add'
                      ? 'bg-[#242429] text-white border border-white/[0.08]'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>Tag Alındı</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('remove')}
                  className={`py-1.5 px-2 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                    previewTab === 'remove'
                      ? 'bg-[#242429] text-white border border-white/[0.08]'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-400" />
                  <span>Tag Çıkarıldı</span>
                </button>
              </div>

              {/* Discord Chat Box */}
              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                {/* Bot Header */}
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white font-semibold text-xs">
                    M
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white">Midnight Bot</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[10px] font-bold uppercase tracking-wider">
                      BOT
                    </span>
                    <span className="text-[11px] text-zinc-500 ml-1">Bugün 16:20</span>
                  </div>
                </div>

                {/* CONTAINER / EMBED PREVIEW */}
                {settings.messageType === 'CONTAINER' ? (
                  <div className="rounded-xl bg-[#1c1d22] border border-white/[0.08] p-3.5 space-y-3 relative overflow-hidden animate-fadeIn">
                    <div
                      className="absolute top-0 left-0 right-0 h-1"
                      style={{ backgroundColor: accentHex }}
                    />

                    <div className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                      COMPONENTS V2 • CONTAINER
                    </div>

                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-white">
                        {parsePreview(activeTitle)}
                      </div>
                      <div className="text-xs text-zinc-300 leading-relaxed pt-0.5 whitespace-pre-wrap">
                        <DiscordMarkdown text={parsePreview(activeDesc)} />
                      </div>
                    </div>

                    <div className="border-t border-white/[0.06]" />

                    <div className="space-y-1 text-[12px] text-zinc-300">
                      <div>
                        • <strong className="text-zinc-200">Kullanıcı:</strong>{' '}
                        <span className="text-[#8ea1e1] bg-[#5865F2]/15 px-1.5 py-0.5 rounded font-mono text-[11px]">
                          @{viewerName}
                        </span>{' '}
                        <span className="text-zinc-500 font-mono text-[11px]">({viewerId})</span>
                      </div>
                      <div>
                        •{' '}
                        <strong className="text-zinc-200">
                          {previewTab === 'add' ? 'Verilen Rol:' : 'Alınan Rol:'}
                        </strong>{' '}
                        <span className="text-[#8ea1e1] bg-[#5865F2]/15 px-1.5 py-0.5 rounded font-mono text-[11px]">
                          @{selectedRole?.name || 'Ekip'}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/[0.06] text-[11px] text-zinc-500">
                      Kullanıcı ID: {viewerId}
                    </div>
                  </div>
                ) : (
                  <div
                    className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 p-3.5 space-y-2 animate-fadeIn"
                    style={{ borderLeftColor: accentHex }}
                  >
                    <div className="text-[11px] font-medium text-zinc-400">🎗️ Sunucu Etiketi</div>
                    <div className="text-xs font-semibold text-white">
                      {parsePreview(activeTitle)}
                    </div>
                    <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
                      <DiscordMarkdown text={parsePreview(activeDesc)} />
                    </div>
                    <div className="border-t border-white/[0.06] pt-2 text-[12px] text-zinc-300">
                      <strong className="text-zinc-200">
                        {previewTab === 'add' ? 'Verilen Rol:' : 'Alınan Rol:'}
                      </strong>{' '}
                      <span className="text-[#8ea1e1] bg-[#5865F2]/15 px-1.5 py-0.5 rounded font-mono text-[11px]">
                        @{selectedRole?.name || 'Ekip'}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 pt-1">
                      Kullanıcı ID: {viewerId}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[12px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Hedef Rol:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {selectedRole ? `@${selectedRole.name}` : 'Rol Seçilmedi'}
                  </strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    {settings.messageType === 'CONTAINER' ? 'Components V2' : 'Embed'}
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
