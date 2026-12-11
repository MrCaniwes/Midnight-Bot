'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Shield,
  Play,
  ArrowLeft,
  ExternalLink,
  Users,
  Sparkles,
  UserCheck,
  Save,
  CheckCircle2,
  Copy,
  Hash,
  Palette,
  FileText,
  Layout,
  MessageSquare,
  AlertCircle,
  HelpCircle,
  Eye,
  Plus,
  Minus,
  Link as LinkIcon,
  MousePointerClick,
  ChevronRight,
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
  { tag: '<roletiket>', label: 'Rol Etiketi (@rol)' },
  { tag: '<kullanıcıadı>', label: 'Kullanıcı Adı' },
  { tag: '<roladı>', label: 'Rol Adı' },
  { tag: '<sunucuadı>', label: 'Sunucu Adı' },
  { tag: '<üyesayısı>', label: 'Üye Sayısı' },
];

export default function AutoRoleConfigPage() {
  const params = useParams();
  const guildId = params?.id;

  const [user, setUser] = useState(null);
  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);

  // Form State
  const [settings, setSettings] = useState({
    enabled: false,
    roleId: '',
    channelId: '',
    sendMessage: true,
    messageType: 'CONTAINER', // 'NORMAL' | 'EMBED' | 'CONTAINER'
    normalContent: '<kullanıcıetiket> sunucuya katıldı ve <roletiket> rolü verildi! 🎉',
    embedTitle: '🎉 Otomatik Rol Verildi!',
    embedDescription: '<kullanıcıetiket> sunucumuza hoş geldin! Sana <roletiket> rolü başarıyla tanımlandı.\n\nSeninle birlikte **<üyesayısı>** kişi olduk!',
    embedColor: '#5865F2',
    embedFooter: 'Midnight Otorol Sistemi',
    // Components V2 Container Settings
    containerTitle: '📦 Yeni Sistem Güncellemesi & Duyuru',
    containerText: 'Discord.js Components V2 mimarisiyle hazırlanan ContainerBuilder kutusu.\n---\n• **Yüksek Performans:** Node.js v20 & REST v10 altyapısı\n• **İstediğin Yere Ayırıcı:** İstediğin satıra "---" yazarak ayırıcı koyabilirsin\n---\n• **İnteraktif:** Butonlar ve zengin bileşenler\n• **Rol:** <roletiket> başarıyla tanımlandı!',
    containerSubText: '*Midnight Network • discord.js v14.19 Components V2*',
    outsideText: '',
    hasButton: true,
    buttonType: 'LINK', // 'ACTION' | 'LINK'
    buttonText: 'Web Sitesini Ziyaret Et',
    buttonEmoji: '🔗',
    buttonStyle: 'PRIMARY',
    buttonUrl: 'https://mrcaniwes.store',
  });

  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [copiedTag, setCopiedTag] = useState(null);
  const [editorSubTab, setEditorSubTab] = useState('content'); // 'content' | 'extras'
  const containerTextareaRef = useRef(null);

  const BOT_INVITE_URL =
    'https://discord.com/oauth2/authorize?client_id=1358954913887031338&permissions=8&scope=bot%20applications.commands';

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        // 1. Auth check
        const authRes = await fetch('/api/auth/me');
        const authData = await authRes.json();
        if (authData.user) setUser(authData.user);

        // 2. Guild details
        const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
        const detailsData = await detailsRes.json();
        setGuildDetails(detailsData);

        // 3. Otorol settings
        const settingsRes = await fetch(`/api/guilds/${guildId}/autorole`);
        const settingsData = await settingsRes.json();
        if (settingsData.settings) {
          setSettings((prev) => ({
            ...prev,
            ...settingsData.settings,
            roleId: settingsData.settings.roleId || '',
            channelId: settingsData.settings.channelId || '',
            containerTitle: settingsData.settings.containerTitle || prev.containerTitle,
            containerText: settingsData.settings.containerText || prev.containerText,
            containerSubText: settingsData.settings.containerSubText || prev.containerSubText,
            outsideText: settingsData.settings.outsideText ?? prev.outsideText,
            hasButton: settingsData.settings.hasButton !== false,
            buttonType: settingsData.settings.buttonType || prev.buttonType,
            buttonUrl: settingsData.settings.buttonUrl || prev.buttonUrl,
          }));
        }
      } catch (err) {
        console.error('Otorol verisi yüklenirken hata:', err);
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
      const res = await fetch(`/api/guilds/${guildId}/autorole`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      const data = await res.json();
      if (data.success) {
        setSaveStatus({ type: 'success', message: 'Otorol ayarları başarıyla kaydedildi!' });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('midnight:module-status', {
              detail: { module: 'autorole', enabled: Boolean(settings.enabled) },
            })
          );
        }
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

  // Insert Separator helper
  const handleInsertSeparator = () => {
    const textarea = containerTextareaRef.current;
    if (!textarea) {
      setSettings((prev) => ({
        ...prev,
        containerText: prev.containerText ? `${prev.containerText}\n---\n` : '---\n',
      }));
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = settings.containerText || '';
    const updated = current.substring(0, start) + '\n---\n' + current.substring(end);

    setSettings((prev) => ({ ...prev, containerText: updated }));
    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + 5;
    }, 50);
  };

  // Spoiler helper
  const handleToggleSpoiler = () => {
    const textarea = containerTextareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = settings.containerText || '';

    if (start !== end) {
      const selected = current.substring(start, end);
      const updated = current.substring(0, start) + `||${selected}||` + current.substring(end);
      setSettings((prev) => ({ ...prev, containerText: updated }));
    } else {
      const updated = current.substring(0, start) + '||spoiler||' + current.substring(end);
      setSettings((prev) => ({ ...prev, containerText: updated }));
    }
  };

  const guild = guildDetails?.guild;
  const roles = guildDetails?.roles || [];
  const textChannels = guildDetails?.textChannels || [];

  const selectedRole = roles.find((r) => r.id === settings.roleId);
  const selectedChannel = textChannels.find((c) => c.id === settings.channelId);

  // Helper for live preview placeholder rendering
  const parsePreviewText = (text) => {
    if (!text) return '';
    const memberName = user?.global_name || user?.username || 'mrcaniwes';
    const roleName = selectedRole ? selectedRole.name : 'Üye';
    const serverName = guild?.name || 'Discord Sunucusu';
    const memberCount = guild?.memberCount || 17;

    return text
      .replace(/<kullanıcıetiket>/gi, `@${memberName}`)
      .replace(/<kullanıcı>/gi, `@${memberName}`)
      .replace(/<kullanıcıadı>/gi, memberName)
      .replace(/<roletiket>/gi, `@${roleName}`)
      .replace(/<roladı>/gi, roleName)
      .replace(/<sunucuadı>/gi, serverName)
      .replace(/<üyesayısı>/gi, String(memberCount));
  };

  const renderContainerMarkdown = (text) => {
    const parsed = parsePreviewText(text);
    const lines = parsed.split('\n');

    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (trimmed === '---') {
        return (
          <div
            key={idx}
            className="my-3 h-[1px] bg-white/10 w-full"
            title="SeparatorBuilder"
          />
        );
      }

      // Safe React inline tokenizer (bold, spoiler, italic) without dangerouslySetInnerHTML
      const tokens = line.split(/(\|\|.+?\|\||\*\*[^*]+?\*\*|\*[^*]+?\*)/g);

      return (
        <span key={idx} className="block">
          {line.length === 0 ? (
            '\u00A0'
          ) : (
            tokens.map((part, tIdx) => {
              if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
                return (
                  <span
                    key={tIdx}
                    className="bg-[#1e1f22] text-transparent hover:text-white px-1.5 py-0.5 rounded cursor-pointer transition-colors"
                  >
                    {part.slice(2, -2)}
                  </span>
                );
              }
              if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
                return <strong key={tIdx}>{part.slice(2, -2)}</strong>;
              }
              if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
                return <em key={tIdx}>{part.slice(1, -1)}</em>;
              }
              return <React.Fragment key={tIdx}>{part}</React.Fragment>;
            })
          )}
        </span>
      );
    });
  };

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* ================= KOMPAKT ÜST KONTROL & KAYDET ÇUBUĞU ================= */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Otorol Aktif Switch */}
          <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#111113] border border-white/[0.08]">
            <span className="text-xs font-medium text-zinc-200 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-zinc-400" />
              <span>Otorol Sistemi</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              onClick={() => setSettings((prev) => ({ ...prev, enabled: !prev.enabled }))}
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

          {/* Karşılama Mesajı Switch */}
          <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#111113] border border-white/[0.08]">
            <span className="text-xs font-medium text-zinc-200 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
              <span>Karşılama Mesajı</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.sendMessage}
              onClick={() => setSettings((prev) => ({ ...prev, sendMessage: !prev.sendMessage }))}
              className={`relative inline-flex h-5 w-9 p-0.5 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none ${
                settings.sendMessage ? 'bg-white' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full shadow transition duration-200 ${
                  settings.sendMessage ? 'translate-x-4 bg-zinc-950' : 'translate-x-0 bg-white'
                }`}
              />
            </button>
            <span className={`text-[11px] font-medium ${settings.sendMessage ? 'text-emerald-400' : 'text-zinc-500'}`}>
              {settings.sendMessage ? 'Açık' : 'Kapalı'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-pulse">
          <div className="lg:col-span-7 h-[480px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[480px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ================= SOL KOLON: OTOROL YAPILANDIRMASI ================= */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="h-7 mb-2 px-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Otorol Yapılandırması
              </span>

              {/* İç Alt Sekme Geçişi */}
              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#111113] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setEditorSubTab('content')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    editorSubTab === 'content'
                      ? 'bg-white/10 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  İçerik
                </button>
                <button
                  type="button"
                  onClick={() => setEditorSubTab('extras')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                    editorSubTab === 'extras'
                      ? 'bg-white/10 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span>Buton & Etiketler</span>
                  {settings.messageType === 'CONTAINER' && settings.hasButton && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex-1 bg-[#111113] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-3.5">
                {/* Üst Şerit: Rol + Kanal + Format */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Verilecek Rol
                    </label>
                    <select
                      value={settings.roleId}
                      onChange={(e) => setSettings({ ...settings, roleId: e.target.value })}
                      className="w-full h-[34px] px-3 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none transition-colors"
                    >
                      <option value="">Rol seçin...</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          @{r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Hedef Kanal
                    </label>
                    <select
                      value={settings.channelId}
                      onChange={(e) => setSettings({ ...settings, channelId: e.target.value })}
                      disabled={!settings.sendMessage}
                      className={`w-full h-[34px] px-3 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none transition-colors ${
                        !settings.sendMessage ? 'opacity-45 cursor-not-allowed' : 'focus:border-white/25'
                      }`}
                    >
                      <option value="">Kanal seçin...</option>
                      {textChannels.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Mesaj Formatı
                    </label>
                    <div
                      className={`h-[34px] p-0.5 rounded-xl bg-[#161618] border border-white/[0.08] grid grid-cols-3 gap-0.5 ${
                        !settings.sendMessage ? 'opacity-45 pointer-events-none' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, messageType: 'NORMAL' })}
                        className={`rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                          settings.messageType === 'NORMAL'
                            ? 'bg-white/10 text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        Normal
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, messageType: 'EMBED' })}
                        className={`rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                          settings.messageType === 'EMBED'
                            ? 'bg-white/10 text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        Embed
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, messageType: 'CONTAINER' })}
                        className={`rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                          settings.messageType === 'CONTAINER'
                            ? 'bg-white/10 text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        V2
                      </button>
                    </div>
                  </div>
                </div>

                {/* ALT SEKME 1: İÇERİK */}
                {editorSubTab === 'content' && (
                  <div className="pt-3 border-t border-white/[0.06] space-y-3">
                    {!settings.sendMessage ? (
                      <div className="p-8 rounded-xl bg-[#161618] border border-white/[0.06] text-center space-y-1.5">
                        <p className="text-xs font-medium text-zinc-200">
                          Karşılama mesajı kapalı.
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Sunucuya katılan yeni üyelere seçili rol sessizce atanacaktır. Mesaj göndermek için üstten <strong className="text-zinc-300">Karşılama Mesajı</strong> anahtarını açın.
                        </p>
                      </div>
                    ) : settings.messageType === 'NORMAL' ? (
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium text-zinc-400">
                          Normal Mesaj İçeriği
                        </label>
                        <textarea
                          rows={6}
                          value={settings.normalContent}
                          onChange={(e) => setSettings({ ...settings, normalContent: e.target.value })}
                          placeholder="Örn: <kullanıcıetiket> sunucuya katıldı ve <roletiket> rolü verildi! 🎉"
                          className="w-full p-3 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white placeholder-zinc-600 outline-none leading-relaxed"
                        />
                      </div>
                    ) : settings.messageType === 'EMBED' ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-8">
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                              Embed Başlığı
                            </label>
                            <input
                              type="text"
                              value={settings.embedTitle}
                              onChange={(e) => setSettings({ ...settings, embedTitle: e.target.value })}
                              placeholder="Örn: 🎉 Otomatik Rol Verildi!"
                              className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                            />
                          </div>

                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                              Renk
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={settings.embedColor || '#5865F2'}
                                onChange={(e) => setSettings({ ...settings, embedColor: e.target.value })}
                                className="w-8 h-8 rounded-lg bg-transparent border-none cursor-pointer shrink-0"
                              />
                              <input
                                type="text"
                                value={settings.embedColor}
                                onChange={(e) => setSettings({ ...settings, embedColor: e.target.value })}
                                className="w-full px-2.5 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white font-mono uppercase outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                            Embed Açıklaması
                          </label>
                          <textarea
                            rows={5}
                            value={settings.embedDescription}
                            onChange={(e) => setSettings({ ...settings, embedDescription: e.target.value })}
                            placeholder="Mesaj metniniz..."
                            className="w-full p-3 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none leading-relaxed"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                            Alt Bilgi (Footer)
                          </label>
                          <input
                            type="text"
                            value={settings.embedFooter}
                            onChange={(e) => setSettings({ ...settings, embedFooter: e.target.value })}
                            placeholder="Örn: Midnight Otorol Sistemi"
                            className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-7">
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                              Container Başlığı
                            </label>
                            <input
                              type="text"
                              value={settings.containerTitle}
                              onChange={(e) => setSettings({ ...settings, containerTitle: e.target.value })}
                              placeholder="Örn: 📦 Yeni Sistem Güncellemesi & Duyuru"
                              className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                            />
                          </div>

                          <div className="sm:col-span-5">
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                              Vurgu Rengi
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={settings.embedColor || '#5865F2'}
                                onChange={(e) => setSettings({ ...settings, embedColor: e.target.value })}
                                className="w-7 h-8 rounded-lg bg-transparent border-none cursor-pointer shrink-0"
                              />
                              <input
                                type="text"
                                value={settings.embedColor}
                                onChange={(e) => setSettings({ ...settings, embedColor: e.target.value })}
                                className="w-20 px-2 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-[11px] text-white font-mono uppercase outline-none"
                              />
                              <div className="flex items-center gap-1">
                                {PRESET_COLORS.slice(0, 4).map((c) => (
                                  <button
                                    key={c.hex}
                                    type="button"
                                    title={c.name}
                                    onClick={() => setSettings({ ...settings, embedColor: c.hex })}
                                    style={{ backgroundColor: c.hex }}
                                    className={`w-3.5 h-3.5 rounded-full cursor-pointer ${
                                      settings.embedColor?.toUpperCase() === c.hex.toUpperCase()
                                        ? 'ring-1 ring-white ring-offset-1 ring-offset-[#111113]'
                                        : ''
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-medium text-zinc-400">Ana Metin (Gövde)</label>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={handleInsertSeparator}
                                className="px-2 py-0.5 rounded-md bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 text-[10px] font-medium transition-colors cursor-pointer"
                              >
                                + Ayırıcı (---)
                              </button>
                              <button
                                type="button"
                                onClick={handleToggleSpoiler}
                                className="px-2 py-0.5 rounded-md bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 text-[10px] font-medium transition-colors cursor-pointer"
                              >
                                ||Spoiler||
                              </button>
                            </div>
                          </div>
                          <textarea
                            ref={containerTextareaRef}
                            rows={4}
                            value={settings.containerText}
                            onChange={(e) => setSettings({ ...settings, containerText: e.target.value })}
                            placeholder="Discord.js Components V2 Container kutusu..."
                            className="w-full p-3 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white font-mono outline-none leading-relaxed"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                              Alt Bilgi (Sub-Text)
                            </label>
                            <input
                              type="text"
                              value={settings.containerSubText}
                              onChange={(e) => setSettings({ ...settings, containerSubText: e.target.value })}
                              placeholder="*Midnight Network*"
                              className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                              Kutu Dışı Mesaj (Opsiyonel)
                            </label>
                            <input
                              type="text"
                              value={settings.outsideText}
                              onChange={(e) => setSettings({ ...settings, outsideText: e.target.value })}
                              placeholder="Örn: <kullanıcıetiket> veya boş bırak"
                              className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ALT SEKME 2: BUTON & ETİKETLER */}
                {editorSubTab === 'extras' && (
                  <div className="pt-3 border-t border-white/[0.06] space-y-4">
                    {/* Dinamik Etiketler */}
                    <div className="space-y-2">
                      <span className="text-[11px] font-medium text-zinc-400 block">
                        Dinamik Etiketler (Tıklayarak kopyalayın)
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {PLACEHOLDERS.map((p) => (
                          <button
                            key={p.tag}
                            type="button"
                            onClick={() => copyToClipboard(p.tag)}
                            title={p.label}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#161618] hover:bg-[#1c1c1f] border border-white/[0.06] text-left transition-colors cursor-pointer group"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono text-zinc-200 truncate">{p.tag}</div>
                              <div className="text-[10px] text-zinc-500 truncate">{p.label}</div>
                            </div>
                            {copiedTag === p.tag ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Copy className="w-3 h-3 text-zinc-600 group-hover:text-zinc-300 shrink-0" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Aksiyon Butonu (Yalnızca V2 Container formatında) */}
                    <div className="pt-3 border-t border-white/[0.06] space-y-3">
                      {settings.messageType !== 'CONTAINER' ? (
                        <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] text-[11px] text-zinc-400">
                          Aksiyon / Link butonu eklemek için format olarak <strong className="text-zinc-200">V2 (Container)</strong> seçmelisiniz.
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <MousePointerClick className="w-4 h-4 text-zinc-400" />
                              <span className="text-xs font-medium text-zinc-200">Aksiyon / Link Butonu</span>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={settings.hasButton}
                              onClick={() => setSettings((prev) => ({ ...prev, hasButton: !prev.hasButton }))}
                              className={`relative inline-flex h-5 w-9 p-0.5 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none ${
                                settings.hasButton ? 'bg-white' : 'bg-zinc-700'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full shadow transition duration-200 ${
                                  settings.hasButton ? 'translate-x-4 bg-zinc-950' : 'translate-x-0 bg-white'
                                }`}
                              />
                            </button>
                          </div>

                          {settings.hasButton && (
                            <div className="space-y-2.5 animate-fadeIn">
                              <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">Buton Türü</label>
                                  <select
                                    value={settings.buttonType}
                                    onChange={(e) => setSettings({ ...settings, buttonType: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                  >
                                    <option value="LINK">Web Linki (URL)</option>
                                    <option value="ACTION">Etkileşim Butonu (Karşılama)</option>
                                  </select>
                                </div>

                                {settings.buttonType === 'ACTION' ? (
                                  <div>
                                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">Buton Rengi</label>
                                    <select
                                      value={settings.buttonStyle}
                                      onChange={(e) => setSettings({ ...settings, buttonStyle: e.target.value })}
                                      className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                    >
                                      <option value="PRIMARY">Primary (Mavi)</option>
                                      <option value="SUCCESS">Success (Yeşil)</option>
                                      <option value="SECONDARY">Secondary (Gri)</option>
                                      <option value="DANGER">Danger (Kırmızı)</option>
                                    </select>
                                  </div>
                                ) : (
                                  <div>
                                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">Buton Emojisi</label>
                                    <input
                                      type="text"
                                      value={settings.buttonEmoji}
                                      onChange={(e) => setSettings({ ...settings, buttonEmoji: e.target.value })}
                                      placeholder="🔗"
                                      className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                    />
                                  </div>
                                )}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">Buton Metni</label>
                                  <input
                                    type="text"
                                    value={settings.buttonText}
                                    onChange={(e) => setSettings({ ...settings, buttonText: e.target.value })}
                                    placeholder="Web Sitesini Ziyaret Et"
                                    className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                  />
                                </div>

                                {settings.buttonType === 'LINK' ? (
                                  <div>
                                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">Buton Linki (URL)</label>
                                    <input
                                      type="text"
                                      value={settings.buttonUrl}
                                      onChange={(e) => setSettings({ ...settings, buttonUrl: e.target.value })}
                                      placeholder="https://mrcaniwes.store"
                                      className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white font-mono outline-none"
                                    />
                                  </div>
                                ) : (
                                  <div>
                                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">Buton Emojisi</label>
                                    <input
                                      type="text"
                                      value={settings.buttonEmoji}
                                      onChange={(e) => setSettings({ ...settings, buttonEmoji: e.target.value })}
                                      placeholder="👋"
                                      className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-white/[0.06] text-[11px] text-zinc-500 flex items-center justify-between">
                <span>Botun en yüksek rolü verilecek rolün üstünde olmalıdır.</span>
              </div>
            </div>
          </div>

          {/* ================= SAĞ KOLON: CANLI ÖNİZLEME ================= */}
          <div className="lg:col-span-5 lg:sticky lg:top-5">
            <div className="h-7 mb-2 px-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Canlı Önizleme
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-zinc-300 text-[11px]">
                #{selectedChannel ? selectedChannel.name : 'sohbet'}
              </span>
            </div>

            <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-3">
              {/* Discord Mesaj Önizleme Kutusu */}
              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-4">
                {!settings.sendMessage ? (
                  <div className="text-center space-y-2 py-6">
                    <div className="w-10 h-10 rounded-full bg-[#1f1f23] border border-white/[0.08] text-zinc-300 flex items-center justify-center mx-auto">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-semibold text-white">Sessiz Rol Atama Modu</div>
                    <p className="text-[11px] text-zinc-400 max-w-xs mx-auto">
                      Katılan üyelere <strong className="text-zinc-200">{selectedRole ? `@${selectedRole.name}` : '@Üye'}</strong> rolü kanala mesaj atılmadan verilir.
                    </p>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#1f1f23] border border-white/10 flex items-center justify-center text-zinc-200 font-bold text-xs shrink-0">
                      M
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-xs text-white">Midnight Bot</span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#5865F2] text-white tracking-wide">
                          BOT
                        </span>
                        <span className="text-[10px] text-zinc-500">Bugün 20:40</span>
                      </div>

                      <div className="mt-1.5">
                        {/* 1. NORMAL */}
                        {settings.messageType === 'NORMAL' && (
                          <div className="text-xs text-zinc-200 leading-relaxed break-words whitespace-pre-wrap">
                            {renderContainerMarkdown(settings.normalContent)}
                          </div>
                        )}

                        {/* 2. EMBED */}
                        {settings.messageType === 'EMBED' && (
                          <div
                            className="rounded-xl bg-[#111113] border border-white/[0.06] p-3.5 border-l-4"
                            style={{ borderLeftColor: settings.embedColor || '#5865F2' }}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                {settings.embedTitle && (
                                  <h4 className="font-bold text-xs text-white mb-1.5 leading-snug">
                                    {parsePreviewText(settings.embedTitle)}
                                  </h4>
                                )}
                                <div className="text-[11px] text-zinc-300 leading-relaxed break-words whitespace-pre-wrap">
                                  {renderContainerMarkdown(settings.embedDescription)}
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
                                  className="w-10 h-10 rounded-full border border-white/10 shrink-0 object-cover"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    if (e.currentTarget.nextElementSibling) {
                                      e.currentTarget.nextElementSibling.style.display = 'flex';
                                    }
                                  }}
                                />
                              ) : null}
                              <div
                                className={`w-10 h-10 rounded-full bg-[#1f1f23] text-zinc-300 font-bold text-xs shrink-0 ${
                                  user?.avatar ? 'hidden' : 'flex'
                                } items-center justify-center`}
                              >
                                {user?.username?.[0]?.toUpperCase() || 'Ü'}
                              </div>
                            </div>

                            {settings.embedFooter && (
                              <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex items-center gap-1.5 text-[10px] text-zinc-500">
                                {guild?.icon && (
                                  <img
                                    src={
                                      guild.icon.startsWith('http')
                                        ? guild.icon
                                        : `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=64`
                                    }
                                    alt=""
                                    className="w-3.5 h-3.5 rounded-full object-cover"
                                    onError={(e) => (e.currentTarget.style.display = 'none')}
                                  />
                                )}
                                <span>{parsePreviewText(settings.embedFooter)}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* 3. CONTAINER (COMPONENTS V2) */}
                        {settings.messageType === 'CONTAINER' && (
                          <div className="space-y-2">
                            {settings.outsideText && (
                              <div className="text-xs text-zinc-200 font-medium">
                                <span className="bg-[#5865F2]/20 text-[#c9cdfb] px-1 rounded">
                                  {parsePreviewText(settings.outsideText)}
                                </span>
                              </div>
                            )}

                            <div
                              className="rounded-xl bg-[#111113] border border-white/[0.06] p-3.5 border-l-4 space-y-2"
                              style={{ borderLeftColor: settings.embedColor || '#5865F2' }}
                            >
                              {settings.containerTitle && (
                                <h4 className="font-bold text-xs text-white leading-snug">
                                  {parsePreviewText(settings.containerTitle)}
                                </h4>
                              )}

                              <div className="text-[11px] text-zinc-300 leading-relaxed break-words whitespace-pre-wrap">
                                {renderContainerMarkdown(settings.containerText)}
                              </div>

                              {settings.containerSubText && (
                                <div className="pt-1 border-t border-white/[0.06] text-[10px] text-zinc-400 italic">
                                  {parsePreviewText(settings.containerSubText)}
                                </div>
                              )}
                            </div>

                            {settings.hasButton && (settings.buttonText || settings.buttonEmoji) && (
                              <div>
                                <button
                                  type="button"
                                  className={`px-3.5 py-1.5 rounded-lg text-[11px] font-semibold text-white flex items-center gap-1.5 ${
                                    settings.buttonType === 'LINK'
                                      ? 'bg-zinc-700'
                                      : settings.buttonStyle === 'SUCCESS'
                                      ? 'bg-emerald-600'
                                      : settings.buttonStyle === 'SECONDARY'
                                      ? 'bg-zinc-700'
                                      : settings.buttonStyle === 'DANGER'
                                      ? 'bg-rose-600'
                                      : 'bg-[#5865F2]'
                                  }`}
                                >
                                  {settings.buttonEmoji && <span>{settings.buttonEmoji}</span>}
                                  <span>{parsePreviewText(settings.buttonText) || 'Aramıza Hoş Geldin!'}</span>
                                  {settings.buttonType === 'LINK' && (
                                    <ExternalLink className="w-3 h-3 text-white/75" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Alt Özet Çubuğu */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-500 flex items-center justify-between gap-2">
                <span className="truncate">
                  Rol:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {selectedRole ? `@${selectedRole.name}` : 'Seçilmedi'}
                  </strong>
                </span>
                <span className="font-mono text-zinc-400 shrink-0">
                  {settings.messageType === 'CONTAINER'
                    ? 'Components V2'
                    : settings.messageType === 'EMBED'
                    ? 'Embed'
                    : 'Normal'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
