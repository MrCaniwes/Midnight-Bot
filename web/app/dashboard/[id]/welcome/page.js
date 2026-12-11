'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import {
  Save,
  CheckCircle2,
  Copy,
  Hash,
  AlertCircle,
  Eye,
  Plus,
  ExternalLink,
  Link as LinkIcon,
  MousePointerClick,
  RefreshCw,
} from 'lucide-react';

const PRESET_COLORS = [
  { name: 'Discord Blurple', hex: '#5865F2' },
  { name: 'Zümrüt Yeşili', hex: '#10B981' },
  { name: 'Okyanus Mavisi', hex: '#06B6D4' },
  { name: 'Kehribar Sarısı', hex: '#F59E0B' },
  { name: 'Yakut Kırmızısı', hex: '#EF4444' },
  { name: 'Gece Moru', hex: '#8B5CF6' },
  { name: 'Koyu Gri', hex: '#4B5563' },
];

const PLACEHOLDERS = [
  { tag: '<kullanıcıetiket>', label: 'Kullanıcı Etiketi (@üye)' },
  { tag: '<kullanıcıadı>', label: 'Kullanıcı Adı' },
  { tag: '<sunucuadı>', label: 'Sunucu Adı' },
  { tag: '<üyesayısı>', label: 'Üye Sayısı' },
];

const DISCORD_BUTTON_STYLES = {
  PRIMARY: 'bg-[#5865F2] hover:bg-[#4752c4]',
  SUCCESS: 'bg-[#248046] hover:bg-[#1a6334]',
  SECONDARY: 'bg-[#4e5058] hover:bg-[#383a40]',
  DANGER: 'bg-[#da373c] hover:bg-[#a1282c]',
};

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

