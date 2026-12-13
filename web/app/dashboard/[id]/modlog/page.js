'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Save,
  CheckCircle2,
  XCircle,
  Hash,
  RefreshCw,
} from 'lucide-react';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-zinc-300 mb-1.5';

const EVENT_GROUPS = [
  {
    title: 'Mesaj Olayları',
    items: [
      { key: 'logMessageDelete', title: 'Mesaj Silindi', desc: 'Silinen mesaj içeriği ve sahibi', sim: 'msg_delete' },
      { key: 'logMessageEdit', title: 'Mesaj Düzenlendi', desc: 'Eski ve yeni mesaj karşılaştırması', sim: 'msg_edit' },
    ],
  },
  {
    title: 'Üye & Kullanıcı Olayları',
    items: [
      { key: 'logMemberJoin', title: 'Üye Katıldı', desc: 'Hesap açılış tarihi ve ID', sim: null },
      { key: 'logMemberLeave', title: 'Üye Ayrıldı', desc: 'Ayrılan üye ve kalan sayısı', sim: null },
      { key: 'logMemberUpdate', title: 'Üye Güncellendi', desc: 'Rol, takma ad ve Timeout', sim: 'role_update' },
    ],
  },
  {
    title: 'Sunucu, Moderasyon & Ses',
    items: [
      { key: 'logRoleEvents', title: 'Rol Olayları', desc: 'Rol oluşturma, silme ve izin değişimleri', sim: 'role_update' },
      { key: 'logChannelEvents', title: 'Kanal Olayları', desc: 'Kanal açma, silme, yavaş mod ve konu', sim: null },
      { key: 'logVoiceEvents', title: 'Ses Kanalı Hareketleri', desc: 'Sese katılma, ayrılma ve oda değiştirme', sim: 'voice_join' },
      { key: 'logModEvents', title: 'Yasaklama (Ban / Unban)', desc: 'Üye banlama ve yasak kaldırma', sim: 'ban_add' },
      { key: 'logEmojiEvents', title: 'Emoji & Çıkartma Olayları', desc: 'Özel sunucu emojisi ekleme ve silme', sim: null },
    ],
  },
];

const ALL_EVENT_KEYS = EVENT_GROUPS.flatMap((g) => g.items.map((item) => item.key));

