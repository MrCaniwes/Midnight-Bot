'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Send,
  ArrowLeft,
  Sparkles,
  MessageSquare,
  FileText,
  Layers,
  CheckCircle2,
  Plus,
  Trash2,
  Edit3,
  Copy,
  ExternalLink,
  RefreshCw,
  Hash,
  AlertCircle,
  Check,
  Globe,
  Sliders,
  History,
  Info,
  ChevronRight,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import { usePanel } from '@/components/dashboard/PanelProvider';

export default function CustomMessageSenderPage() {
  const { confirm, failLoad } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [resultNotice, setResultNotice] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [editTarget, setEditTarget] = useState(null); // When editing an existing message

  // Active view tab: 'editor' | 'history'
  const [activeTab, setActiveTab] = useState('editor');
  const [editorSubTab, setEditorSubTab] = useState('content'); // 'content' | 'extras'

  const containerTextareaRef = useRef(null);

  // Form State
  const [formData, setFormData] = useState({
    name: 'Sunucu Bilgilendirmesi',
    channelId: '',
    messageType: 'CONTAINER', // 'NORMAL' | 'EMBED' | 'CONTAINER'

    // Normal message
    normalContent: 'Sunucumuza hoş geldiniz! Kurallarımıza ve etkinliklerimize göz atmayı unutmayın. 🎉',

    // Embed message
    embedTitle: '📢 Önemli Duyuru & Bilgilendirme',
    embedDescription:
      'Sunucumuzla ilgili tüm güncel kurallar, duyurular ve yenilikler burada paylaşılacaktır.\n\nKeyifli sohbetler dileriz!',
    embedColor: '#5865F2',
    embedAuthor: '',
    embedFooter: 'Midnight Network • Duyuru Sistemi',
    embedImage: '',
    embedThumbnail: '',

    // Container (Components V2)
    containerTitle: '📢 Sunucu Bilgilendirmesi & Duyuru',
    containerText:
      'Sunucumuza hoş geldiniz! Kurallarımıza ve etkinliklerimize göz atmayı unutmayın.\n---\n• **Kural 1:** Sohbet kanallarında saygılı ve nazik olun.\n• **Kural 2:** Spam, reklam ve istenmeyen link paylaşımı yasaktır.\n---\nHerhangi bir sorunda yetkili ekibimizle iletişime geçebilirsiniz.',
    containerSubText: '*Midnight Network • Resmi Bilgilendirme Kutusu*',
    containerColor: '#5865F2',

    // Buttons
    hasButton: true,
    buttonType: 'LINK', // 'LINK' | 'ACTION'
    buttonText: 'Web Sitemizi Ziyaret Et',
    buttonEmoji: '🌐',
    buttonStyle: 'PRIMARY',
    buttonUrl: 'https://mrcaniwes.store',
  });

  // Load guild details and custom messages
  const loadData = async () => {
    if (!guildId) return;
    try {
      // 1. Fetch guild details
      const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
      if (detailsRes.ok) {
        const dData = await detailsRes.json();
        setGuildDetails(dData);
        if (dData.textChannels && dData.textChannels.length > 0 && !formData.channelId) {
          setFormData((prev) => ({
            ...prev,
            channelId: prev.channelId || dData.textChannels[0].id,
          }));
        }
      }

      // 2. Fetch custom messages
      const msgRes = await fetch(`/api/guilds/${guildId}/messages`);
      if (msgRes.ok) {
        const mData = await msgRes.json();
        if (Array.isArray(mData.messages)) {
          setMessages(mData.messages);
        }
      } else {
        failLoad();
      }
    } catch (err) {
      console.error('Veri yükleme hatası:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [guildId]);

  // Handle Send or Update
  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!guildId) return;

    if (!formData.channelId) {
      setResultNotice({ type: 'error', message: 'Lütfen mesajın gönderileceği bir metin kanalı seçin!' });
      return;
    }

    setActionLoading(true);
    setResultNotice(null);

    const isEdit = Boolean(editTarget);
    const payload = {
      action: isEdit ? 'edit' : 'send',
      id: editTarget?.id,
      messageId: editTarget?.messageId,
      ...formData,
    };

    try {
      const res = await fetch(`/api/guilds/${guildId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'İşlem sırasında bir hata meydana geldi.');
      }

      setResultNotice({
        type: 'success',
        message: isEdit
          ? 'Mesaj Discord üzerinde başarıyla güncellendi!'
          : 'Mesaj başarıyla seçilen kanala gönderildi!',
      });

      // Reload list
      await loadData();

      if (isEdit) {
        setEditTarget(null);
      }
    } catch (err) {
      setResultNotice({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  // Start editing a message
  const handleStartEdit = (msg) => {
    setEditTarget(msg);
    setFormData({
      name: msg.name || 'Özel Mesaj',
      channelId: msg.channelId,
      messageType: msg.messageType || 'CONTAINER',
      normalContent: msg.normalContent || '',
      embedTitle: msg.embedTitle || '',
      embedDescription: msg.embedDescription || '',
      embedColor: msg.embedColor || '#5865F2',
      embedAuthor: msg.embedAuthor || '',
      embedFooter: msg.embedFooter || '',
      embedImage: msg.embedImage || '',
      embedThumbnail: msg.embedThumbnail || '',
      containerTitle: msg.containerTitle || '',
      containerText: msg.containerText || '',
      containerSubText: msg.containerSubText || '',
      containerColor: msg.containerColor || '#5865F2',
      hasButton: Boolean(msg.hasButton),
      buttonType: msg.buttonType || 'LINK',
      buttonText: msg.buttonText || '',
      buttonEmoji: msg.buttonEmoji || '',
      buttonStyle: msg.buttonStyle || 'PRIMARY',
      buttonUrl: msg.buttonUrl || '',
    });
    setActiveTab('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setResultNotice({
      type: 'info',
      message: `"${msg.name || 'Mesaj'}" düzenleme modunda açıldı. Değişiklikleri yaptıktan sonra 'Discord'da Mesajı Güncelle' butonuna tıklayın.`,
    });
  };

  // Cancel edit
  const handleCancelEdit = () => {
    setEditTarget(null);
    setResultNotice(null);
  };

  // Delete message from Discord and DB
  const handleDelete = async (msg) => {
    const ok = await confirm({
      title: `"${msg.name || 'Bu mesaj'}" silinsin mi?`,
      text: 'Hem Discord kanalından hem de panelden kalıcı olarak silinir.',
      confirmLabel: 'Mesajı sil',
      danger: true,
    });
    if (!ok) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          id: msg.id,
          messageId: msg.messageId,
          channelId: msg.channelId,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Silme işlemi başarısız');
      }

      setResultNotice({ type: 'success', message: 'Mesaj Discord kanalından ve listeden başarıyla silindi.' });
      if (editTarget?.id === msg.id) {
        setEditTarget(null);
      }
      await loadData();
    } catch (err) {
      setResultNotice({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const insertContainerDivider = () => {
    const textarea = containerTextareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = formData.containerText;
    const before = text.substring(0, start);
    const after = text.substring(end, text.length);
    const divider = '\n---\n';
    const newText = before + divider + after;
    setFormData({ ...formData, containerText: newText });
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + divider.length, start + divider.length);
    }, 0);
  };

  const selectedChannel = guildDetails?.textChannels?.find((c) => c.id === formData.channelId);
  const colorPresets = ['#5865F2', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#EF4444', '#F59E0B', '#14B8A6'];

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* ================= KOMPAKT ÜST SEKME & AKSİYON ÇUBUĞU ================= */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#111113] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'editor'
                ? 'bg-white/10 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{editTarget ? 'Mesajı Düzenle' : 'Yeni Mesaj'}</span>
            {editTarget && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[11px] font-medium">
                Düzenleme
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'history'
                ? 'bg-white/10 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Geçmiş</span>
            <span className="px-1.5 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 text-[11px] tabular-nums">
              {messages.length}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {editTarget && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 text-xs font-medium transition-colors cursor-pointer"
            >
              İptal Et
            </button>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={actionLoading}
            className="bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {actionLoading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>İşleniyor...</span>
              </>
            ) : editTarget ? (
              <>
                <Edit3 className="w-3.5 h-3.5" />
                <span>Discord&apos;da Güncelle</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Mesajı Kanala Gönder</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Notice Banner */}
      {resultNotice && (
        <div
          className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium animate-fadeIn ${
            resultNotice.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : resultNotice.type === 'info'
              ? 'bg-white/[0.05] border-white/[0.12] text-zinc-200'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {resultNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : resultNotice.type === 'info' ? (
              <Info className="w-4 h-4 text-zinc-300 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{resultNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setResultNotice(null)}
            className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {activeTab === 'editor' ? (
        /* ==================== EDITOR & LIVE PREVIEW ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Sol Kolon: Mesaj Yapılandırması */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="h-7 mb-2 px-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                  Mesaj Yapılandırması
                </span>
                {editTarget && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-mono truncate">
                    ID: {editTarget.messageId}
                  </span>
                )}
              </div>

              {/* İç Alt Sekme Geçişi: İçerik / Buton & Medya */}
              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#111113] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setEditorSubTab('content')}
                  className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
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
                  className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                    editorSubTab === 'extras'
                      ? 'bg-white/10 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span>Buton & Medya</span>
                  {formData.messageType !== 'NORMAL' && formData.hasButton && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex-1 bg-[#111113] border border-white/[0.08] rounded-2xl p-4 space-y-3.5 flex flex-col justify-between">
              <div className="space-y-3.5">
                {/* Kompakt Üst Şerit: Tanım + Kanal + Format */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-4">
                    <label htmlFor="messages-alan-1" className="block text-[12px] font-medium text-zinc-400 mb-1">
                      Mesaj Tanımı
                    </label>
                    <input id="messages-alan-1"
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Örn: Duyuru #1"
                      className="w-full h-[34px] px-3 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white placeholder-zinc-600 outline-none transition-colors"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label htmlFor="messages-alan-2" className="block text-[12px] font-medium text-zinc-400 mb-1">
                      Hedef Kanal
                    </label>
                    <select id="messages-alan-2"
                      value={formData.channelId}
                      onChange={(e) => setFormData({ ...formData, channelId: e.target.value })}
                      disabled={Boolean(editTarget)}
                      className={`w-full h-[34px] px-3 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none transition-colors ${
                        editTarget ? 'opacity-60 cursor-not-allowed' : 'focus:border-white/25'
                      }`}
                    >
                      <option value="">Kanal seçin...</option>
                      {guildDetails?.textChannels?.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          #{ch.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[12px] font-medium text-zinc-400 mb-1">
                      Format
                    </label>
                    <div className="h-[34px] p-0.5 rounded-xl bg-[#161618] border border-white/[0.08] grid grid-cols-3 gap-0.5">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, messageType: 'NORMAL' })}
                        className={`rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                          formData.messageType === 'NORMAL'
                            ? 'bg-white/10 text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        Normal
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, messageType: 'EMBED' })}
                        className={`rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                          formData.messageType === 'EMBED'
                            ? 'bg-white/10 text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        Embed
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, messageType: 'CONTAINER' })}
                        className={`rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                          formData.messageType === 'CONTAINER'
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
                    {formData.messageType === 'NORMAL' && (
                      <div className="space-y-1.5">
                        <label htmlFor="messages-alan-3" className="block text-[12px] font-medium text-zinc-400">
                          Düz Metin İçeriği
                        </label>
                        <textarea id="messages-alan-3"
                          rows={7}
                          value={formData.normalContent}
                          onChange={(e) => setFormData({ ...formData, normalContent: e.target.value })}
                          placeholder="Mesajınızı buraya yazın..."
                          className="w-full p-3 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white placeholder-zinc-600 outline-none transition-colors leading-relaxed"
                        />
                      </div>
                    )}

                    {formData.messageType === 'EMBED' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-8">
                            <label htmlFor="messages-alan-4" className="block text-[12px] font-medium text-zinc-400 mb-1">Embed Başlığı</label>
                            <input id="messages-alan-4"
                              type="text"
                              value={formData.embedTitle}
                              onChange={(e) => setFormData({ ...formData, embedTitle: e.target.value })}
                              placeholder="Başlık girin..."
                              className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                            />
                          </div>

                          <div className="sm:col-span-4">
                            <label className="block text-[12px] font-medium text-zinc-400 mb-1">Renk</label>
                            <div className="flex items-center gap-1.5">
                              <input aria-label="Renk seç"
                                type="color"
                                value={formData.embedColor}
                                onChange={(e) => setFormData({ ...formData, embedColor: e.target.value })}
                                className="w-8 h-8 rounded-lg bg-transparent border-none cursor-pointer shrink-0"
                              />
                              <input aria-label="Renk kodu (Hex)"
                                type="text"
                                value={formData.embedColor}
                                onChange={(e) => setFormData({ ...formData, embedColor: e.target.value })}
                                className="w-full px-2.5 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white font-mono outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label htmlFor="messages-alan-5" className="block text-[12px] font-medium text-zinc-400 mb-1">Açıklama / İçerik</label>
                          <textarea id="messages-alan-5"
                            rows={5}
                            value={formData.embedDescription}
                            onChange={(e) => setFormData({ ...formData, embedDescription: e.target.value })}
                            placeholder="Markdown destekli açıklama..."
                            className="w-full p-3 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none leading-relaxed"
                          />
                        </div>

                        <div>
                          <label htmlFor="messages-alan-6" className="block text-[12px] font-medium text-zinc-400 mb-1">Alt Bilgi (Footer)</label>
                          <input id="messages-alan-6"
                            type="text"
                            value={formData.embedFooter}
                            onChange={(e) => setFormData({ ...formData, embedFooter: e.target.value })}
                            placeholder="Footer metni..."
                            className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {formData.messageType === 'CONTAINER' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-7">
                            <label htmlFor="messages-alan-7" className="block text-[12px] font-medium text-zinc-400 mb-1">Container Başlığı</label>
                            <input id="messages-alan-7"
                              type="text"
                              value={formData.containerTitle}
                              onChange={(e) => setFormData({ ...formData, containerTitle: e.target.value })}
                              placeholder="Başlık girin..."
                              className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                            />
                          </div>

                          <div className="sm:col-span-5">
                            <label className="block text-[12px] font-medium text-zinc-400 mb-1">Vurgu Rengi</label>
                            <div className="flex items-center gap-1.5">
                              <input aria-label="Renk seç"
                                type="color"
                                value={formData.containerColor}
                                onChange={(e) => setFormData({ ...formData, containerColor: e.target.value })}
                                className="w-7 h-8 rounded-lg bg-transparent border-none cursor-pointer shrink-0"
                              />
                              <input aria-label="Renk kodu (Hex)"
                                type="text"
                                value={formData.containerColor}
                                onChange={(e) => setFormData({ ...formData, containerColor: e.target.value })}
                                className="w-20 px-2 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-[12px] text-white font-mono outline-none"
                              />
                              <div className="flex items-center gap-1">
                                {colorPresets.slice(0, 4).map((c) => (
                                  <button aria-label={`Renk ${c}`}
                                    key={c}
                                    type="button"
                                    onClick={() => setFormData({ ...formData, containerColor: c })}
                                    style={{ backgroundColor: c }}
                                    className={`w-3.5 h-3.5 rounded-full cursor-pointer ${
                                      formData.containerColor.toLowerCase() === c.toLowerCase()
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
                            <label className="text-[12px] font-medium text-zinc-400">Ana Metin (Gövde)</label>
                            <button
                              type="button"
                              onClick={insertContainerDivider}
                              className="px-2 py-0.5 rounded-md bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 text-[11px] font-medium transition-colors cursor-pointer"
                            >
                              + Ayırıcı (---)
                            </button>
                          </div>
                          <textarea aria-label="Mesaj metnini yazın... Boş satıra --- koyarak bölücü çizgi ekleyebilirsiniz."
                            ref={containerTextareaRef}
                            rows={5}
                            value={formData.containerText}
                            onChange={(e) => setFormData({ ...formData, containerText: e.target.value })}
                            placeholder="Mesaj metnini yazın... Boş satıra --- koyarak bölücü çizgi ekleyebilirsiniz."
                            className="w-full p-3 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none leading-relaxed"
                          />
                        </div>

                        <div>
                          <label htmlFor="messages-alan-8" className="block text-[12px] font-medium text-zinc-400 mb-1">Alt Bilgi (Footer)</label>
                          <input id="messages-alan-8"
                            type="text"
                            value={formData.containerSubText}
                            onChange={(e) => setFormData({ ...formData, containerSubText: e.target.value })}
                            placeholder="*Midnight Network • Resmi Duyuru*"
                            className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-white/25 text-xs text-white outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ALT SEKME 2: BUTON & MEDYA */}
                {editorSubTab === 'extras' && (
                  <div className="pt-3 border-t border-white/[0.06] space-y-4">
                    {formData.messageType === 'NORMAL' ? (
                      <div className="p-6 rounded-xl bg-[#161618] border border-white/[0.06] text-center space-y-1.5">
                        <p className="text-xs font-medium text-zinc-300">
                          Normal düz metin formatında buton veya görsel alanı bulunmaz.
                        </p>
                        <p className="text-[12px] text-zinc-500">
                          Üstten <strong className="text-zinc-300">Embed</strong> veya <strong className="text-zinc-300">V2</strong> seçerek buton ve görsel ekleyebilirsiniz.
                        </p>
                      </div>
                    ) : (
                      <>
                        {/* Buton Aç / Kapa */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Globe className="w-4 h-4 text-zinc-400" />
                            <span className="text-xs font-medium text-zinc-200">Etkileşim / Bağlantı Butonu</span>
                          </div>
                          <ToggleSwitch label="Etkileşim / Bağlantı Butonu" enabled={formData.hasButton} onClick={() => setFormData((prev) => ({ ...prev, hasButton: !prev.hasButton }))} />
                        </div>

                        {formData.hasButton && (
                          <div className="space-y-2.5 animate-fadeIn">
                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label htmlFor="messages-alan-9" className="block text-[12px] font-medium text-zinc-400 mb-1">Buton Türü</label>
                                <select id="messages-alan-9"
                                  value={formData.buttonType}
                                  onChange={(e) => setFormData({ ...formData, buttonType: e.target.value })}
                                  className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                >
                                  <option value="LINK">Bağlantı URL Butonu (Link)</option>
                                  <option value="ACTION">Discord Tıklama Butonu</option>
                                </select>
                              </div>

                              <div>
                                <label htmlFor="messages-alan-10" className="block text-[12px] font-medium text-zinc-400 mb-1">Buton Stili</label>
                                <select id="messages-alan-10"
                                  value={formData.buttonStyle}
                                  onChange={(e) => setFormData({ ...formData, buttonStyle: e.target.value })}
                                  className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                >
                                  <option value="PRIMARY">Mavi / Blurple (Primary)</option>
                                  <option value="SUCCESS">Yeşil (Success)</option>
                                  <option value="SECONDARY">Gri (Secondary)</option>
                                  <option value="DANGER">Kırmızı (Danger)</option>
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5">
                              <div>
                                <label htmlFor="messages-alan-11" className="block text-[12px] font-medium text-zinc-400 mb-1">Emoji</label>
                                <input id="messages-alan-11"
                                  type="text"
                                  value={formData.buttonEmoji}
                                  onChange={(e) => setFormData({ ...formData, buttonEmoji: e.target.value })}
                                  placeholder="🌐"
                                  className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                />
                              </div>

                              <div className="col-span-2">
                                <label htmlFor="messages-alan-12" className="block text-[12px] font-medium text-zinc-400 mb-1">Buton Metni</label>
                                <input id="messages-alan-12"
                                  type="text"
                                  value={formData.buttonText}
                                  onChange={(e) => setFormData({ ...formData, buttonText: e.target.value })}
                                  placeholder="Web Sitesini Aç"
                                  className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                                />
                              </div>
                            </div>

                            {formData.buttonType === 'LINK' && (
                              <div>
                                <label htmlFor="messages-alan-13" className="block text-[12px] font-medium text-zinc-400 mb-1">Hedef URL Bağlantısı</label>
                                <input id="messages-alan-13"
                                  type="url"
                                  value={formData.buttonUrl}
                                  onChange={(e) => setFormData({ ...formData, buttonUrl: e.target.value })}
                                  placeholder="https://..."
                                  className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white font-mono outline-none"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {formData.messageType === 'EMBED' && (
                          <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label htmlFor="messages-alan-14" className="block text-[12px] font-medium text-zinc-400 mb-1">Thumbnail URL</label>
                              <input id="messages-alan-14"
                                type="text"
                                value={formData.embedThumbnail}
                                onChange={(e) => setFormData({ ...formData, embedThumbnail: e.target.value })}
                                placeholder="https://..."
                                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                              />
                            </div>
                            <div>
                              <label htmlFor="messages-alan-15" className="block text-[12px] font-medium text-zinc-400 mb-1">Büyük Görsel URL</label>
                              <input id="messages-alan-15"
                                type="text"
                                value={formData.embedImage}
                                onChange={(e) => setFormData({ ...formData, embedImage: e.target.value })}
                                placeholder="https://..."
                                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-white outline-none"
                              />
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[12px] text-zinc-500">
                <span>Değişiklikler sağda anlık önizlenir.</span>
                <span className="font-mono">
                  {formData.messageType === 'CONTAINER' ? 'Components V2' : formData.messageType === 'EMBED' ? 'Embed' : 'Normal'}
                </span>
              </div>
            </div>
          </div>

          {/* Sağ Kolon: Canlı Discord Önizlemesi */}
          <div className="lg:col-span-5 lg:sticky lg:top-5">
            <div className="h-7 mb-2 px-1 flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                Canlı Önizleme
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-zinc-300 text-[12px]">
                #{selectedChannel?.name || 'kanal-secilmedi'}
              </span>
            </div>

            <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-3">
              {/* Discord Sohbet Simülasyon Alanı */}
              <div className="bg-[#161618] border border-white/[0.06] rounded-xl p-4 space-y-3">
                {/* Bot Profil Başlığı */}
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#1f1f23] border border-white/10 flex items-center justify-center text-zinc-200 font-bold text-xs shrink-0">
                    M
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white">Midnight Bot</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[10px] font-bold uppercase tracking-wider">
                      BOT
                    </span>
                    <span className="text-[11px] text-zinc-500">Bugün 14:30</span>
                  </div>
                </div>

                {/* 1. Normal Text Message Simulation */}
                {formData.messageType === 'NORMAL' && (
                  <div className="text-xs text-zinc-200 pl-10 whitespace-pre-wrap leading-relaxed">
                    {formData.normalContent || '(Mesaj içeriği boş)'}
                  </div>
                )}

                {/* 2. Rich Embed Simulation */}
                {formData.messageType === 'EMBED' && (
                  <div className="ml-10">
                    <div
                      className="rounded-xl bg-[#111113] border border-white/[0.06] border-l-4 p-3.5 space-y-2"
                      style={{ borderLeftColor: formData.embedColor || '#5865F2' }}
                    >
                      {formData.embedTitle && (
                        <div className="text-xs font-bold text-white">{formData.embedTitle}</div>
                      )}
                      {formData.embedDescription && (
                        <div className="text-[12px] text-zinc-300 whitespace-pre-wrap leading-relaxed">
                          {formData.embedDescription}
                        </div>
                      )}
                      {formData.embedImage && (
                        <div className="pt-1">
                          <img
                            src={formData.embedImage}
                            alt="embed preview"
                            className="max-h-48 rounded-lg object-cover border border-white/[0.08]"
                            onError={(e) => (e.target.style.display = 'none')}
                          />
                        </div>
                      )}
                      {formData.embedFooter && (
                        <div className="text-[11px] text-zinc-500 pt-1.5 border-t border-white/[0.06]">
                          {formData.embedFooter}
                        </div>
                      )}
                    </div>

                    {formData.hasButton && (formData.buttonText || formData.buttonEmoji) && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold text-white flex items-center gap-1.5 ${
                            formData.buttonStyle === 'SUCCESS'
                              ? 'bg-emerald-600'
                              : formData.buttonStyle === 'SECONDARY'
                              ? 'bg-zinc-700'
                              : formData.buttonStyle === 'DANGER'
                              ? 'bg-rose-600'
                              : 'bg-[#5865F2]'
                          }`}
                        >
                          {formData.buttonEmoji && <span>{formData.buttonEmoji}</span>}
                          <span>{formData.buttonText || 'Git'}</span>
                          {formData.buttonType === 'LINK' && <ExternalLink className="w-3 h-3 opacity-75" />}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Components V2 Container Simulation */}
                {formData.messageType === 'CONTAINER' && (
                  <div className="ml-10">
                    <div
                      className="rounded-xl bg-[#111113] border border-white/[0.06] border-l-4 p-4 space-y-2.5"
                      style={{ borderLeftColor: formData.containerColor || '#5865F2' }}
                    >
                      {formData.containerTitle && (
                        <div className="text-xs font-bold text-white flex items-center gap-2">
                          <span>{formData.containerTitle}</span>
                        </div>
                      )}

                      {formData.containerText ? (
                        formData.containerText.split(/\n?---\n?/g).map((section, idx, arr) => (
                          <React.Fragment key={idx}>
                            <div className="text-[12px] text-zinc-300 whitespace-pre-wrap leading-relaxed">
                              {section.trim()}
                            </div>
                            {idx < arr.length - 1 && <div className="border-t border-white/[0.07] my-2" />}
                          </React.Fragment>
                        ))
                      ) : (
                        <div className="text-[12px] text-zinc-500 italic">(İçerik boş)</div>
                      )}

                      {formData.containerSubText && (
                        <>
                          <div className="border-t border-white/[0.07] my-2" />
                          <div className="text-[11px] text-zinc-400 italic">
                            {formData.containerSubText}
                          </div>
                        </>
                      )}

                      {formData.hasButton && (formData.buttonText || formData.buttonEmoji) && (
                        <div className="pt-1">
                          <button
                            type="button"
                            className={`w-full py-2 px-3 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 ${
                              formData.buttonStyle === 'SUCCESS'
                                ? 'bg-emerald-600'
                                : formData.buttonStyle === 'SECONDARY'
                                ? 'bg-zinc-700'
                                : formData.buttonStyle === 'DANGER'
                                ? 'bg-rose-600'
                                : 'bg-[#5865F2]'
                            }`}
                          >
                            {formData.buttonEmoji && <span>{formData.buttonEmoji}</span>}
                            <span>{formData.buttonText || 'Git'}</span>
                            {formData.buttonType === 'LINK' && <ExternalLink className="w-3.5 h-3.5 opacity-80" />}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Alt Bilgi Çubuğu */}
              <div className="pt-3 border-t border-white/[0.06] text-[12px] text-zinc-500 flex items-center justify-between">
                <span>
                  Hedef:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {selectedChannel ? `#${selectedChannel.name}` : 'Kanal Seçilmedi'}
                  </strong>
                </span>
                <span className="font-mono text-zinc-400">
                  {formData.messageType === 'CONTAINER'
                    ? 'Components V2'
                    : formData.messageType === 'EMBED'
                    ? 'Embed'
                    : 'Normal Metin'}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== SENT MESSAGES HISTORY ==================== */
        <div className="space-y-3">
          <div className="h-6 px-1 flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
              Gönderilen Mesajlar
            </span>
            <span className="text-xs text-zinc-500 tabular-nums">
              Toplam {messages.length} kayıt
            </span>
          </div>

          {messages.length === 0 ? (
            <div className="p-10 text-center rounded-2xl bg-[#111113] border border-white/[0.08] space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#161618] border border-white/[0.08] text-zinc-400 flex items-center justify-center mx-auto">
                <Send className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">Henüz Mesaj Gönderilmedi</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                Editör sekmesinden normal, embed veya Components V2 formatında tek seferlik mesaj gönderebilirsiniz.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {messages.map((msg) => {
                const targetCh = guildDetails?.textChannels?.find((c) => c.id === msg.channelId);
                return (
                  <div
                    key={msg.id}
                    className="p-4 rounded-2xl bg-[#111113] border border-white/[0.08] hover:border-white/[0.16] transition-colors space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-white truncate">{msg.name || 'Özel Mesaj'}</h3>
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.08] text-zinc-300 text-[11px] font-medium uppercase shrink-0">
                            {msg.messageType}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1">
                          <span className="flex items-center gap-1 text-zinc-300">
                            <Hash className="w-3 h-3 text-zinc-500" />
                            {targetCh ? targetCh.name : msg.channelId}
                          </span>
                          <span className="text-zinc-600">•</span>
                          <span className="text-[12px] text-zinc-500">
                            {new Date(msg.createdAt).toLocaleString('tr-TR')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(msg)}
                          title="Mesajı Düzenle"
                          className="p-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(msg)}
                          title="Mesajı Sil"
                          className="p-1.5 rounded-lg bg-[#18181b] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] text-xs text-zinc-300 line-clamp-2">
                      {msg.messageType === 'CONTAINER'
                        ? msg.containerText || msg.containerTitle
                        : msg.messageType === 'EMBED'
                        ? msg.embedDescription || msg.embedTitle
                        : msg.normalContent}
                    </div>

                    <div className="flex items-center justify-between text-[12px] text-zinc-500 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.messageId, msg.id)}
                        className="flex items-center gap-1 hover:text-zinc-200 transition-colors font-mono cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>ID: {msg.messageId}</span>
                        {copiedId === msg.id && <span className="text-emerald-400 font-sans font-semibold">✓</span>}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartEdit(msg)}
                        className="text-zinc-300 hover:text-white font-medium transition-colors cursor-pointer"
                      >
                        Düzenle →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
