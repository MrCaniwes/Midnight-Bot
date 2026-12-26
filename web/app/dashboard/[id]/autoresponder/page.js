'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import {
  ExternalLink,
  Save,
  CheckCircle2,
  Copy,
  Hash,
  AlertCircle,
  Eye,
  Plus,
  Trash2,
  Edit2,
  X,
  Check,
  CornerDownRight,
  Send,
  RefreshCw,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import { usePanel } from '@/components/dashboard/PanelProvider';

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
  { tag: '<kanaladı>', label: 'Kanal Adı' },
];

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-zinc-300 mb-1.5';

function AccentColorControl({ label, value, onChange }) {
  return (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#161618] border border-white/[0.08]">
          <input aria-label="Renk seç"
            type="color"
            value={value || '#5865F2'}
            onChange={(e) => onChange(e.target.value)}
            className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
          />
          <input aria-label="Renk kodu (Hex)"
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            className="w-16 bg-transparent text-[12px] font-mono text-zinc-200 uppercase focus:outline-none"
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

export default function AutoResponderPage() {
  const { toast, failLoad } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [user, setUser] = useState(null);
  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);

  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [copiedTag, setCopiedTag] = useState(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editorTab, setEditorTab] = useState('trigger'); // 'trigger' | 'response'
  const [formData, setFormData] = useState({
    trigger: 'sa',
    matchType: 'EXACT',
    caseSensitive: false,
    enabled: true,
    channelScope: 'ALL',
    channelIds: '',
    replyType: 'REPLY',
    messageType: 'NORMAL',
    normalContent: 'Aleyküm selam, hoş geldin! 👋',
    embedTitle: '👋 Selam!',
    embedDescription: 'Aleyküm selam <kullanıcıetiket>, sunucumuza hoş geldin!',
    embedColor: '#5865F2',
    embedFooter: 'Midnight Oto-Cevaplayıcı',
    containerTitle: '🤖 Otomatik Yanıt',
    containerText: 'Aleyküm selam <kullanıcıetiket>!\n---\nKeyifli sohbetler dileriz.',
    containerSubText: '*Midnight Network • Oto-Cevap*',
    hasButton: false,
    buttonType: 'ACTION',
    buttonText: 'Bilgi',
    buttonEmoji: 'ℹ️',
    buttonStyle: 'PRIMARY',
    buttonUrl: 'https://mrcaniwes.store',
  });

  const [previewData, setPreviewData] = useState(formData);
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

        const res = await fetch(`/api/guilds/${guildId}/autoresponder`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items)) {
            setItems(data.items);
            if (data.items.length > 0) {
              setPreviewData(data.items[0]);
            }
          }
        } else {
          failLoad();
        }
      } catch (err) {
        console.error('Veri yükleme hatası:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [guildId]);

  // Kayıt başarısızsa liste önceki hâline döner; ekranda kaydedilmemiş kural kalmaz.
  const handleSaveAll = async (newItems, previousItems = items) => {
    if (!guildId) return;
    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/autoresponder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: newItems }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSaveStatus({
          type: data.warning ? 'warning' : 'success',
          message: data.warning || 'Oto-cevaplayıcı kuralları kaydedildi.',
        });
        notifyModuleStatus('autoresponder', newItems.some((it) => it.enabled));
        return true;
      } else {
        setItems(previousItems);
        setSaveStatus({ type: 'error', message: data.error || 'Kayıt sırasında hata oluştu.' });
      }
    } catch (err) {
      setItems(previousItems);
      setSaveStatus({ type: 'error', message: 'Bağlantı hatası: ' + err.message });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveStatus(null), 4000);
    }
    return false;
  };

  const updateFormAndPreview = (patch) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    setPreviewData((prev) => ({ ...prev, ...patch }));
  };

  const handleOpenCreate = () => {
    const blank = {
      id: `ar_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      trigger: '',
      matchType: 'EXACT',
      caseSensitive: false,
      enabled: true,
      channelScope: 'ALL',
      channelIds: '',
      replyType: 'REPLY',
      messageType: 'CONTAINER',
      normalContent: 'Aleyküm selam, hoş geldin! 👋',
      embedTitle: '👋 Selam!',
      embedDescription: 'Aleyküm selam <kullanıcıetiket>, sunucumuza hoş geldin!',
      embedColor: '#5865F2',
      embedFooter: 'Midnight Oto-Cevaplayıcı',
      containerTitle: '🤖 Otomatik Yanıt',
      containerText: 'Aleyküm selam <kullanıcıetiket>!\n---\nKeyifli sohbetler dileriz.',
      containerSubText: '*Midnight Network • Oto-Cevap*',
      hasButton: false,
      buttonType: 'ACTION',
      buttonText: 'Bilgi',
      buttonEmoji: 'ℹ️',
      buttonStyle: 'PRIMARY',
      buttonUrl: 'https://mrcaniwes.store',
    };
    setFormData(blank);
    setPreviewData(blank);
    setEditingId(null);
    setEditorTab('trigger');
    setIsEditing(true);
  };

  const handleOpenEdit = (item) => {
    setFormData({ ...item });
    setPreviewData({ ...item });
    setEditingId(item.id);
    setEditorTab('trigger');
    setIsEditing(true);
  };

  const handleSaveForm = async () => {
    if (!formData.trigger.trim()) {
      toast('Lütfen bir tetikleyici kelime girin.');
      return;
    }

    let updatedList = [];
    if (editingId) {
      updatedList = items.map((it) => (it.id === editingId ? { ...formData } : it));
    } else {
      const newItem = {
        ...formData,
        id: formData.id || `ar_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      };
      updatedList = [...items, newItem];
    }

    setItems(updatedList);
    setPreviewData(formData);
    if (!(await handleSaveAll(updatedList))) return; // Form açık kalır, yazılanlar kaybolmaz.
    setIsEditing(false);
    setEditingId(null);
  };

  const handleDeleteItem = (id) => {
    const updated = items.filter((it) => it.id !== id);
    setItems(updated);
    if (previewData?.id === id && updated.length > 0) {
      setPreviewData(updated[0]);
    }
    handleSaveAll(updated);
  };

  const handleToggleEnabled = (id) => {
    const updated = items.map((it) => (it.id === id ? { ...it, enabled: !it.enabled } : it));
    setItems(updated);
    handleSaveAll(updated);
  };

  const copyToClipboard = (tag) => {
    navigator.clipboard.writeText(tag);
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(null), 1500);
  };

  const handleInsertSeparator = () => {
    const textarea = containerTextareaRef.current;
    if (!textarea) {
      const next = formData.containerText ? `${formData.containerText}\n---\n` : '---\n';
      updateFormAndPreview({ containerText: next });
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = formData.containerText || '';
    const updated = current.substring(0, start) + '\n---\n' + current.substring(end);

    updateFormAndPreview({ containerText: updated });
    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + 5;
    }, 50);
  };

  const handleToggleSpoiler = () => {
    const textarea = containerTextareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = formData.containerText || '';

    const updated =
      start !== end
        ? current.substring(0, start) + `||${current.substring(start, end)}||` + current.substring(end)
        : current.substring(0, start) + '||spoiler||' + current.substring(end);

    updateFormAndPreview({ containerText: updated });
  };

  const guild = guildDetails?.guild;
  const textChannels = guildDetails?.textChannels || [];

  const parsePreviewText = (text) => {
    if (!text) return '';
    const memberName = user?.global_name || user?.username || 'MrCaniwes';
    const serverName = guild?.name || 'botdeneme';
    const memberCount = guild?.memberCount || 6;

    return text
      .replace(/<kullanıcıetiket>/gi, `@${memberName}`)
      .replace(/<kullanıcı>/gi, `@${memberName}`)
      .replace(/<kullanıcıadı>/gi, memberName)
      .replace(/<sunucuadı>/gi, serverName)
      .replace(/<üyesayısı>/gi, String(memberCount))
      .replace(/<kanaladı>/gi, '#genel');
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
                  className="bg-[#5865F2]/20 text-[#8ea1e1] px-1 py-0.5 rounded font-mono text-[12px]"
                >
                  {p}
                </span>
              );
            }
            if (p.startsWith('||') && p.endsWith('||')) {
              return (
                <span
                  key={pIdx}
                  className="bg-[#111113] hover:bg-zinc-700/80 px-1 py-0.5 rounded cursor-pointer transition-colors text-zinc-400 hover:text-zinc-200 text-[12px]"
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
      {/* Top Compact Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs text-zinc-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-medium">Oto-Cevaplayıcı</span>
            <span className="text-zinc-500 font-mono">• {items.length} kural</span>
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-zinc-400" />
              <span>Yeni Kural</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => handleSaveAll(items)}
          disabled={saving || loading}
          className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
        >
          {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Kaydediliyor...' : 'Tümünü Kaydet'}</span>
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
          <div className="lg:col-span-7 h-[440px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[360px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Rule List OR Editor (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            {isEditing ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                    {editingId ? 'KURAL DÜZENLEYİCİ' : 'YENİ KURAL OLUŞTUR'}
                  </span>

                  <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                    {[
                      { id: 'trigger', label: 'Tetikleyici & Kapsam' },
                      { id: 'response', label: 'Yanıt & Format' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setEditorTab(tab.id)}
                        className={`px-3 py-1 rounded-md transition-colors ${
                          editorTab === tab.id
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
                  {/* TAB 1: Tetikleyici & Kapsam */}
                  {editorTab === 'trigger' && (
                    <div className="space-y-4 animate-fadeIn">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                        <div className="sm:col-span-7">
                          <label htmlFor="autoresponder-alan-1" className={LABEL_CLASS}>Tetikleyici Kelime / Cümle *</label>
                          <input id="autoresponder-alan-1"
                            type="text"
                            value={formData.trigger}
                            onChange={(e) => updateFormAndPreview({ trigger: e.target.value })}
                            placeholder="Örn: sa, selam, ip, discord"
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div className="sm:col-span-5">
                          <label htmlFor="autoresponder-alan-2" className={LABEL_CLASS}>Eşleşme Şekli</label>
                          <select id="autoresponder-alan-2"
                            value={formData.matchType}
                            onChange={(e) => updateFormAndPreview({ matchType: e.target.value })}
                            className={INPUT_CLASS}
                          >
                            <option value="EXACT">Tam Eşleşme</option>
                            <option value="CONTAINS">İçerirse</option>
                            <option value="STARTS_WITH">İle Başlarsa</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className={LABEL_CLASS}>Cevaplama Şekli</label>
                          <div className="grid grid-cols-2 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.08] text-xs font-medium">
                            {[
                              { id: 'REPLY', label: 'Mesaja Yanıtla', icon: CornerDownRight },
                              { id: 'SEND', label: 'Yeni Mesaj', icon: Send },
                            ].map((r) => {
                              const Icon = r.icon;
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => updateFormAndPreview({ replyType: r.id })}
                                  className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                                    formData.replyType === r.id
                                      ? 'bg-[#242429] text-white border border-white/[0.08]'
                                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                                  }`}
                                >
                                  <Icon className="w-3 h-3" />
                                  <span>{r.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <label className={LABEL_CLASS}>Harf Duyarlılığı</label>
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({ ...prev, caseSensitive: !prev.caseSensitive }))
                            }
                            className={`w-full py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                              formData.caseSensitive
                                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                : 'bg-[#161618] border-white/[0.08] text-zinc-300 hover:border-white/[0.16]'
                            }`}
                          >
                            {formData.caseSensitive
                              ? 'Büyük/Küçük Harfe Duyarlı (SA ≠ sa)'
                              : 'Fark Etmez (sa = SA = Sa)'}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="autoresponder-alan-3" className={LABEL_CLASS}>Geçerli Kanallar</label>
                        <select id="autoresponder-alan-3"
                          value={formData.channelScope}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, channelScope: e.target.value }))
                          }
                          className={INPUT_CLASS}
                        >
                          <option value="ALL">Tüm Metin Kanallarında Geçerli</option>
                          <option value="ONLY">Yalnızca Seçili Kanallarda Çalışsın</option>
                          <option value="EXCEPT">Seçili Kanallar Hariç Her Yerde Çalışsın</option>
                        </select>

                        {formData.channelScope !== 'ALL' && (
                          <div className="mt-2.5 p-3 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                            <span className="text-[12px] font-medium text-zinc-400 block">
                              {formData.channelScope === 'ONLY'
                                ? 'Çalışacağı Kanalları Seçin:'
                                : 'Hariç Tutulacak Kanalları Seçin:'}
                            </span>
                            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto subtle-scroll">
                              {textChannels.map((c) => {
                                const selectedIds = (formData.channelIds || '')
                                  .split(',')
                                  .map((id) => id.trim())
                                  .filter(Boolean);
                                const isChecked = selectedIds.includes(c.id);

                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => {
                                      const newIds = isChecked
                                        ? selectedIds.filter((id) => id !== c.id)
                                        : [...selectedIds, c.id];
                                      setFormData((prev) => ({
                                        ...prev,
                                        channelIds: newIds.join(','),
                                      }));
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1 transition-colors ${
                                      isChecked
                                        ? 'bg-white text-zinc-950 border-white'
                                        : 'bg-[#111113] text-zinc-400 border-white/[0.08] hover:text-zinc-200'
                                    }`}
                                  >
                                    <Hash className="w-3 h-3 opacity-60" />
                                    <span>{c.name}</span>
                                    {isChecked && <Check className="w-3 h-3 ml-0.5" />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: Yanıt & Format */}
                  {editorTab === 'response' && (
                    <div className="space-y-4 animate-fadeIn">
                      <div>
                        <label className={LABEL_CLASS}>Cevap Mesajı Formatı</label>
                        <div className="grid grid-cols-3 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.08] text-xs font-medium">
                          {[
                            { id: 'NORMAL', label: 'Normal Mesaj' },
                            { id: 'EMBED', label: 'Zengin Embed' },
                            { id: 'CONTAINER', label: 'Components V2' },
                          ].map((fmt) => (
                            <button
                              key={fmt.id}
                              type="button"
                              onClick={() => updateFormAndPreview({ messageType: fmt.id })}
                              className={`py-1.5 px-2 rounded-lg transition-colors ${
                                formData.messageType === fmt.id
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
                          {PLACEHOLDERS.map((p) => (
                            <button
                              key={p.tag}
                              type="button"
                              onClick={() => copyToClipboard(p.tag)}
                              title={p.label}
                              className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.06] hover:border-white/[0.14] text-zinc-300 hover:text-white text-[12px] font-mono transition-colors"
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

                      {formData.messageType === 'NORMAL' && (
                        <div>
                          <label htmlFor="autoresponder-alan-4" className={LABEL_CLASS}>Yanıt Metni</label>
                          <textarea id="autoresponder-alan-4"
                            rows={4}
                            value={formData.normalContent}
                            onChange={(e) => updateFormAndPreview({ normalContent: e.target.value })}
                            className={INPUT_CLASS}
                          />
                        </div>
                      )}

                      {formData.messageType === 'EMBED' && (
                        <div className="space-y-3.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <label htmlFor="autoresponder-alan-5" className={LABEL_CLASS}>Embed Başlığı</label>
                              <input id="autoresponder-alan-5"
                                type="text"
                                value={formData.embedTitle}
                                onChange={(e) => updateFormAndPreview({ embedTitle: e.target.value })}
                                className={INPUT_CLASS}
                              />
                            </div>
                            <AccentColorControl
                              label="Embed Rengi"
                              value={formData.embedColor}
                              onChange={(hex) => updateFormAndPreview({ embedColor: hex })}
                            />
                          </div>

                          <div>
                            <label htmlFor="autoresponder-alan-6" className={LABEL_CLASS}>Embed Açıklaması</label>
                            <textarea id="autoresponder-alan-6"
                              rows={3}
                              value={formData.embedDescription}
                              onChange={(e) =>
                                updateFormAndPreview({ embedDescription: e.target.value })
                              }
                              className={INPUT_CLASS}
                            />
                          </div>

                          <div>
                            <label htmlFor="autoresponder-alan-7" className={LABEL_CLASS}>Alt Bilgi (Footer)</label>
                            <input id="autoresponder-alan-7"
                              type="text"
                              value={formData.embedFooter}
                              onChange={(e) => updateFormAndPreview({ embedFooter: e.target.value })}
                              className={INPUT_CLASS}
                            />
                          </div>
                        </div>
                      )}

                      {formData.messageType === 'CONTAINER' && (
                        <div className="space-y-3.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <label htmlFor="autoresponder-alan-8" className={LABEL_CLASS}>Kutu Başlığı</label>
                              <input id="autoresponder-alan-8"
                                type="text"
                                value={formData.containerTitle}
                                onChange={(e) =>
                                  updateFormAndPreview({ containerTitle: e.target.value })
                                }
                                className={INPUT_CLASS}
                              />
                            </div>
                            <AccentColorControl
                              label="Sol Vurgu Rengi"
                              value={formData.embedColor}
                              onChange={(hex) => updateFormAndPreview({ embedColor: hex })}
                            />
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                              <label className="text-xs font-medium text-zinc-300">
                                Kutu İçeriği
                              </label>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={handleInsertSeparator}
                                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-300 text-[12px] font-medium transition-colors"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Ayırıcı (---)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleToggleSpoiler}
                                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-300 text-[12px] font-medium transition-colors"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>Spoiler</span>
                                </button>
                              </div>
                            </div>
                            <textarea aria-label="Kutu metni"
                              ref={containerTextareaRef}
                              rows={4}
                              value={formData.containerText}
                              onChange={(e) => updateFormAndPreview({ containerText: e.target.value })}
                              className={`${INPUT_CLASS} font-mono leading-relaxed`}
                            />
                          </div>

                          <div>
                            <label htmlFor="autoresponder-alan-9" className={LABEL_CLASS}>Alt Metin (Sub-Text)</label>
                            <input id="autoresponder-alan-9"
                              type="text"
                              value={formData.containerSubText}
                              onChange={(e) =>
                                updateFormAndPreview({ containerSubText: e.target.value })
                              }
                              className={INPUT_CLASS}
                            />
                          </div>

                          <div className="pt-3 border-t border-white/[0.06] space-y-3">
                            <div
                              onClick={() => updateFormAndPreview({ hasButton: !formData.hasButton })}
                              className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] flex items-center justify-between cursor-pointer select-none"
                            >
                              <span className="text-xs font-medium text-zinc-200">
                                Kutu Altı Buton Ekle
                              </span>
                              <ToggleSwitch label="Kutu Altı Buton Ekle"
                                enabled={formData.hasButton}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateFormAndPreview({ hasButton: !formData.hasButton });
                                }}
                              />
                            </div>

                            {formData.hasButton && (
                              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                                <div className="grid grid-cols-2 gap-1 bg-[#111113] p-1 rounded-lg border border-white/[0.06] text-xs font-medium">
                                  <button
                                    type="button"
                                    onClick={() => updateFormAndPreview({ buttonType: 'LINK' })}
                                    className={`py-1 px-2 rounded-md transition-colors ${
                                      formData.buttonType === 'LINK'
                                        ? 'bg-[#242429] text-white border border-white/[0.08]'
                                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                                    }`}
                                  >
                                    Web Linki (URL)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateFormAndPreview({ buttonType: 'ACTION' })}
                                    className={`py-1 px-2 rounded-md transition-colors ${
                                      formData.buttonType === 'ACTION'
                                        ? 'bg-[#242429] text-white border border-white/[0.08]'
                                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                                    }`}
                                  >
                                    Aksiyon Butonu
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label htmlFor="autoresponder-alan-10" className="block text-[12px] font-medium text-zinc-400 mb-1">
                                      Buton Yazısı
                                    </label>
                                    <input id="autoresponder-alan-10"
                                      type="text"
                                      value={formData.buttonText}
                                      onChange={(e) =>
                                        updateFormAndPreview({ buttonText: e.target.value })
                                      }
                                      className="w-full px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-zinc-100 outline-none"
                                    />
                                  </div>

                                  {formData.buttonType === 'LINK' ? (
                                    <div>
                                      <label htmlFor="autoresponder-alan-11" className="block text-[12px] font-medium text-zinc-400 mb-1">
                                        Buton Linki (URL)
                                      </label>
                                      <input id="autoresponder-alan-11"
                                        type="text"
                                        value={formData.buttonUrl}
                                        onChange={(e) =>
                                          updateFormAndPreview({ buttonUrl: e.target.value })
                                        }
                                        className="w-full px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-zinc-100 outline-none font-mono"
                                      />
                                    </div>
                                  ) : (
                                    <div>
                                      <label htmlFor="autoresponder-alan-12" className="block text-[12px] font-medium text-zinc-400 mb-1">
                                        Buton Emojisi
                                      </label>
                                      <input id="autoresponder-alan-12"
                                        type="text"
                                        value={formData.buttonEmoji}
                                        onChange={(e) =>
                                          updateFormAndPreview({ buttonEmoji: e.target.value })
                                        }
                                        className="w-full px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-zinc-100 outline-none"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Form Actions */}
                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>İptal</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveForm}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors"
                    >
                      {editingId ? 'Kuralı Güncelle' : 'Kuralı Ekle & Kaydet'}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                    KAYITLI KURALLAR ({items.length})
                  </span>
                  <span className="text-[12px] text-zinc-500">
                    Önizlemek için bir kurala tıklayın
                  </span>
                </div>

                <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4">
                  {items.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-3 border border-dashed border-white/[0.08] rounded-xl">
                      <div className="space-y-1">
                        <h4 className="text-xs font-semibold text-zinc-200">
                          Henüz Oto-Cevap Kuralı Yok
                        </h4>
                        <p className="text-[12px] text-zinc-500 max-w-sm mx-auto">
                          Örneğin sohbete <code className="text-zinc-300 font-mono">&quot;sa&quot;</code> yazıldığında botun{' '}
                          <code className="text-zinc-300 font-mono">&quot;Aleyküm selam&quot;</code> demesi için ilk kuralınızı ekleyin.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleOpenCreate}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>İlk Kuralı Ekle</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[520px] overflow-y-auto subtle-scroll pr-1">
                      {items.map((item) => {
                        const isSelected = previewData?.id === item.id;
                        return (
                          <div
                            key={item.id}
                            onClick={() => setPreviewData(item)}
                            className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                              isSelected
                                ? 'bg-[#1c1c20] border-white/25'
                                : 'bg-[#161618] border-white/[0.06] hover:border-white/[0.14]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div onClick={(e) => e.stopPropagation()}>
                                <ToggleSwitch label={`${item.trigger} kuralı aktif`}
                                  enabled={item.enabled}
                                  onClick={() => handleToggleEnabled(item.id)}
                                />
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-xs text-white font-mono bg-[#111113] px-2 py-0.5 rounded-md border border-white/[0.08]">
                                    &quot;{item.trigger}&quot;
                                  </span>
                                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#242429] text-zinc-300 border border-white/[0.06]">
                                    {item.matchType === 'EXACT'
                                      ? 'Tam Eşleşme'
                                      : item.matchType === 'STARTS_WITH'
                                      ? 'İle Başlarsa'
                                      : 'İçerirse'}
                                  </span>
                                  <span className="text-[11px] font-mono text-zinc-400">
                                    {item.messageType === 'CONTAINER'
                                      ? 'Components V2'
                                      : item.messageType === 'EMBED'
                                      ? 'Embed'
                                      : 'Normal'}
                                  </span>
                                </div>

                                <p className="text-[12px] text-zinc-400 mt-1 truncate max-w-md">
                                  {item.messageType === 'CONTAINER'
                                    ? item.containerText
                                    : item.messageType === 'EMBED'
                                    ? item.embedDescription
                                    : item.normalContent}
                                </p>
                              </div>
                            </div>

                            <div
                              className="flex items-center gap-1.5 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                title="Düzenle"
                                className="p-1.5 rounded-lg bg-[#111113] hover:bg-[#242429] text-zinc-300 hover:text-white border border-white/[0.08] transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                title="Sil"
                                className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 text-zinc-400 hover:text-rose-400 border border-white/[0.08] hover:border-rose-500/30 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Live Preview (5 Cols, compact height) */}
          <div className="lg:col-span-5 lg:sticky lg:top-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                CANLI ÖNİZLEME
              </span>
              <span className="inline-flex items-center gap-1 text-[12px] font-mono text-zinc-400 bg-[#111113] border border-white/[0.08] px-2 py-0.5 rounded-md">
                <Hash className="w-3 h-3 text-zinc-500" />
                sohbet
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3.5">
                {/* User Message */}
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-zinc-200 font-semibold text-xs shrink-0">
                    U
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white text-xs">
                        {user?.global_name || user?.username || 'MrCaniwes'}
                      </span>
                      <span className="text-[11px] text-zinc-500">Bugün 14:15</span>
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-200 font-mono">
                      {previewData?.trigger || 'sa'}
                    </div>
                  </div>
                </div>

                {/* Bot Reply */}
                <div className={previewData?.replyType === 'REPLY' ? 'relative pl-4' : ''}>
                  {previewData?.replyType === 'REPLY' && (
                    <div className="absolute -top-2.5 left-1.5 w-2.5 h-4 border-l-2 border-t-2 border-zinc-600 rounded-tl-md pointer-events-none" />
                  )}

                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white font-semibold text-xs shrink-0">
                      M
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-xs text-white">Midnight Bot</span>
                        <span className="px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[10px] font-bold uppercase tracking-wider">
                          BOT
                        </span>
                        <span className="text-[11px] text-zinc-500 ml-1">Bugün 14:15</span>
                      </div>

                      {previewData?.messageType === 'NORMAL' && (
                        <div className="text-xs text-zinc-200 leading-relaxed break-words whitespace-pre-wrap">
                          {renderContainerMarkdown(
                            previewData?.normalContent || 'Aleyküm selam, hoş geldin! 👋'
                          )}
                        </div>
                      )}

                      {previewData?.messageType === 'EMBED' && (
                        <div
                          className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 p-3.5 space-y-1.5"
                          style={{ borderLeftColor: previewData?.embedColor || '#5865F2' }}
                        >
                          {previewData?.embedTitle && (
                            <div className="font-semibold text-xs text-white">
                              {parsePreviewText(previewData.embedTitle)}
                            </div>
                          )}
                          <div className="text-xs text-zinc-300 leading-relaxed break-words whitespace-pre-wrap">
                            {renderContainerMarkdown(previewData?.embedDescription || '')}
                          </div>
                          {previewData?.embedFooter && (
                            <div className="pt-2 border-t border-white/[0.06] text-[11px] text-zinc-500">
                              {parsePreviewText(previewData.embedFooter)}
                            </div>
                          )}
                        </div>
                      )}

                      {previewData?.messageType === 'CONTAINER' && (
                        <div className="space-y-2">
                          <div
                            className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 p-3.5 space-y-2"
                            style={{ borderLeftColor: previewData?.embedColor || '#5865F2' }}
                          >
                            <div className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                              COMPONENTS V2 • CONTAINER
                            </div>

                            {previewData?.containerTitle && (
                              <div className="font-semibold text-xs text-white">
                                {parsePreviewText(previewData.containerTitle)}
                              </div>
                            )}

                            <div className="text-xs text-zinc-300 leading-relaxed break-words whitespace-pre-wrap">
                              {renderContainerMarkdown(previewData?.containerText || '')}
                            </div>

                            {previewData?.containerSubText && (
                              <div className="pt-1 text-[11px] text-zinc-500 italic">
                                {parsePreviewText(previewData.containerSubText)}
                              </div>
                            )}
                          </div>

                          {previewData?.hasButton &&
                            (previewData?.buttonText || previewData?.buttonEmoji) && (
                              <button
                                type="button"
                                className="px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-[#5865F2] flex items-center gap-1.5"
                              >
                                {previewData?.buttonEmoji && <span>{previewData.buttonEmoji}</span>}
                                <span>{parsePreviewText(previewData.buttonText)}</span>
                                {previewData?.buttonType === 'LINK' && (
                                  <ExternalLink className="w-3 h-3 text-white/70" />
                                )}
                              </button>
                            )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[12px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Tetikleyici:{' '}
                  <strong className="text-zinc-200 font-mono">
                    &quot;{previewData?.trigger || 'sa'}&quot;
                  </strong>
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    {previewData?.matchType === 'EXACT'
                      ? 'Tam Eşleşme'
                      : previewData?.matchType === 'STARTS_WITH'
                      ? 'İle Başlarsa'
                      : 'İçerirse'}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    {previewData?.messageType || 'NORMAL'}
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