const PREVIEW_TABS = [
  { id: 'msg_delete', label: 'Silindi', color: '#E67E22', title: '🗑️ Mesaj Silindi!', subtitle: '>> Bir mesaj silindi!' },
  { id: 'msg_edit', label: 'Düzenlendi', color: '#F1C40F', title: '✏️ Mesaj Düzenlendi!', subtitle: '>> Bir mesaj düzenlendi!' },
  { id: 'role_update', label: 'Rol', color: '#3498DB', title: '🛡️ Roller Güncellendi!', subtitle: '>> Üye rolleri güncellendi!' },
  { id: 'voice_join', label: 'Ses', color: '#2ECC71', title: '🔊 Sese Katıldı!', subtitle: '>> Üye ses kanalına katıldı!' },
  { id: 'ban_add', label: 'Yasak', color: '#E74C3C', title: '🔨 Üye Yasaklandı!', subtitle: '>> Bir üye sunucudan yasaklandı!' },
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

export default function ModLogPage() {
  const params = useParams();
  const guildId = params?.id;

  const [user, setUser] = useState(null);
  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [sectionTab, setSectionTab] = useState('general'); // 'general' | 'events'
  const [previewTab, setPreviewTab] = useState('msg_delete');

  const [settings, setSettings] = useState({
    id: guildId,
    enabled: false,
    channelId: '',
    messageType: 'CONTAINER', // 'CONTAINER' | 'EMBED'

    logMessageDelete: true,
    logMessageEdit: true,
    logMemberJoin: true,
    logMemberLeave: true,
    logMemberUpdate: true,
    logRoleEvents: true,
    logChannelEvents: true,
    logVoiceEvents: true,
    logModEvents: true,
    logEmojiEvents: false,

    ignoredChannels: '',
    ignoreBots: true,
  });

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        const authRes = await fetch('/api/auth/me');
        if (authRes.ok) {
          const authData = await authRes.json().catch(() => ({}));
          if (authData?.user) setUser(authData.user);
        }

        const gRes = await fetch(`/api/guilds/${guildId}/details`);
        if (gRes.ok) {
          const gData = await gRes.json();
          setGuildDetails(gData);
        }

        const mRes = await fetch(`/api/guilds/${guildId}/modlog`);
        if (mRes.ok) {
          const mData = await mRes.json();
          if (mData.settings) {
            setSettings(mData.settings);
          }
        }
      } catch (err) {
        console.error('ModLog veri yükleme hatası:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [guildId]);

  const handleSave = async () => {
    if (!guildId) return;
    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/modlog`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ayarlar kaydedilemedi');
      setSaveStatus('success');
      notifyModuleStatus('modlog', settings.enabled);
      setTimeout(() => setSaveStatus(null), 3500);
    } catch (err) {
      console.error('Kayıt hatası:', err);
      setSaveStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const selectedChannel = guildDetails?.textChannels?.find((c) => c.id === settings.channelId);
  const activeEventCount = ALL_EVENT_KEYS.filter((k) => Boolean(settings[k])).length;

  const toggleSetting = (key, sim) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
    if (sim) setPreviewTab(sim);
  };

  const setAllEvents = (value) => {
    setSettings((prev) => {
      const next = { ...prev };
      ALL_EVENT_KEYS.forEach((k) => {
        next[k] = value;
      });
      return next;
    });
  };

  const activePreviewMeta =
    PREVIEW_TABS.find((t) => t.id === previewTab) || PREVIEW_TABS[0];

  const isContainer = settings.messageType === 'CONTAINER';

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
            <span className="text-xs font-medium text-zinc-200">Mod-Log Sistemi</span>
            <ToggleSwitch
              enabled={settings.enabled}
              onClick={() => toggleSetting('enabled')}
            />
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-[11px] font-mono text-zinc-400">
            <span className="text-zinc-200 font-semibold">{activeEventCount}</span>/10 olay aktif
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

      {/* Save Toast */}
      {saveStatus && (
        <div
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium border animate-fadeIn ${
            saveStatus === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {saveStatus === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>
            {saveStatus === 'success'
              ? 'Mod-Log ayarları başarıyla kaydedildi!'
              : 'Ayarlar kaydedilirken bir hata oluştu.'}
          </span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pulse">
          <div className="lg:col-span-7 h-[440px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[360px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Configuration Studio (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                MOD-LOG YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'general', label: 'Genel & Filtreler' },
                  { id: 'events', label: `Olaylar (${activeEventCount}/10)` },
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
              {/* TAB 1: Genel & Filtreler */}
              {sectionTab === 'general' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Log Bildirim Kanalı *</label>
                      <select
                        value={settings.channelId || ''}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, channelId: e.target.value }))
                        }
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
                        Botun bu kanala mesaj gönderme yetkisi olmalıdır.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Mesaj Formatı</label>
                      <div className="grid grid-cols-2 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.08] text-xs font-medium">
                        {[
                          { id: 'CONTAINER', label: 'Components V2' },
                          { id: 'EMBED', label: 'Zengin Embed' },
                        ].map((fmt) => (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({ ...prev, messageType: fmt.id }))
                            }
                            className={`py-1.5 px-2 rounded-lg transition-colors ${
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
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div
                    onClick={() => toggleSetting('ignoreBots')}
                    className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] flex items-center justify-between gap-4 cursor-pointer select-none transition-colors"
                  >
                    <div>
                      <div className="text-xs font-medium text-zinc-100">
                        Bot Eylemlerini Yoksay
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Botların mesaj silmelerini veya hareketlerini loglamaz (log kirliliğini önler).
                      </p>
                    </div>
                    <ToggleSwitch
                      enabled={settings.ignoreBots}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSetting('ignoreBots');
                      }}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Yoksayılacak Metin Kanalları (İsteğe Bağlı)
                    </label>
                    <input
                      type="text"
                      value={settings.ignoredChannels || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, ignoredChannels: e.target.value }))
                      }
                      placeholder="Kanal ID'lerini virgülle ayırın (örn: 12345678, 87654321)"
                      className={`${INPUT_CLASS} font-mono`}
                    />
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Bu kanallarda silinen veya düzenlenen mesajlar için log üretilmez.
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 2: Olaylar */}
              {sectionTab === 'events' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-zinc-500">
                      Loglanmasını istediğiniz sunucu olaylarını açıp kapatın.
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setAllEvents(true)}
                        className="px-2.5 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-300 transition-colors"
                      >
                        Tümünü Aç
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllEvents(false)}
                        className="px-2.5 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-400 transition-colors"
                      >
                        Tümünü Kapat
                      </button>
                    </div>
                  </div>

                  {EVENT_GROUPS.map((group, gIdx) => (
                    <div
                      key={group.title}
                      className={`space-y-2.5 ${gIdx > 0 ? 'pt-3 border-t border-white/[0.06]' : ''}`}
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 block">
                        {group.title}
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {group.items.map((ev) => {
                          const checked = Boolean(settings[ev.key]);
                          return (
                            <div
                              key={ev.key}
                              onClick={() => toggleSetting(ev.key, ev.sim)}
                              className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] hover:border-white/[0.14] flex items-center justify-between gap-3 cursor-pointer select-none transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-zinc-100 truncate">
                                  {ev.title}
                                </div>
                                <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                                  {ev.desc}
                                </div>
                              </div>
                              <ToggleSwitch
                                enabled={checked}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSetting(ev.key, ev.sim);
                                }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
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
                {selectedChannel?.name || 'mod-log'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              {/* 5 Sample Event Switcher */}
              <div className="flex overflow-x-auto sm:grid sm:grid-cols-5 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-[11px] font-medium subtle-scroll">
                {PREVIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewTab(tab.id)}
                    className={`py-1.5 px-2.5 sm:px-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 sm:truncate ${
                      previewTab === tab.id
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
                    <span className="text-[10px] text-zinc-500 ml-1">Bugün 14:30</span>
                  </div>
                </div>

                {/* Log Card Preview */}
                <div
                  className={`rounded-xl bg-[#1c1d22] border border-white/[0.08] p-3.5 space-y-2.5 relative overflow-hidden ${
                    !isContainer ? 'border-l-4' : ''
                  }`}
                  style={
                    !isContainer
                      ? { borderLeftColor: activePreviewMeta.color }
                      : undefined
                  }
                >
                  {isContainer && (
                    <>
                      <div
                        className="absolute top-0 left-0 right-0 h-1"
                        style={{ backgroundColor: activePreviewMeta.color }}
                      />
                      <div className="inline-flex items-center px-2 py-0.5 rounded text-[9px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                        COMPONENTS V2 • LOG
                      </div>
                    </>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs font-semibold text-white">
                        {activePreviewMeta.title}
                      </div>
                      <div className="text-[11px] font-medium text-zinc-400">
                        {activePreviewMeta.subtitle}
                      </div>
                    </div>

                    {(previewTab === 'voice_join' ||
                      previewTab === 'role_update' ||
                      previewTab === 'ban_add') && (
                      <div className="w-9 h-9 rounded-full bg-[#242429] border border-white/[0.08] shrink-0 hidden sm:flex items-center justify-center text-xs font-semibold text-zinc-300">
                        U
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] text-zinc-300 space-y-1.5 leading-relaxed">
                    {previewTab === 'msg_delete' && (
                      <>
                        <div>
                          <strong className="text-zinc-200">Yazan:</strong>{' '}
                          <span className="bg-[#5865F2]/15 text-[#8ea1e1] px-1.5 py-0.5 rounded font-mono text-[10px]">
                            @{user?.global_name || user?.username || 'Kullanıcı'}
                          </span>{' '}
                          <span className="text-zinc-500 font-mono text-[10px]">({user?.id || '100000000000000000'})</span>
                        </div>
                        <div>
                          <strong className="text-zinc-200">Silen Yetkili:</strong>{' '}
                          <span className="bg-[#5865F2]/15 text-[#8ea1e1] px-1.5 py-0.5 rounded font-mono text-[10px]">
                            @{user?.global_name || user?.username || 'Yetkili'}
                          </span>
                        </div>
                        <div>
                          <strong className="text-zinc-200">Kanal:</strong>{' '}
                          <span className="text-zinc-200 font-mono">#sohbet</span>
                        </div>
                        <div className="pt-1">
                          <div className="pl-2.5 border-l-2 border-zinc-600 text-zinc-300 bg-[#111113] py-1.5 pr-2 rounded-r text-[11px]">
                            Örnek silinen mesaj içeriği burada görünür.
                          </div>
                        </div>
                      </>
                    )}

                    {previewTab === 'msg_edit' && (
                      <>
                        <div>
                          <strong className="text-zinc-200">Yazan:</strong>{' '}
                          <span className="bg-[#5865F2]/15 text-[#8ea1e1] px-1.5 py-0.5 rounded font-mono text-[10px]">
                            @{user?.global_name || user?.username || 'Kullanıcı'}
                          </span>{' '}
                          <span className="text-zinc-500 font-mono text-[10px]">• #sohbet</span>
                        </div>
                        <div className="space-y-1 pt-1">
                          <div className="pl-2.5 border-l-2 border-amber-500/70 text-zinc-400 bg-[#111113] py-1 pr-2 rounded-r line-through">
                            Toplantı bugün saat 20:00&apos;de
                          </div>
                          <div className="pl-2.5 border-l-2 border-emerald-500 text-zinc-200 bg-[#111113] py-1 pr-2 rounded-r">
                            Toplantı bugün saat 21:00&apos;de yapılacak!
                          </div>
                        </div>
                      </>
                    )}

                    {previewTab === 'role_update' && (
                      <>
                        <div>
                          <strong className="text-zinc-200">Kullanıcı:</strong>{' '}
                          <span className="bg-[#5865F2]/15 text-[#8ea1e1] px-1.5 py-0.5 rounded font-mono text-[10px]">
                            @{user?.global_name || user?.username || 'Kullanıcı'}
                          </span>
                        </div>
                        <div>
                          <strong className="text-zinc-200">Eklenen Rol:</strong>{' '}
                          <span className="bg-emerald-500/15 text-emerald-300 px-1.5 py-0.5 rounded font-mono text-[10px]">
                            @Yönetici
                          </span>
                        </div>
                      </>
                    )}

                    {previewTab === 'voice_join' && (
                      <>
                        <div>
                          <strong className="text-zinc-200">Kullanıcı:</strong>{' '}
                          <span className="bg-[#5865F2]/15 text-[#8ea1e1] px-1.5 py-0.5 rounded font-mono text-[10px]">
                            @{user?.global_name || user?.username || 'Kullanıcı'}
                          </span>
                        </div>
                        <div>
                          <strong className="text-zinc-200">Kanal:</strong>{' '}
                          <span className="text-zinc-200 font-mono">#Sohbet Odası 1</span>
                        </div>
                      </>
                    )}

                    {previewTab === 'ban_add' && (
                      <>
                        <div>
                          <strong className="text-zinc-200">Kullanıcı:</strong>{' '}
                          <span className="bg-rose-500/15 text-rose-300 px-1.5 py-0.5 rounded font-mono text-[10px]">
                            @ZararlıHesap
                          </span>
                        </div>
                        <div>
                          <strong className="text-zinc-200">Yasaklayan:</strong>{' '}
                          <span className="bg-[#5865F2]/15 text-[#8ea1e1] px-1.5 py-0.5 rounded font-mono text-[10px]">
                            @{user?.global_name || user?.username || 'Yetkili'}
                          </span>
                        </div>
                        <div>
                          <strong className="text-zinc-200">Sebep:</strong> Reklam & Zararlı İçerik
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-2 border-t border-white/[0.06] text-[10px] text-zinc-500">
                    bugün saat 11:40
                  </div>
                </div>
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Kanal:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {selectedChannel ? `#${selectedChannel.name}` : 'Seçilmedi'}
                  </strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[10px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    {isContainer ? 'Components V2' : 'Embed'}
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
