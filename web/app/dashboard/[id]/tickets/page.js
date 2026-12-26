'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  RefreshCw,
  CheckCircle2,
  Plus,
  Trash2,
  Hash,
  Send,
  ChevronDown,
  FileText,
  Lock,
  Headphones,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import SaveBar from '@/components/dashboard/SaveBar';
import { useSettingsForm } from '@/components/dashboard/useSettingsForm';
import { usePanel } from '@/components/dashboard/PanelProvider';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const INNER_INPUT_CLASS =
  'w-full px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-zinc-300 mb-1.5';

export default function TicketDashboardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const { toast, failLoad } = usePanel();
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [sendStatus, setSendStatus] = useState(null);

  const [sectionTab, setSectionTab] = useState('general'); // 'general' | 'panel' | 'categories'
  const [simTab, setSimTab] = useState('panel'); // 'panel' | 'channel'
  const [previewCatIdx, setPreviewCatIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const [settings, setSettings] = useState({
    enabled: false,
    panelChannelId: '',
    panelMessageId: '',
    logChannelId: '',
    defaultStaffRoleId: '',
    defaultCategoryId: '',
    panelTitle: '🎫 Destek & Talep Sistemi',
    panelDescription:
      'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.\nYetkili ekibimiz en kısa sürede size yardımcı olacaktır.',
    panelColor: '#5865F2',
    messageType: 'CONTAINER',
    menuPlaceholder: '📂 Bir destek kategorisi seçin...',
    maxOpenTickets: 1,
    categories: [
      {
        id: 'genel',
        label: 'Genel Destek',
        description: 'Sunucu ve genel sorularınız için destek alın.',
        emoji: '💬',
        staffRoleId: '',
        categoryId: '',
        welcomeMessage:
          'Merhaba <kullanıcı>! Yetkili ekibimiz birazdan burada olacak. Lütfen sorunuzu detaylı bir şekilde açıklayın.',
      },
      {
        id: 'satin_alim',
        label: 'Satın Alım & Ödeme',
        description: 'Ödeme, bağış veya VIP işlemleriniz için talep açın.',
        emoji: '💳',
        staffRoleId: '',
        categoryId: '',
        welcomeMessage:
          'Merhaba <kullanıcı>! Satın alım talebiniz alındı. Lütfen işlem dekontunuzu veya detayları iletin.',
      },
      {
        id: 'yetkili_basvuru',
        label: 'Yetkili Başvurusu',
        description: 'Ekibimize katılmak için başvuru yapın.',
        emoji: '🛡️',
        staffRoleId: '',
        categoryId: '',
        welcomeMessage:
          'Merhaba <kullanıcı>! Yetkili başvuru talebiniz açıldı. Lütfen yaşınızı, deneyimlerinizi ve kendinizi tanıtın.',
      },
      {
        id: 'sikayet',
        label: 'Şikayet & Bildirim',
        description: 'Kural ihlallerini veya sorunları bildirin.',
        emoji: '⚠️',
        staffRoleId: '',
        categoryId: '',
        welcomeMessage:
          'Merhaba <kullanıcı>! Şikayet talebiniz oluşturuldu. Lütfen şikayetçi olduğunuz kişiyi ve kanıtları iletin.',
      },
    ],
  });

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
        const detailsData = await detailsRes.json();
        setGuildDetails(detailsData);

        const ticketRes = await fetch(`/api/guilds/${guildId}/tickets`);
        const ticketData = await ticketRes.json();
        if (!ticketRes.ok) {
          failLoad(ticketData.error);
          return;
        }
        if (ticketData.settings) {
          setSettings((prev) => ({
            ...prev,
            ...ticketData.settings,
            categories:
              Array.isArray(ticketData.settings.categories) && ticketData.settings.categories.length > 0
                ? ticketData.settings.categories
                : prev.categories,
          }));
        }
      } catch (err) {
        console.error('Ticket verisi yüklenirken hata:', err);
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
    setSendStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSaveStatus({ type: data.warning ? 'warning' : 'success', text: data.warning || 'Ticket ayarları kaydedildi.' });
        notifyModuleStatus('tickets', settings.enabled);
        setSettings(data.settings);
        form.markSaved();
      } else {
        setSaveStatus({ type: 'error', text: data.error || 'Kaydetme başarısız oldu.' });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', text: 'Bağlantı hatası: ' + err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSendToDiscord = async () => {
    if (!settings.panelChannelId) {
      toast('Lütfen önce panelin gönderileceği bir metin kanalı seçin.');
      return;
    }
    setSending(true);
    setSendStatus(null);
    setSaveStatus(null);
    try {
      const saveRes = await fetch(`/api/guilds/${guildId}/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!saveRes.ok) {
        const saveData = await saveRes.json().catch(() => ({}));
        setSendStatus({ type: 'error', text: saveData.error || 'Ayarlar kaydedilemediği için panel gönderilmedi.' });
        return;
      }
      form.markSaved(settings);

      const res = await fetch(`/api/guilds/${guildId}/tickets/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId: settings.panelChannelId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSendStatus({
          type: 'success',
          text: `Ticket paneli başarıyla #${guildDetails?.textChannels?.find((c) => c.id === settings.panelChannelId)?.name || 'kanala'} gönderildi!`,
        });
        form.rebase({ ...settings, panelMessageId: data.messageId });
      } else {
        setSendStatus({ type: 'error', text: data.error || 'Mesaj gönderilemedi.' });
      }
    } catch (err) {
      setSendStatus({ type: 'error', text: 'Bota ulaşılamadı: ' + err.message });
    } finally {
      setSending(false);
    }
  };

  const handleAddCategory = () => {
    if (settings.categories.length >= 25) {
      toast('Discord menüleri en fazla 25 seçenek destekler.');
      return;
    }
    const newCat = {
      id: `cat_${Date.now()}`,
      label: 'Yeni Kategori',
      description: 'Bu kategoriye ait destek talebi açın.',
      emoji: '🎫',
      staffRoleId: '',
      categoryId: '',
      welcomeMessage: 'Merhaba <kullanıcı>! Yetkili ekibimiz birazdan burada olacak.',
    };
    setSettings((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
  };

  const handleUpdateCategory = (idx, field, val) => {
    const updated = [...settings.categories];
    updated[idx] = { ...updated[idx], [field]: val };
    setSettings((prev) => ({ ...prev, categories: updated }));
  };

  const handleRemoveCategory = (idx) => {
    if (settings.categories.length <= 1) {
      toast('En az 1 destek kategorisi bulunmalıdır.');
      return;
    }
    const updated = settings.categories.filter((_, i) => i !== idx);
    setSettings((prev) => ({ ...prev, categories: updated }));
    if (previewCatIdx >= updated.length) {
      setPreviewCatIdx(Math.max(0, updated.length - 1));
    }
  };

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const roles = guildDetails?.roles || [];
  const textChannels = guildDetails?.textChannels || [];
  const categories = guildDetails?.categories || [];
  const selectedChannel = textChannels.find((c) => c.id === settings.panelChannelId);
  const activePreviewCat =
    settings.categories?.[previewCatIdx] || settings.categories?.[0] || null;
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
            <span className="text-xs font-medium text-zinc-200">Destek (Ticket) Sistemi</span>
            <ToggleSwitch label="Destek (Ticket) Sistemi"
              enabled={settings.enabled}
              onClick={() => updateSetting('enabled', !settings.enabled)}
            />
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-[12px] font-mono text-zinc-400">
            <span className="text-zinc-200 font-semibold">{settings.categories?.length || 0}</span>{' '}
            kategori •{' '}
            <span className={settings.panelMessageId ? 'text-emerald-400' : 'text-zinc-500'}>
              {settings.panelMessageId ? 'Yayında' : 'Taslak'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">

          <button
            type="button"
            onClick={handleSendToDiscord}
            disabled={sending || loading || !settings.panelChannelId}
            className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {sending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{settings.panelMessageId ? "Discord'da Güncelle" : 'Paneli Kanala Gönder'}</span>
          </button>
        </div>
      </div>

      <SaveBar
        dirty={form.dirty}
        saving={saving}
        onSave={handleSave}
        onReset={form.reset}
        status={saveStatus || sendStatus}
      />

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pulse">
          <div className="lg:col-span-7 h-[460px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[390px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Configuration Studio (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                TİCKET YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'general', label: 'Genel & Kanallar' },
                  { id: 'panel', label: 'Panel Görünümü' },
                  { id: 'categories', label: `Kategoriler (${settings.categories?.length || 0})` },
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
              {/* TAB 1: Genel & Kanallar */}
              {sectionTab === 'general' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="tickets-alan-1" className={LABEL_CLASS}>Panelin Gönderileceği Metin Kanalı *</label>
                      <select id="tickets-alan-1"
                        value={settings.panelChannelId}
                        onChange={(e) => updateSetting('panelChannelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Bir metin kanalı seçin...</option>
                        {textChannels.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            #{ch.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="tickets-alan-2" className={LABEL_CLASS}>Talep & Transkript Log Kanalı</label>
                      <select id="tickets-alan-2"
                        value={settings.logChannelId}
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
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="tickets-alan-3" className={LABEL_CLASS}>Varsayılan Yetkili Rolü</label>
                      <select id="tickets-alan-3"
                        value={settings.defaultStaffRoleId}
                        onChange={(e) => updateSetting('defaultStaffRoleId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Seçilmedi (Sadece Yöneticiler)</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[12px] text-zinc-500 mt-1">
                        Bu role sahip üyeler tüm talepleri görebilir ve yanıtlayabilir.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="tickets-alan-4" className={LABEL_CLASS}>Varsayılan Discord Kategorisi</label>
                      <select id="tickets-alan-4"
                        value={settings.defaultCategoryId}
                        onChange={(e) => updateSetting('defaultCategoryId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Kategori Yok (En üste açılır)</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            📁 {cat.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[12px] text-zinc-500 mt-1">
                        Açılan talep kanalları bu kategorinin altında oluşturulur.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                    <div>
                      <div className="text-xs font-medium text-zinc-100">
                        Kişi Başına Maksimum Açık Talep Sınırı
                      </div>
                      <p className="text-[12px] text-zinc-500 mt-0.5">
                        Bir üyenin aynı anda açık tutabileceği talep sayısı (1–5).
                      </p>
                    </div>
                    <input aria-label="Kişi başı en fazla açık ticket"
                      type="number"
                      min={1}
                      max={5}
                      value={settings.maxOpenTickets}
                      onChange={(e) =>
                        updateSetting('maxOpenTickets', Number(e.target.value) || 1)
                      }
                      className="w-20 px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 font-mono text-center outline-none"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: Panel Görünümü */}
              {sectionTab === 'panel' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="tickets-alan-5" className={LABEL_CLASS}>Mesaj Formatı</label>
                      <select id="tickets-alan-5"
                        value={settings.messageType}
                        onChange={(e) => updateSetting('messageType', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="CONTAINER">Components V2 (ContainerBuilder)</option>
                        <option value="EMBED">Standart Rich Embed</option>
                      </select>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Vurgu Rengi (Hex)</label>
                      <div className="flex items-center gap-2">
                        <input aria-label="Renk seç"
                          type="color"
                          value={settings.panelColor}
                          onChange={(e) => updateSetting('panelColor', e.target.value)}
                          className="w-9 h-9 rounded-lg bg-[#161618] border border-white/[0.08] cursor-pointer p-0.5 shrink-0"
                        />
                        <input aria-label="Renk kodu (Hex)"
                          type="text"
                          value={settings.panelColor}
                          onChange={(e) => updateSetting('panelColor', e.target.value)}
                          placeholder="#5865F2"
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="tickets-alan-6" className={LABEL_CLASS}>Panel Başlığı</label>
                    <input id="tickets-alan-6"
                      type="text"
                      value={settings.panelTitle}
                      onChange={(e) => updateSetting('panelTitle', e.target.value)}
                      className={INPUT_CLASS}
                      placeholder="🎫 Destek & Talep Sistemi"
                    />
                  </div>

                  <div>
                    <label htmlFor="tickets-alan-7" className={LABEL_CLASS}>Panel Açıklaması</label>
                    <textarea id="tickets-alan-7"
                      rows={3}
                      value={settings.panelDescription}
                      onChange={(e) => updateSetting('panelDescription', e.target.value)}
                      className={`${INPUT_CLASS} resize-none leading-relaxed`}
                      placeholder="Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz."
                    />
                  </div>

                  <div>
                    <label htmlFor="tickets-alan-8" className={LABEL_CLASS}>Açılır Menü Yer Tutucusu</label>
                    <input id="tickets-alan-8"
                      type="text"
                      value={settings.menuPlaceholder}
                      onChange={(e) => updateSetting('menuPlaceholder', e.target.value)}
                      className={INPUT_CLASS}
                      placeholder="📂 Bir destek kategorisi seçin..."
                    />
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[12px]">
                    {settings.panelMessageId ? (
                      <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Discord&apos;da yayınlandı (ID: {settings.panelMessageId.slice(0, 10)}...)
                      </span>
                    ) : (
                      <span className="text-zinc-500">Henüz Discord kanalına gönderilmedi.</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSectionTab('categories')}
                      className="text-zinc-300 hover:text-white underline underline-offset-4 transition-colors"
                    >
                      Kategorileri Düzenle →
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 3: Destek Kategorileri */}
              {sectionTab === 'categories' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-semibold text-zinc-100">
                        Destek Kategorileri ({settings.categories?.length || 0}/25)
                      </h3>
                      <p className="text-[12px] text-zinc-500 mt-0.5">
                        Menü seçeneklerini, özel yetkili rollerini ve karşılama mesajlarını ayarlayın
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="px-3 py-1.5 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Kategori Ekle</span>
                    </button>
                  </div>

                  <div className="space-y-3 max-h-[470px] overflow-y-auto subtle-scroll pr-1">
                    {settings.categories?.map((cat, idx) => (
                      <div
                        key={cat.id || idx}
                        onFocus={() => setPreviewCatIdx(idx)}
                        className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-200 flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-md bg-[#242429] border border-white/[0.08] text-zinc-300 flex items-center justify-center text-[11px] font-mono shrink-0">
                              {idx + 1}
                            </span>
                            <span className="truncate">{cat.label || `Kategori #${idx + 1}`}</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRemoveCategory(idx)}
                            className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.06] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors shrink-0"
                            title="Kategoriyi Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <div className="sm:col-span-1">
                            <label htmlFor={`tickets-alan-9-${cat.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                              Emoji
                            </label>
                            <input id={`tickets-alan-9-${cat.id || idx}`}
                              type="text"
                              value={cat.emoji || ''}
                              onChange={(e) => handleUpdateCategory(idx, 'emoji', e.target.value)}
                              className={INNER_INPUT_CLASS}
                              placeholder="💬"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label htmlFor={`tickets-alan-10-${cat.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                              Kategori Başlığı
                            </label>
                            <input id={`tickets-alan-10-${cat.id || idx}`}
                              type="text"
                              value={cat.label}
                              onChange={(e) => handleUpdateCategory(idx, 'label', e.target.value)}
                              className={INNER_INPUT_CLASS}
                              placeholder="Örn: Genel Destek"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor={`tickets-alan-11-${cat.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                            Menü Açıklaması
                          </label>
                          <input id={`tickets-alan-11-${cat.id || idx}`}
                            type="text"
                            value={cat.description || ''}
                            onChange={(e) => handleUpdateCategory(idx, 'description', e.target.value)}
                            className={INNER_INPUT_CLASS}
                            placeholder="Örn: Sunucu ve genel sorularınız için destek alın."
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label htmlFor={`tickets-alan-12-${cat.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                              Özel Yetkili Rolü
                            </label>
                            <select id={`tickets-alan-12-${cat.id || idx}`}
                              value={cat.staffRoleId || ''}
                              onChange={(e) => handleUpdateCategory(idx, 'staffRoleId', e.target.value)}
                              className={INNER_INPUT_CLASS}
                            >
                              <option value="">Varsayılan Yetkili Rolü</option>
                              {roles.map((r) => (
                                <option key={r.id} value={r.id}>
                                  @{r.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label htmlFor={`tickets-alan-13-${cat.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                              Özel Discord Kategorisi
                            </label>
                            <select id={`tickets-alan-13-${cat.id || idx}`}
                              value={cat.categoryId || ''}
                              onChange={(e) => handleUpdateCategory(idx, 'categoryId', e.target.value)}
                              className={INNER_INPUT_CLASS}
                            >
                              <option value="">Varsayılan Kategori</option>
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  📁 {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label htmlFor={`tickets-alan-14-${cat.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                            Talep Kanalı Karşılama Mesajı
                          </label>
                          <textarea id={`tickets-alan-14-${cat.id || idx}`}
                            rows={2}
                            value={cat.welcomeMessage || ''}
                            onChange={(e) => handleUpdateCategory(idx, 'welcomeMessage', e.target.value)}
                            className={`${INNER_INPUT_CLASS} resize-none`}
                            placeholder="Merhaba <kullanıcı>! Yetkili ekibimiz birazdan burada olacak."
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
                {simTab === 'panel'
                  ? selectedChannel?.name || 'destek-al'
                  : 'talep-0001'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              {/* Preview Tab Switcher */}
              <div className="grid grid-cols-2 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-xs font-medium">
                {[
                  { id: 'panel', label: 'Kanal Paneli' },
                  { id: 'channel', label: 'Açılan Talep' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSimTab(tab.id)}
                    className={`py-1.5 px-2 rounded-lg transition-colors ${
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
                    <span className="text-[11px] text-zinc-500 ml-1">Bugün 18:45</span>
                  </div>
                </div>

                {simTab === 'panel' ? (
                  <div
                    className={`rounded-xl bg-[#1c1d22] border border-white/[0.08] p-3.5 space-y-2.5 relative ${
                      !isContainer ? 'border-l-4' : ''
                    }`}
                    style={
                      !isContainer
                        ? { borderLeftColor: settings.panelColor || '#5865F2' }
                        : undefined
                    }
                  >
                    {isContainer && (
                      <>
                        <div
                          className="h-1 -mx-3.5 -mt-3.5 mb-2 rounded-t-xl"
                          style={{ backgroundColor: settings.panelColor || '#5865F2' }}
                        />
                        <div className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                          COMPONENTS V2 • PANEL
                        </div>
                      </>
                    )}

                    <div className="text-xs font-semibold text-white">
                      {settings.panelTitle || '🎫 Destek & Talep Sistemi'}
                    </div>
                    <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap break-words">
                      {settings.panelDescription ||
                        'Destek talebi oluşturmak için aşağıdaki menüden ilgili kategoriyi seçiniz.'}
                    </div>

                    {/* Interactive Select Menu */}
                    <div className="pt-1">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setMenuOpen((prev) => !prev)}
                          className="w-full bg-[#111113] hover:bg-[#18181b] border border-white/[0.08] rounded-lg px-3 py-2 flex items-center justify-between text-xs text-zinc-300 transition-colors"
                        >
                          <span className="truncate">
                            {settings.menuPlaceholder || '📂 Bir destek kategorisi seçin...'}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${
                              menuOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {menuOpen && (
                          <div className="mt-1 bg-[#18181b] border border-white/[0.08] rounded-lg overflow-hidden divide-y divide-white/[0.06] max-h-48 overflow-y-auto subtle-scroll">
                            {settings.categories?.map((cat, idx) => (
                              <div
                                key={cat.id || idx}
                                onClick={() => {
                                  setMenuOpen(false);
                                  setPreviewCatIdx(idx);
                                  setSimTab('channel');
                                }}
                                className="p-2.5 hover:bg-[#242429] cursor-pointer transition-colors flex items-start gap-2.5"
                              >
                                <span className="text-sm">{cat.emoji || '💬'}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="text-xs font-medium text-white truncate">
                                    {cat.label || 'Kategori'}
                                  </div>
                                  <div className="text-[12px] text-zinc-400 truncate">
                                    {cat.description || 'Açıklama'}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] text-zinc-500 mt-1 block">
                        (Kategorileri görmek için menüye tıklayın)
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 animate-fadeIn">
                    <div className="text-xs text-zinc-300">
                      <span className="bg-[#5865F2]/20 text-[#8ea1e1] px-1.5 py-0.5 rounded font-mono text-[12px]">
                        @Kullanıcı
                      </span>{' '}
                      <span className="bg-[#5865F2]/20 text-[#8ea1e1] px-1.5 py-0.5 rounded font-mono text-[12px]">
                        @Yetkili Ekibi
                      </span>
                    </div>

                    <div
                      className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 p-3.5 space-y-2.5"
                      style={{ borderLeftColor: settings.panelColor || '#5865F2' }}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{activePreviewCat?.emoji || '💬'}</span>
                        <span className="text-xs font-semibold text-white">
                          {activePreviewCat?.label || 'Genel Destek'} - Talep #0001
                        </span>
                      </div>

                      <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
                        {(
                          activePreviewCat?.welcomeMessage ||
                          'Merhaba <kullanıcı>! Yetkili ekibimiz birazdan burada olacak.'
                        ).replace(/<kullanıcı>|\{user\}/gi, '@Kullanıcı')}
                      </div>

                      <div className="text-[12px] text-zinc-400 space-y-1 pt-2 border-t border-white/[0.06]">
                        <div>
                          • <strong className="text-zinc-300">Talebi Açan:</strong> @Kullanıcı
                        </div>
                        <div>
                          • <strong className="text-zinc-300">Kategori:</strong>{' '}
                          {activePreviewCat?.label || 'Genel Destek'}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/[0.06]">
                        <button
                          type="button"
                          className="px-2.5 py-1.5 rounded-lg text-[12px] font-medium flex items-center gap-1 bg-[#da373c] hover:bg-[#a1282c] text-white transition-colors"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Talebi Kapat</span>
                        </button>
                        <button
                          type="button"
                          className="px-2.5 py-1.5 rounded-lg text-[12px] font-medium flex items-center gap-1 bg-[#4e5058] hover:bg-[#6d6f78] text-white transition-colors"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Transkript</span>
                        </button>
                        <button
                          type="button"
                          className="px-2.5 py-1.5 rounded-lg text-[12px] font-medium flex items-center gap-1 bg-[#5865f2] hover:bg-[#4752c4] text-white transition-colors"
                        >
                          <Headphones className="w-3 h-3" />
                          <span>Yetkili Çağır</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[12px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Max Talep:{' '}
                  <strong className="text-zinc-200 font-mono">{settings.maxOpenTickets}</strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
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
