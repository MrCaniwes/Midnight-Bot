'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'next/navigation';
import {
  Smile,
  Sticker,
  Plus,
  RefreshCw,
  Search,
  Copy,
  Check,
  Trash2,
  Edit2,
  Upload,
  Link2,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import { usePanel } from '@/components/dashboard/PanelProvider';

export default function GuildAssetsPage() {
  const { confirm } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [activeTab, setActiveTab] = useState('emojis'); // 'emojis' | 'stickers'
  const [emojiFilter, setEmojiFilter] = useState('all'); // 'all' | 'static' | 'animated'
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [emojis, setEmojis] = useState([]);
  const [stickers, setStickers] = useState([]);
  const [limits, setLimits] = useState({ tier: 0, staticEmoji: 50, animatedEmoji: 50, sticker: 5 });
  const [botCanManage, setBotCanManage] = useState(true);

  const [copiedId, setCopiedId] = useState(null);
  const [editingEmojiId, setEditingEmojiId] = useState(null);
  const [editingEmojiName, setEditingEmojiName] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);

  // Create Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalKind, setModalKind] = useState('emoji'); // 'emoji' | 'sticker'
  const [sourceMode, setSourceMode] = useState('file'); // 'file' | 'url' | 'steal'
  const [assetName, setAssetName] = useState('');
  const [assetTags, setAssetTags] = useState('🔥');
  const [assetDesc, setAssetDesc] = useState('');
  const [assetUrl, setAssetUrl] = useState('');
  const [emojiCode, setEmojiCode] = useState('');
  const [dataUri, setDataUri] = useState('');
  const [fileName, setFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const loadAssets = async (quiet = false) => {
    if (!guildId) return;
    if (quiet) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/assets`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEmojis(Array.isArray(data.emojis) ? data.emojis : []);
        setStickers(Array.isArray(data.stickers) ? data.stickers : []);
        if (data.limits) setLimits(data.limits);
        setBotCanManage(data.botCanManage !== false);
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Varlıklar yüklenemedi.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Sunucuya bağlanırken hata oluştu.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAssets(false);
  }, [guildId]);

  const openCreateModal = (kind) => {
    setModalKind(kind);
    setSourceMode('file');
    setAssetName('');
    setAssetTags('🔥');
    setAssetDesc('');
    setAssetUrl('');
    setEmojiCode('');
    setDataUri('');
    setFileName('');
    setModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxBytes = modalKind === 'sticker' ? 512 * 1024 : 256 * 1024;
    if (file.size > maxBytes) {
      setStatusMsg({
        type: 'error',
        text: `Dosya çok büyük (${Math.ceil(file.size / 1024)} KB). ${
          modalKind === 'sticker' ? 'Sticker için maks 512 KB' : 'Emoji için maks 256 KB'
        }.`,
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setDataUri(String(reader.result || ''));
      setFileName(file.name);
      if (!assetName.trim()) {
        const base = file.name.replace(/\.[^.]+$/, '');
        setAssetName(
          modalKind === 'emoji'
            ? base.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 32)
            : base.slice(0, 30)
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const parseStealPreviewUrl = (code) => {
    const m = String(code || '').trim().match(/^<(a?):([a-zA-Z0-9_]{2,32}):(\d{15,22})>$/);
    if (!m) return null;
    return `https://cdn.discordapp.com/emojis/${m[3]}.${m[1] === 'a' ? 'gif' : 'png'}?size=128`;
  };

  const previewImageSrc =
    sourceMode === 'file'
      ? dataUri
      : sourceMode === 'url'
      ? assetUrl.trim()
      : parseStealPreviewUrl(emojiCode);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const payload =
        modalKind === 'emoji'
          ? {
              action: 'create-emoji',
              name: assetName.trim(),
              dataUri: sourceMode === 'file' ? dataUri : '',
              url: sourceMode === 'url' ? assetUrl.trim() : '',
              emojiCode: sourceMode === 'steal' ? emojiCode.trim() : '',
            }
          : {
              action: 'create-sticker',
              name: assetName.trim(),
              tags: assetTags.trim(),
              description: assetDesc.trim(),
              dataUri: sourceMode === 'file' ? dataUri : '',
              url: sourceMode === 'url' ? assetUrl.trim() : '',
            };

      const res = await fetch(`/api/guilds/${guildId}/assets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'Oluşturma başarısız oldu.' });
        return;
      }

      setModalOpen(false);
      setStatusMsg({
        type: 'success',
        text:
          modalKind === 'emoji'
            ? `Emoji eklendi: :${data.emoji?.name}:`
            : `Sticker eklendi: ${data.sticker?.name}`,
      });
      await loadAssets(true);
    } catch {
      setStatusMsg({ type: 'error', text: 'İstek gönderilirken hata oluştu.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRenameEmoji = async (emojiId) => {
    const trimmed = editingEmojiName.trim();
    if (trimmed.length < 2) return;
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/assets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rename-emoji', emojiId, name: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'İsim güncellenemedi.' });
        return;
      }
      setEditingEmojiId(null);
      setStatusMsg({ type: 'success', text: `Emoji adı :${data.emoji?.name}: olarak güncellendi.` });
      await loadAssets(true);
    } catch {
      setStatusMsg({ type: 'error', text: 'Güncelleme sırasında hata oluştu.' });
    }
  };

  const handleDeleteAsset = async (type, id, name) => {
    const label = type === 'emoji' ? `:${name}: emojisini` : `"${name}" stickerını`;
    if (!(await confirm({ title: `${label} silmek istiyor musunuz?`, text: 'Sunucudan kalıcı olarak silinir, bu işlem geri alınamaz.', confirmLabel: 'Sil', danger: true }))) return;
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/guilds/${guildId}/assets?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'Silme işlemi başarısız oldu.' });
        return;
      }
      if (type === 'emoji') setEmojis((prev) => prev.filter((x) => x.id !== id));
      else setStickers((prev) => prev.filter((x) => x.id !== id));
      setStatusMsg({ type: 'success', text: `${label} başarıyla silindi.` });
    } catch {
      setStatusMsg({ type: 'error', text: 'Silme isteği sırasında hata oluştu.' });
    }
  };

  const handleCopyCode = (id, code) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const staticCount = emojis.filter((e) => !e.animated).length;
  const animatedCount = emojis.filter((e) => e.animated).length;

  const q = searchQuery.trim().toLowerCase();
  const filteredEmojis = emojis.filter((e) => {
    if (emojiFilter === 'static' && e.animated) return false;
    if (emojiFilter === 'animated' && !e.animated) return false;
    if (q && !String(e.name || '').toLowerCase().includes(q) && !String(e.id).includes(q)) {
      return false;
    }
    return true;
  });

  const filteredStickers = stickers.filter((s) => {
    if (!q) return true;
    return (
      String(s.name || '').toLowerCase().includes(q) ||
      String(s.tags || '').toLowerCase().includes(q) ||
      String(s.id).includes(q)
    );
  });

  if (loading) {
    return (
      <div className="p-6 max-w-[1400px] mx-auto w-full flex items-center justify-center min-h-[360px]">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn">
      {/* Üst Çubuk */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#111113] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setActiveTab('emojis')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'emojis'
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Smile className="w-3.5 h-3.5" />
              <span>Emojiler ({emojis.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stickers')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'stickers'
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sticker className="w-3.5 h-3.5" />
              <span>Sticker&apos;lar ({stickers.length})</span>
            </button>
          </div>

          {/* Slot Göstergeleri */}
          <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl bg-[#111113] border border-white/[0.08] text-[12px] font-mono text-zinc-400">
            <span>Statik: {staticCount}/{limits.staticEmoji}</span>
            <span className="text-zinc-700">•</span>
            <span>GIF: {animatedCount}/{limits.animatedEmoji}</span>
            <span className="text-zinc-700">•</span>
            <span>Sticker: {stickers.length}/{limits.sticker}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input aria-label="İsim veya ID ara..."
              type="text"
              placeholder="İsim veya ID ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-2 rounded-xl bg-[#111113] border border-white/[0.08] text-xs text-zinc-200 w-44 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => loadAssets(true)}
            disabled={refreshing}
            className="p-2 rounded-xl bg-[#111113] hover:bg-[#1a1a1e] border border-white/[0.08] text-zinc-300 cursor-pointer disabled:opacity-50"
            title="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => openCreateModal(activeTab === 'stickers' ? 'sticker' : 'emoji')}
            className="bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-4 py-2 rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{activeTab === 'stickers' ? 'Sticker Ekle' : 'Emoji Ekle'}</span>
          </button>
        </div>
      </div>

      {/* Bot Yetki Uyarısı */}
      {!botCanManage && (
        <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Botun bu sunucuda <strong>İfadeleri Yönet (Manage Guild Expressions)</strong> yetkisi eksik. Ekleme ve silme için bota bu yetkiyi verin.
          </span>
        </div>
      )}

      {/* Durum Bildirimi */}
      {statusMsg && (
        <div
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium border animate-fadeIn ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* EMOJİLER SEKMESİ */}
      {activeTab === 'emojis' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[
                { key: 'all', label: `Tümü (${emojis.length})` },
                { key: 'static', label: `Statik (${staticCount})` },
                { key: 'animated', label: `Hareketli GIF (${animatedCount})` },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setEmojiFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors cursor-pointer ${
                    emojiFilter === f.key
                      ? 'bg-white text-zinc-950 border-white font-semibold'
                      : 'bg-[#111113] text-zinc-400 border-white/[0.08] hover:text-zinc-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <span className="text-[12px] text-zinc-500">
              Discord üzerinde <code className="text-zinc-300">/emoji ekle</code>,{' '}
              <code className="text-zinc-300">/emoji sil</code> ve{' '}
              <code className="text-zinc-300">/emoji liste</code> desteklenir.
            </span>
          </div>

          {filteredEmojis.length === 0 ? (
            <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-12 text-center space-y-2">
              <Smile className="w-8 h-8 text-zinc-600 mx-auto" />
              <div className="text-sm font-medium text-zinc-300">Emoji Bulunamadı</div>
              <p className="text-xs text-zinc-500">
                Sağ üstteki <strong>Emoji Ekle</strong> butonuyla dosya, URL veya başka bir sunucudaki emojiden ekleyebilirsin.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {filteredEmojis.map((em) => (
                <div
                  key={em.id}
                  className="bg-[#111113] border border-white/[0.08] hover:border-white/[0.16] rounded-2xl p-3.5 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="flex flex-col items-center gap-2 pt-1">
                    <div className="w-16 h-16 rounded-xl bg-[#161618] border border-white/[0.06] flex items-center justify-center relative">
                      <img src={em.url} alt={em.name} className="w-11 h-11 object-contain" />
                      {em.animated && (
                        <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-zinc-900/90 border border-white/[0.1] text-[10px] font-mono text-emerald-400">
                          GIF
                        </span>
                      )}
                    </div>

                    {editingEmojiId === em.id ? (
                      <div className="w-full flex items-center gap-1">
                        <input aria-label="Emoji adı"
                          type="text"
                          value={editingEmojiName}
                          onChange={(e) => setEditingEmojiName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameEmoji(em.id);
                            if (e.key === 'Escape') setEditingEmojiId(null);
                          }}
                          className="w-full px-2 py-1 rounded-md bg-[#161618] border border-white/20 text-[12px] text-white focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameEmoji(em.id)}
                          className="p-1 rounded bg-white text-black cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs font-semibold text-zinc-100 truncate max-w-full" title={`:${em.name}:`}>
                        :{em.name}:
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-center gap-1 pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(em.id, em.code)}
                      title="Emoji kodunu kopyala"
                      className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#161618] hover:bg-[#1f1f24] border border-white/[0.06] text-[11px] text-zinc-300 cursor-pointer"
                    >
                      {copiedId === em.id ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === em.id ? 'Kopyalandı' : 'Kod'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEmojiId(em.id);
                        setEditingEmojiName(em.name);
                      }}
                      title="Adını değiştir"
                      className="p-1.5 rounded-lg bg-[#161618] hover:bg-[#1f1f24] border border-white/[0.06] text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAsset('emoji', em.id, em.name)}
                      title="Sil"
                      className="p-1.5 rounded-lg bg-[#161618] hover:bg-rose-500/15 border border-white/[0.06] text-zinc-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STICKERLAR SEKMESİ */}
      {activeTab === 'stickers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">
              Sunucu Boost Seviyesi: <strong className="text-zinc-200">Seviye {limits.tier}</strong> ({stickers.length} / {limits.sticker} slot dolu)
            </span>
            <span className="text-[12px] text-zinc-500">
              Discord üzerinde <code className="text-zinc-300">/sticker ekle</code>,{' '}
              <code className="text-zinc-300">/sticker sil</code> ve{' '}
              <code className="text-zinc-300">/sticker liste</code> desteklenir.
            </span>
          </div>

          {filteredStickers.length === 0 ? (
            <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-12 text-center space-y-2">
              <Sticker className="w-8 h-8 text-zinc-600 mx-auto" />
              <div className="text-sm font-medium text-zinc-300">Sticker Bulunamadı</div>
              <p className="text-xs text-zinc-500">
                Sağ üstteki <strong>Sticker Ekle</strong> butonuna tıklayarak PNG veya APNG sticker yükleyebilirsin.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredStickers.map((st) => (
                <div
                  key={st.id}
                  className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-20 h-20 rounded-xl bg-[#161618] border border-white/[0.06] flex items-center justify-center shrink-0 p-1.5">
                      <img src={st.url} alt={st.name} className="w-full h-full object-contain" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-sm font-bold text-white truncate">{st.name}</div>
                      {st.tags && (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-[#161618] border border-white/[0.08] text-[11px] text-zinc-300">
                          {st.tags}
                        </span>
                      )}
                      <p className="text-[12px] text-zinc-500 line-clamp-2">
                        {st.description || 'Açıklama yok'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06]">
                    <span className="text-[11px] font-mono text-zinc-500 truncate">{st.id}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteAsset('sticker', st.id, st.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#161618] hover:bg-rose-500/15 border border-white/[0.08] text-[12px] text-zinc-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Sil</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* OLUŞTURMA MODALI */}
      {typeof document !== 'undefined' &&
        modalOpen &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label={modalKind === 'emoji' ? 'Yeni Sunucu Emojisi Ekle' : 'Yeni Sunucu Stickerı Ekle'}
            className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setModalOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden text-zinc-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#161618] border-b border-white/[0.06] flex items-center justify-between">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  {modalKind === 'emoji' ? (
                    <>
                      <Smile className="w-4 h-4 text-zinc-300" />
                      <span>Yeni Sunucu Emojisi Ekle</span>
                    </>
                  ) : (
                    <>
                      <Sticker className="w-4 h-4 text-zinc-300" />
                      <span>Yeni Sunucu Stickerı Ekle</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
                {/* Kaynak Seçimi */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#161618] border border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setSourceMode('file')}
                    className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                      sourceMode === 'file'
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Dosya</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceMode('url')}
                    className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                      sourceMode === 'url'
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Görsel URL</span>
                  </button>
                  {modalKind === 'emoji' && (
                    <button
                      type="button"
                      onClick={() => setSourceMode('steal')}
                      className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                        sourceMode === 'steal'
                          ? 'bg-white text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Emoji Çal</span>
                    </button>
                  )}
                </div>

                {/* Kaynak Inputları */}
                {sourceMode === 'file' && (
                  <div className="space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={modalKind === 'sticker' ? 'image/png,image/apng' : 'image/png,image/jpeg,image/webp,image/gif'}
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-6 rounded-xl bg-[#161618] hover:bg-[#1b1b1f] border border-dashed border-white/[0.14] text-xs text-zinc-300 flex flex-col items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-5 h-5 text-zinc-400" />
                      <span>{fileName || 'Bilgisayardan görsel seçmek için tıklayın'}</span>
                      <span className="text-[11px] text-zinc-500">
                        {modalKind === 'sticker'
                          ? 'PNG veya APNG • Maksimum 512 KB'
                          : 'PNG, JPG, WEBP veya GIF • Maksimum 256 KB'}
                      </span>
                    </button>
                  </div>
                )}

                {sourceMode === 'url' && (
                  <div className="space-y-1.5">
                    <label htmlFor="assets-alan-1" className="text-xs font-medium text-zinc-300">Görsel HTTPS URL</label>
                    <input id="assets-alan-1"
                      type="url"
                      required
                      placeholder="https://cdn.discordapp.com/..."
                      value={assetUrl}
                      onChange={(e) => setAssetUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                    />
                  </div>
                )}

                {sourceMode === 'steal' && modalKind === 'emoji' && (
                  <div className="space-y-1.5">
                    <label htmlFor="assets-alan-2" className="text-xs font-medium text-zinc-300">
                      Emoji Kodu (&lt;:ad:id&gt; veya &lt;a:ad:id&gt;)
                    </label>
                    <input id="assets-alan-2"
                      type="text"
                      required
                      placeholder="<a:dance:123456789012345678>"
                      value={emojiCode}
                      onChange={(e) => setEmojiCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs font-mono text-zinc-200 focus:outline-none"
                    />
                  </div>
                )}

                {/* Önizleme + Ad */}
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
                    {previewImageSrc ? (
                      <img src={previewImageSrc} alt="Önizleme" className="w-12 h-12 object-contain" />
                    ) : (
                      <span className="text-[11px] text-zinc-600">Önizleme</span>
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label htmlFor="assets-alan-3" className="text-xs font-medium text-zinc-300">
                      {modalKind === 'emoji' ? 'Emoji Adı (harf, rakam, _)' : 'Sticker Adı (2-30 karakter)'}
                    </label>
                    <input id="assets-alan-3"
                      type="text"
                      required={sourceMode !== 'steal'}
                      placeholder={
                        sourceMode === 'steal'
                          ? 'Boş bırakılırsa orijinal adı kullanılır'
                          : modalKind === 'emoji'
                          ? 'ornek_emoji'
                          : 'Harika Sticker'
                      }
                      value={assetName}
                      onChange={(e) => setAssetName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                    />
                  </div>
                </div>

                {modalKind === 'sticker' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="assets-alan-4" className="text-xs font-medium text-zinc-300">İlgili Emoji / Etiket</label>
                      <input id="assets-alan-4"
                        type="text"
                        required
                        placeholder="🔥 veya smile"
                        value={assetTags}
                        onChange={(e) => setAssetTags(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="assets-alan-5" className="text-xs font-medium text-zinc-300">Açıklama (Opsiyonel)</label>
                      <input id="assets-alan-5"
                        type="text"
                        placeholder="Sticker açıklaması..."
                        value={assetDesc}
                        onChange={(e) => setAssetDesc(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-300 cursor-pointer"
                  >
                    İptal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {submitting
                      ? 'Ekleniyor...'
                      : modalKind === 'emoji'
                      ? 'Emojiyi Ekle'
                      : 'Stickerı Ekle'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