function AccentColorControl({ label, value, onChange }) {
  return (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#161618] border border-white/[0.08]">
          <input
            type="color"
            value={value || '#5865F2'}
            onChange={(e) => onChange(e.target.value)}
            className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
          />
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            className="w-16 bg-transparent text-[11px] font-mono text-zinc-200 uppercase focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1">
          {PRESET_COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              onClick={() => onChange(c.hex)}
              title={c.name}
              style={{ backgroundColor: c.hex }}
              className={`w-5 h-5 rounded-md transition-transform hover:scale-110 ${
                value?.toUpperCase() === c.hex.toUpperCase()
                  ? 'ring-2 ring-white scale-110'
                  : 'opacity-75'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function WelcomeConfigPage() {
  const params = useParams();
  const guildId = params?.id;

  const [user, setUser] = useState(null);
  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('WELCOME'); // 'WELCOME' | 'LEAVE'
  const [editorSubTab, setEditorSubTab] = useState('content'); // 'content' | 'extras'

  const [settings, setSettings] = useState({
    // Giriş (Hoş Geldin)
    welcomeEnabled: false,
    welcomeChannelId: '',
    welcomeMessageType: 'CONTAINER',
    welcomeNormalContent: '<kullanıcıetiket> sunucuya katıldı! Hoş geldin! 🎉',
    welcomeEmbedTitle: '👋 Sunucumuza Hoş Geldin!',
    welcomeEmbedDescription:
      '<kullanıcıetiket> sunucumuza hoş geldin!\n\nSeninle birlikte **<üyesayısı>** kişi olduk. Keyifli vakit geçirmeni dileriz!',
    welcomeEmbedColor: '#10B981',
    welcomeEmbedFooter: 'Midnight Hoş Geldin Sistemi',
    welcomeContainerTitle: '👋 Yeni Üye Katıldı!',
    welcomeContainerText:
      'Discord.js Components V2 mimarisiyle hazırlanan Hoş Geldin kutusu.\n---\n• **Kullanıcı:** <kullanıcıetiket>\n• **Sunucu:** <sunucuadı>\n---\n• **Toplam Üye:** **<üyesayısı>** kişi olduk!',
    welcomeContainerSubText: '*Midnight Network • Hoş Geldin Bildirimi*',
    welcomeOutsideText: '',
    welcomeHasButton: true,
    welcomeButtonType: 'ACTION',
    welcomeButtonText: 'Aramıza Hoş Geldin!',
    welcomeButtonEmoji: '👋',
    welcomeButtonStyle: 'SUCCESS',
    welcomeButtonUrl: 'https://mrcaniwes.store',

    // Çıkış (Güle Güle)
    leaveEnabled: false,
    leaveChannelId: '',
    leaveMessageType: 'CONTAINER',
    leaveNormalContent: '<kullanıcıadı> sunucudan ayrıldı. Görüşmek üzere...',
    leaveEmbedTitle: '👋 Güle Güle...',
    leaveEmbedDescription:
      '**<kullanıcıadı>** aramızdan ayrıldı.\n\nKalan üye sayısı: **<üyesayısı>**',
    leaveEmbedColor: '#EF4444',
    leaveEmbedFooter: 'Midnight Ayrılış Bildirimi',
    leaveContainerTitle: '🚪 Bir Üye Aramızdan Ayrıldı',
    leaveContainerText:
      '**<kullanıcıadı>** sunucumuzdan ayrıldı.\n---\n• **Ayrılan:** <kullanıcıadı>\n• **Kalan Üye Sayısı:** **<üyesayısı>**\n---\nKendisine hayatında başarılar dileriz.',
    leaveContainerSubText: '*Midnight Network • Ayrılış Bildirimi*',
    leaveOutsideText: '',
    leaveHasButton: false,
    leaveButtonType: 'ACTION',
    leaveButtonText: 'Görüşmek Üzere',
    leaveButtonEmoji: '👋',
    leaveButtonStyle: 'SECONDARY',
    leaveButtonUrl: 'https://mrcaniwes.store',
  });

  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [copiedTag, setCopiedTag] = useState(null);

  const containerTextareaRef = useRef(null);

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        const authRes = await fetch('/api/auth/me');
        const authData = await authRes.json();
        if (authData.user) setUser(authData.user);

        const guildRes = await fetch(`/api/guilds/${guildId}/details`);
        if (guildRes.ok) {
          const gData = await guildRes.json();
          setGuildDetails(gData);
        }

        const welcomeRes = await fetch(`/api/guilds/${guildId}/welcome`);
        if (welcomeRes.ok) {
          const wData = await welcomeRes.json();
          if (wData.settings) {
            setSettings((prev) => ({
              ...prev,
              ...wData.settings,
              welcomeChannelId: wData.settings.welcomeChannelId || '',
              leaveChannelId: wData.settings.leaveChannelId || '',
              welcomeContainerTitle: wData.settings.welcomeContainerTitle || prev.welcomeContainerTitle,
              welcomeContainerText: wData.settings.welcomeContainerText || prev.welcomeContainerText,
              welcomeContainerSubText: wData.settings.welcomeContainerSubText || prev.welcomeContainerSubText,
              welcomeOutsideText: wData.settings.welcomeOutsideText ?? prev.welcomeOutsideText,
              leaveContainerTitle: wData.settings.leaveContainerTitle || prev.leaveContainerTitle,
              leaveContainerText: wData.settings.leaveContainerText || prev.leaveContainerText,
              leaveContainerSubText: wData.settings.leaveContainerSubText || prev.leaveContainerSubText,
              leaveOutsideText: wData.settings.leaveOutsideText ?? prev.leaveOutsideText,
            }));
          }
        }
      } catch (err) {
        console.error('Veri yükleme hatası:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [guildId]);

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!guildId) return;
    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/welcome`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSaveStatus({ type: 'success', message: 'Giriş & Çıkış ayarları başarıyla kaydedildi!' });
        notifyModuleStatus('welcome', settings.welcomeEnabled || settings.leaveEnabled);
      } else {
        setSaveStatus({ type: 'error', message: data.error || 'Kayıt sırasında hata oluştu.' });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', message: 'Bağlantı hatası: ' + err.message });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveStatus(null), 4000);
    }
  };

  const copyToClipboard = (tag) => {
    navigator.clipboard.writeText(tag);
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(null), 1500);
  };

  const isWelcome = activeTab === 'WELCOME';

  const isEnabled = isWelcome ? settings.welcomeEnabled : settings.leaveEnabled;
  const currentChannelId = isWelcome ? settings.welcomeChannelId : settings.leaveChannelId;
  const currentMessageType = isWelcome ? settings.welcomeMessageType : settings.leaveMessageType;
  const currentNormalContent = isWelcome ? settings.welcomeNormalContent : settings.leaveNormalContent;
  const currentEmbedTitle = isWelcome ? settings.welcomeEmbedTitle : settings.leaveEmbedTitle;
  const currentEmbedDescription = isWelcome ? settings.welcomeEmbedDescription : settings.leaveEmbedDescription;
  const currentEmbedColor = isWelcome ? settings.welcomeEmbedColor : settings.leaveEmbedColor;
  const currentEmbedFooter = isWelcome ? settings.welcomeEmbedFooter : settings.leaveEmbedFooter;
  const currentContainerTitle = isWelcome ? settings.welcomeContainerTitle : settings.leaveContainerTitle;
  const currentContainerText = isWelcome ? settings.welcomeContainerText : settings.leaveContainerText;
  const currentContainerSubText = isWelcome ? settings.welcomeContainerSubText : settings.leaveContainerSubText;
  const currentOutsideText = isWelcome ? settings.welcomeOutsideText : settings.leaveOutsideText;
  const currentHasButton = isWelcome ? settings.welcomeHasButton : settings.leaveHasButton;
  const currentButtonType = isWelcome ? settings.welcomeButtonType : settings.leaveButtonType;
  const currentButtonText = isWelcome ? settings.welcomeButtonText : settings.leaveButtonText;
  const currentButtonEmoji = isWelcome ? settings.welcomeButtonEmoji : settings.leaveButtonEmoji;
  const currentButtonStyle = isWelcome ? settings.welcomeButtonStyle : settings.leaveButtonStyle;
  const currentButtonUrl = isWelcome ? settings.welcomeButtonUrl : settings.leaveButtonUrl;

  const updateCurrent = (keyPrefix, value) => {
    const fullKey = isWelcome ? `welcome${keyPrefix}` : `leave${keyPrefix}`;
    setSettings((prev) => ({ ...prev, [fullKey]: value }));
  };

  const handleInsertSeparator = () => {
    const textarea = containerTextareaRef.current;
    const fieldKey = isWelcome ? 'welcomeContainerText' : 'leaveContainerText';

    if (!textarea) {
      setSettings((prev) => ({
        ...prev,
        [fieldKey]: prev[fieldKey] ? `${prev[fieldKey]}\n---\n` : '---\n',
      }));
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = settings[fieldKey] || '';
    const updated = current.substring(0, start) + '\n---\n' + current.substring(end);

    setSettings((prev) => ({ ...prev, [fieldKey]: updated }));
    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + 5;
    }, 50);
  };

  const handleToggleSpoiler = () => {
    const textarea = containerTextareaRef.current;
    const fieldKey = isWelcome ? 'welcomeContainerText' : 'leaveContainerText';
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = settings[fieldKey] || '';

    if (start !== end) {
      const selected = current.substring(start, end);
      const updated = current.substring(0, start) + `||${selected}||` + current.substring(end);
      setSettings((prev) => ({ ...prev, [fieldKey]: updated }));
    } else {
      const updated = current.substring(0, start) + '||spoiler||' + current.substring(end);
      setSettings((prev) => ({ ...prev, [fieldKey]: updated }));
    }
  };

  const guild = guildDetails?.guild;
  const textChannels = guildDetails?.textChannels || [];
  const selectedChannel = textChannels.find((c) => c.id === currentChannelId);

  const parsePreviewText = (text) => {
    if (!text) return '';
    const memberName = user?.global_name || user?.username || 'MrCaniwes';
    const serverName = guild?.name || 'botdeneme';
    const memberCount = guild?.memberCount || 5;

    return text
      .replace(/<kullanıcıetiket>/gi, `@${memberName}`)
      .replace(/<kullanıcı>/gi, `@${memberName}`)
      .replace(/<kullanıcıadı>/gi, memberName)
      .replace(/<sunucuadı>/gi, serverName)
      .replace(/<üyesayısı>/gi, String(memberCount));
  };

  const renderContainerMarkdown = (text) => {
    const parsed = parsePreviewText(text);
    const lines = parsed.split('\n');

    return lines.map((line, idx) => {
      if (line.trim() === '---') {
        return <div key={idx} className="my-2.5 h-[1px] bg-white/[0.08] w-full" />;
      }

      const parts = line.split(/(\*\*.*?\*\*|\@\w+|\|\|.*?\|\|)/g);
      return (
        <div key={idx} className="min-h-[1.2rem] text-xs leading-relaxed text-zinc-300">
          {parts.map((p, pIdx) => {
            if (p.startsWith('**') && p.endsWith('**')) {
              return (
                <strong key={pIdx} className="font-semibold text-white">
                  {p.slice(2, -2)}
                </strong>
              );
            }
            if (p.startsWith('@')) {
              return (
                <span
                  key={pIdx}
                  className="bg-[#5865F2]/20 text-[#8ea1e1] px-1 py-0.5 rounded font-mono text-[11px]"
                >
                  {p}
                </span>
              );
            }
            if (p.startsWith('||') && p.endsWith('||')) {
              return (
                <span
                  key={pIdx}
                  className="bg-[#111113] hover:bg-zinc-700/80 px-1 py-0.5 rounded cursor-pointer transition-colors text-zinc-400 hover:text-zinc-200 text-[11px]"
                >
                  {p.slice(2, -2)}
                </span>
              );
            }
            return <span key={pIdx}>{p}</span>;
          })}
        </div>
      );
    });
  };

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* Top Action & Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Giriş / Çıkış Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#111113] border border-white/[0.08] text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('WELCOME')}
              className={`flex items-center gap-2 py-1.5 px-3 rounded-lg transition-colors ${
                isWelcome
                  ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  settings.welcomeEnabled ? 'bg-emerald-400' : 'bg-zinc-600'
                }`}
              />
              <span>Giriş (Hoş Geldin)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('LEAVE')}
              className={`flex items-center gap-2 py-1.5 px-3 rounded-lg transition-colors ${
                !isWelcome
                  ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  settings.leaveEnabled ? 'bg-rose-400' : 'bg-zinc-600'
                }`}
              />
              <span>Çıkış (Güle Güle)</span>
            </button>
          </div>

          {/* Active Mode Toggle */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-3">
            <span className="text-xs font-medium text-zinc-200">
              {isWelcome ? 'Giriş Mesajı' : 'Çıkış Mesajı'}
            </span>
            <ToggleSwitch
              enabled={isEnabled}
              onClick={() => updateCurrent('Enabled', !isEnabled)}
            />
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
          <span>{saveStatus.message}</span>
        </div>
      )}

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
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                {isWelcome ? 'GİRİŞ MESAJI YAPILANDIRMASI' : 'ÇIKIŞ MESAJI YAPILANDIRMASI'}
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'content', label: 'İçerik & Kanal' },
                  { id: 'extras', label: 'Buton & Etiketler' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEditorSubTab(tab.id)}
                    className={`px-3 py-1 rounded-md transition-colors ${
                      editorSubTab === tab.id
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
              {/* TAB 1: İçerik & Kanal */}
              {editorSubTab === 'content' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Hedef Metin Kanalı *</label>
                      <select
                        value={currentChannelId}
                        onChange={(e) => updateCurrent('ChannelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Bir Metin Kanalı Seçin...</option>
                        {textChannels.map((c) => (
                          <option key={c.id} value={c.id}>
                            #{c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Mesaj Formatı</label>
                      <div className="grid grid-cols-3 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.08] text-xs font-medium">
                        {[
                          { id: 'NORMAL', label: 'Normal' },
                          { id: 'EMBED', label: 'Embed' },
                          { id: 'CONTAINER', label: 'V2 Kutu' },
                        ].map((fmt) => (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() => updateCurrent('MessageType', fmt.id)}
                            className={`py-1.5 px-2 rounded-lg transition-colors ${
                              currentMessageType === fmt.id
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

                  {/* NORMAL FORMAT */}
                  {currentMessageType === 'NORMAL' && (
                    <div>
                      <label className={LABEL_CLASS}>Normal Mesaj İçeriği</label>
                      <textarea
                        rows={5}
                        value={currentNormalContent}
                        onChange={(e) => updateCurrent('NormalContent', e.target.value)}
                        placeholder="Mesaj metniniz..."
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  {/* EMBED FORMAT */}
                  {currentMessageType === 'EMBED' && (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className={LABEL_CLASS}>Embed Başlığı</label>
                          <input
                            type="text"
                            value={currentEmbedTitle}
                            onChange={(e) => updateCurrent('EmbedTitle', e.target.value)}
                            placeholder="Embed başlığı..."
                            className={INPUT_CLASS}
                          />
                        </div>

                        <AccentColorControl
                          label="Embed Kenar Rengi"
                          value={currentEmbedColor}
                          onChange={(hex) => updateCurrent('EmbedColor', hex)}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Embed Açıklaması</label>
                        <textarea
                          rows={4}
                          value={currentEmbedDescription}
                          onChange={(e) => updateCurrent('EmbedDescription', e.target.value)}
                          placeholder="Mesaj metniniz..."
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Alt Bilgi (Footer)</label>
                        <input
                          type="text"
                          value={currentEmbedFooter}
                          onChange={(e) => updateCurrent('EmbedFooter', e.target.value)}
                          placeholder="Örn: Midnight Giriş & Çıkış Sistemi"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  )}

                  {/* CONTAINER FORMAT */}
                  {currentMessageType === 'CONTAINER' && (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className={LABEL_CLASS}>Container Başlığı</label>
                          <input
                            type="text"
                            value={currentContainerTitle}
                            onChange={(e) => updateCurrent('ContainerTitle', e.target.value)}
                            placeholder="Örn: 👋 Yeni Üye Katıldı!"
                            className={INPUT_CLASS}
                          />
                        </div>

                        <AccentColorControl
                          label="Sol Vurgu Rengi"
                          value={currentEmbedColor}
                          onChange={(hex) => updateCurrent('EmbedColor', hex)}
                        />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <label className="text-xs font-medium text-zinc-300">
                            Ana İçerik Metni
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleInsertSeparator}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-300 text-[11px] font-medium transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Ayırıcı (---)</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleToggleSpoiler}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-300 text-[11px] font-medium transition-colors"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Spoiler</span>
                            </button>
                          </div>
                        </div>

                        <textarea
                          ref={containerTextareaRef}
                          rows={5}
                          value={currentContainerText}
                          onChange={(e) => updateCurrent('ContainerText', e.target.value)}
                          placeholder="Discord.js Components V2 mimarisiyle hazırlanan ContainerBuilder kutusu..."
                          className={`${INPUT_CLASS} font-mono leading-relaxed`}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Alt Metin (Sub-TextDisplay)</label>
                        <input
                          type="text"
                          value={currentContainerSubText}
                          onChange={(e) => updateCurrent('ContainerSubText', e.target.value)}
                          placeholder="*Midnight Network • Hoş Geldin Bildirimi*"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Buton & Etiketler */}
              {editorSubTab === 'extras' && (
                <div className="space-y-4 animate-fadeIn">
                  <div>
                    <label className={LABEL_CLASS}>
                      Kutu Dışı Metin & Bildirim Pingi (İsteğe Bağlı)
                    </label>
                    <input
                      type="text"
                      value={currentOutsideText}
                      onChange={(e) => updateCurrent('OutsideText', e.target.value)}
                      placeholder="Örn: <kullanıcıetiket> sunucuya katıldı!"
                      className={INPUT_CLASS}
                    />
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Kutu/Embed içi etiketler sesli bildirim atmaz; sesli bildirim için buraya{' '}
                      <code className="text-zinc-300 font-mono">&lt;kullanıcıetiket&gt;</code> ekleyebilirsiniz.
                    </p>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 block mb-1.5">
                      Kullanılabilir Değişkenler (Tıklayarak Kopyala)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {PLACEHOLDERS.map((p) => (
                        <button
                          key={p.tag}
                          type="button"
                          onClick={() => copyToClipboard(p.tag)}
                          title={p.label}
                          className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.06] hover:border-white/[0.14] text-zinc-300 hover:text-white text-[11px] font-mono transition-colors"
                        >
                          <span>{p.tag}</span>
                          {copiedTag === p.tag ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-zinc-500" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  {currentMessageType === 'CONTAINER' ? (
                    <div className="space-y-3.5">
                      <div
                        onClick={() => updateCurrent('HasButton', !currentHasButton)}
                        className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] flex items-center justify-between gap-4 cursor-pointer select-none transition-colors"
                      >
                        <div>
                          <div className="text-xs font-medium text-zinc-100">
                            Aksiyon Butonu (ActionRow)
                          </div>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            Konteyner altına web bağlantısı veya etkileşim butonu ekleyin
                          </p>
                        </div>
                        <ToggleSwitch
                          enabled={currentHasButton}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateCurrent('HasButton', !currentHasButton);
                          }}
                        />
                      </div>

                      {currentHasButton && (
                        <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-zinc-300">Buton Türü</span>
                            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#111113] border border-white/[0.06] text-xs font-medium">
                              <button
                                type="button"
                                onClick={() => updateCurrent('ButtonType', 'LINK')}
                                className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 transition-colors ${
                                  currentButtonType === 'LINK'
                                    ? 'bg-[#242429] text-white border border-white/[0.08]'
                                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                                }`}
                              >
                                <LinkIcon className="w-3 h-3" />
                                <span>Web Linki</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => updateCurrent('ButtonType', 'ACTION')}
                                className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 transition-colors ${
                                  currentButtonType === 'ACTION'
                                    ? 'bg-[#242429] text-white border border-white/[0.08]'
                                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                                }`}
                              >
                                <MousePointerClick className="w-3 h-3" />
                                <span>{isWelcome ? 'Karşılama Butonu' : 'Veda Butonu'}</span>
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                                Buton Başlığı
                              </label>
                              <input
                                type="text"
                                value={currentButtonText}
                                onChange={(e) => updateCurrent('ButtonText', e.target.value)}
                                placeholder={isWelcome ? 'Aramıza Hoş Geldin!' : 'Görüşmek Üzere'}
                                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none"
                              />
                            </div>

                            {currentButtonType === 'LINK' ? (
                              <div>
                                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                                  Buton Linki (URL)
                                </label>
                                <input
                                  type="text"
                                  value={currentButtonUrl}
                                  onChange={(e) => updateCurrent('ButtonUrl', e.target.value)}
                                  placeholder="https://mrcaniwes.store"
                                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none font-mono"
                                />
                              </div>
                            ) : (
                              <div>
                                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                                  Buton Emojisi
                                </label>
                                <input
                                  type="text"
                                  value={currentButtonEmoji}
                                  onChange={(e) => updateCurrent('ButtonEmoji', e.target.value)}
                                  placeholder="👋"
                                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none"
                                />
                              </div>
                            )}
                          </div>

                          {currentButtonType === 'ACTION' && (
                            <div>
                              <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                                Buton Rengi / Stili
                              </label>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {[
                                  { id: 'PRIMARY', label: 'Primary' },
                                  { id: 'SUCCESS', label: 'Success' },
                                  { id: 'SECONDARY', label: 'Secondary' },
                                  { id: 'DANGER', label: 'Danger' },
                                ].map((btn) => (
                                  <button
                                    key={btn.id}
                                    type="button"
                                    onClick={() => updateCurrent('ButtonStyle', btn.id)}
                                    className={`py-1.5 px-3 rounded-lg text-xs font-medium text-white transition-all ${
                                      DISCORD_BUTTON_STYLES[btn.id]
                                    } ${
                                      currentButtonStyle === btn.id
                                        ? 'ring-2 ring-white'
                                        : 'opacity-70 hover:opacity-100'
                                    }`}
                                  >
                                    {btn.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] text-xs text-zinc-400">
                      Aksiyon Butonu (ActionRow) yalnızca <strong className="text-zinc-200">V2 Kutu</strong> formatında desteklenir.
                    </div>
                  )}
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
                {selectedChannel ? selectedChannel.name : 'genel'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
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
                    <span className="text-[10px] text-zinc-500 ml-1">Bugün 20:40</span>
                  </div>
                </div>

                {/* NORMAL FORMAT */}
                {currentMessageType === 'NORMAL' && (
                  <div className="text-xs text-zinc-200 leading-relaxed break-words whitespace-pre-wrap">
                    {renderContainerMarkdown(currentNormalContent)}
                  </div>
                )}

                {/* EMBED FORMAT */}
                {currentMessageType === 'EMBED' && (
                  <div
                    className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 p-3.5 space-y-2.5"
                    style={{ borderLeftColor: currentEmbedColor || '#5865F2' }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-1.5">
                        {currentEmbedTitle && (
                          <div className="text-xs font-semibold text-white">
                            {parsePreviewText(currentEmbedTitle)}
                          </div>
                        )}
                        <div className="text-xs text-zinc-300 leading-relaxed break-words whitespace-pre-wrap">
                          {renderContainerMarkdown(currentEmbedDescription)}
                        </div>
                      </div>

                      {user?.avatar ? (
                        <img
                          src={
                            user.avatar.startsWith('http')
                              ? user.avatar
                              : `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
                          }
                          alt=""
                          className="w-11 h-11 rounded-full border border-white/[0.1] shrink-0 object-cover"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-[#242429] border border-white/[0.08] text-zinc-300 font-semibold text-xs shrink-0 flex items-center justify-center">
                          {user?.username?.[0]?.toUpperCase() || 'Ü'}
                        </div>
                      )}
                    </div>

                    {currentEmbedFooter && (
                      <div className="pt-2 border-t border-white/[0.06] flex items-center gap-1.5 text-[10px] text-zinc-500">
                        {guild?.icon && (
                          <img
                            src={
                              guild.icon.startsWith('http')
                                ? guild.icon
                                : `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=64`
                            }
                            alt=""
                            className="w-4 h-4 rounded-full object-cover"
                          />
                        )}
                        <span>{parsePreviewText(currentEmbedFooter)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* CONTAINER FORMAT */}
                {currentMessageType === 'CONTAINER' && (
                  <div className="space-y-2">
                    {currentOutsideText && (
                      <div className="text-xs text-zinc-300 font-mono">
                        {parsePreviewText(currentOutsideText)}
                      </div>
                    )}

                    <div
                      className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 p-3.5 space-y-2.5"
                      style={{ borderLeftColor: currentEmbedColor || '#5865F2' }}
                    >
                      <div className="inline-flex items-center px-2 py-0.5 rounded text-[9px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                        COMPONENTS V2 • CONTAINERBUILDER
                      </div>

                      {currentContainerTitle && (
                        <div className="text-xs font-semibold text-white">
                          {parsePreviewText(currentContainerTitle)}
                        </div>
                      )}

                      <div className="text-xs text-zinc-300 leading-relaxed break-words whitespace-pre-wrap">
                        {renderContainerMarkdown(currentContainerText)}
                      </div>

                      {currentContainerSubText && (
                        <div className="pt-1 text-[10px] text-zinc-500 italic">
                          {parsePreviewText(currentContainerSubText)}
                        </div>
                      )}
                    </div>

                    {currentHasButton && (currentButtonText || currentButtonEmoji) && (
                      <div className="pt-0.5 flex items-center gap-2">
                        <button
                          type="button"
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium text-white flex items-center gap-1.5 transition-colors ${
                            currentButtonType === 'LINK'
                              ? DISCORD_BUTTON_STYLES.SECONDARY
                              : DISCORD_BUTTON_STYLES[currentButtonStyle] || DISCORD_BUTTON_STYLES.PRIMARY
                          }`}
                        >
                          {currentButtonEmoji && <span>{currentButtonEmoji}</span>}
                          <span>
                            {parsePreviewText(currentButtonText) ||
                              (isWelcome ? 'Aramıza Hoş Geldin!' : 'Görüşmek Üzere')}
                          </span>
                          {currentButtonType === 'LINK' && (
                            <ExternalLink className="w-3 h-3 text-white/70" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Mod:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {isWelcome ? 'Giriş (Hoş Geldin)' : 'Çıkış (Güle Güle)'}
                  </strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[10px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    {currentMessageType}
                  </span>
                  <span
                    className={`font-medium flex items-center gap-1.5 ${
                      isEnabled ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isEnabled ? 'bg-emerald-400' : 'bg-zinc-600'
                      }`}
                    />
                    {isEnabled ? 'Aktif' : 'Devre Dışı'}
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
