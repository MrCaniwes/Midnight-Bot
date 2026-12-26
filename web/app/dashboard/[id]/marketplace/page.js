'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useRouter } from 'next/navigation';
import {
  Store,
  Search,
  KeyRound,
  Copy,
  Download,
  Eye,
  Heart,
  Trash2,
  Hash,
  Volume2,
  X,
  CheckCircle2,
  AlertCircle,
  Wand2,
} from 'lucide-react';
import { usePanel } from '@/components/dashboard/PanelProvider';

const MARKETPLACE_CATEGORIES = [
  'Tümü',
  'Oyun & Espor',
  'Topluluk',
  'Yazılım',
  'Anime & Kültür',
  'Eğitim',
  'Yaratıcı',
  'Diğer',
];

export default function ServerMarketplacePage() {
  const { toast, confirm } = usePanel();
  const params = useParams();
  const router = useRouter();
  const guildId = params?.id;

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mpCategory, setMpCategory] = useState('Tümü');
  const [mpSort, setMpSort] = useState('popular');
  const [mpSearch, setMpSearch] = useState('');
  const [mpMineOnly, setMpMineOnly] = useState(false);

  const [shareCodeInput, setShareCodeInput] = useState('');
  const [loadingCode, setLoadingCode] = useState(false);
  const [previewModal, setPreviewModal] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);

  const loadMarketplace = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (mpCategory && mpCategory !== 'Tümü') qs.set('category', mpCategory);
      if (mpSort) qs.set('sort', mpSort);
      if (mpSearch.trim()) qs.set('search', mpSearch.trim());
      if (mpMineOnly) qs.set('mine', '1');

      const res = await fetch(`/api/guilds/${guildId}/server-builder/marketplace?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.templates)) {
        setTemplates(data.templates);
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Marketplace verileri yüklenemedi.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarketplace();
  }, [guildId, mpCategory, mpSort, mpMineOnly]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPreviewModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openStructureInBuilder = (struct, label) => {
    if (!struct || !guildId) return;
    try {
      sessionStorage.setItem(
        `midnight_sb_import_${guildId}`,
        JSON.stringify({ structure: struct, label })
      );
    } catch {}
    router.push(`/dashboard/${guildId}/server-builder`);
  };

  const handleImportTemplate = async (tpl) => {
    if (!tpl) return;
    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder/marketplace`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import', templateId: tpl.id }),
      });
      const data = await res.json().catch(() => ({}));
      const imported = data?.template || tpl;
      openStructureInBuilder(imported.structure, `${imported.name} (${imported.shareCode})`);
    } catch {
      openStructureInBuilder(tpl.structure, `${tpl.name} (${tpl.shareCode})`);
    }
  };

  const handleLoadByShareCode = async (e) => {
    e.preventDefault();
    const code = shareCodeInput.trim().toUpperCase();
    if (!code) return;
    setLoadingCode(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/guilds/${guildId}/server-builder/marketplace?shareCode=${encodeURIComponent(code)}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.template) {
        await handleImportTemplate(data.template);
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Bu koda ait şablon bulunamadı.' });
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Kod sorgulanırken hata oluştu: ' + err.message });
    } finally {
      setLoadingCode(false);
    }
  };

  const handleToggleLike = async (tpl) => {
    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder/marketplace`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'like', templateId: tpl.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setTemplates((prev) =>
          prev.map((t) =>
            t.id === tpl.id
              ? { ...t, likesCount: data.likesCount, likedByMe: data.likedByMe }
              : t
          )
        );
      }
    } catch {}
  };

  const handleDeleteTemplate = async (id) => {
    if (!(await confirm({ title: 'Şablon Marketplace üzerinden kaldırılsın mı?', text: 'Diğer kullanıcılar bu şablonu artık bulamaz.', confirmLabel: 'Kaldır', danger: true }))) return;
    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder/marketplace?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      if (previewModal?.id === id) setPreviewModal(null);
    } catch {
      toast('Şablon kaldırılamadı.');
    }
  };

  const handleCopyCode = (code) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn text-zinc-100">
      {/* Üst Başlık ve Filtre Alanı */}
      <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-emerald-400">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white">Şablon Marketplace</h1>
              <p className="text-xs text-zinc-500">
                Topluluk tarafından paylaşılan sunucu şablonlarını keşfedin, paylaşım koduyla yükleyin ve editörde özelleştirin.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleLoadByShareCode} className="flex items-center gap-2">
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input aria-label="Kod: MN-XXXXXX"
                  type="text"
                  placeholder="Kod: MN-XXXXXX"
                  value={shareCodeInput}
                  onChange={(e) => setShareCodeInput(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs font-mono text-zinc-200 uppercase w-40 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loadingCode || !shareCodeInput.trim()}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {loadingCode ? 'Yükleniyor...' : 'Kodla Yükle'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => router.push(`/dashboard/${guildId}/server-builder`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>AI Mimara Git</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input aria-label="Şablon adı, açıklama, etiket veya kod ara..."
              type="text"
              placeholder="Şablon adı, açıklama, etiket veya kod ara..."
              value={mpSearch}
              onChange={(e) => setMpSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') loadMarketplace();
              }}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
            />
          </div>

          <select aria-label="Sıralama"
            value={mpSort}
            onChange={(e) => setMpSort(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
          >
            <option value="popular">En Çok Kullanılan</option>
            <option value="likes">En Beğenilen</option>
            <option value="newest">En Yeni</option>
          </select>

          <button
            type="button"
            onClick={() => setMpMineOnly((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
              mpMineOnly
                ? 'bg-white text-zinc-950 border-white font-semibold'
                : 'bg-[#161618] text-zinc-300 border-white/[0.08] hover:bg-[#1f1f24]'
            }`}
          >
            Paylaşımlarım
          </button>

          <button
            type="button"
            onClick={() => loadMarketplace()}
            className="px-3 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium cursor-pointer"
          >
            Ara
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MARKETPLACE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setMpCategory(cat)}
              className={`px-3 py-1 rounded-lg text-[12px] font-medium border transition-colors cursor-pointer ${
                mpCategory === cat
                  ? 'bg-white text-zinc-950 border-white font-semibold'
                  : 'bg-[#161618] text-zinc-400 border-white/[0.06] hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Şablon Kartları */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-2xl bg-[#111113] border border-white/[0.08] animate-pulse" />
          ))}
        </div>
      ) : templates.length === 0 ? (
        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-12 text-center space-y-2">
          <Store className="w-9 h-9 text-zinc-600 mx-auto" />
          <div className="text-sm font-semibold text-zinc-200">Şablon Bulunamadı</div>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            AI Sunucu Mimarı veya Sunucu Yedekleri sayfalarındaki Paylaş butonuyla ilk şablonu sen yayınlayabilirsin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-zinc-300 text-[11px] font-medium">
                    {tpl.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(tpl.shareCode)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#161618] border border-white/[0.08] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
                    title="Paylaşım kodunu kopyala"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedCode === tpl.shareCode ? 'Kopyalandı' : tpl.shareCode}</span>
                  </button>
                </div>

                <div>
                  <h2 className="text-sm font-bold text-white truncate">{tpl.name}</h2>
                  <p className="text-xs text-zinc-400 line-clamp-2 mt-1">
                    {tpl.description || 'Topluluk için hazırlanmış organize Discord sunucu şablonu.'}
                  </p>
                </div>

                {Array.isArray(tpl.tags) && tpl.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {tpl.tags.slice(0, 4).map((tag, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-[#161618] text-zinc-400 border border-white/[0.05] text-[11px]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-[12px] text-zinc-500 pt-1">
                  <span className="truncate">Yazar: {tpl.authorName}</span>
                  <span className="font-mono shrink-0">
                    {tpl.roleCount}R • {tpl.categoryCount}K • {tpl.channelCount}Ch
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => handleImportTemplate(tpl)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Kullan ({tpl.usesCount || 0})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewModal(tpl)}
                  title="Önizle"
                  className="p-2 rounded-lg bg-[#161618] hover:bg-[#1f1f24] text-zinc-300 border border-white/[0.08] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleLike(tpl)}
                  title="Beğen"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                    tpl.likedByMe
                      ? 'bg-pink-500/15 text-pink-300 border-pink-500/30'
                      : 'bg-[#161618] text-zinc-400 border-white/[0.08] hover:text-zinc-200'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${tpl.likedByMe ? 'fill-current' : ''}`} />
                  <span>{tpl.likesCount || 0}</span>
                </button>

                {tpl.isOwner && (
                  <button
                    type="button"
                    onClick={() => handleDeleteTemplate(tpl.id)}
                    title="Şablonumu Sil"
                    className="p-2 rounded-lg bg-[#161618] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 border border-white/[0.08] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Önizleme Modalı */}
      {typeof document !== 'undefined' &&
        previewModal &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label="Şablon önizlemesi"
            className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPreviewModal(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden text-zinc-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#161618] border-b border-white/[0.06] flex items-center justify-between shrink-0">
                <div>
                  <div className="text-sm font-bold text-white">{previewModal.name}</div>
                  <div className="text-[12px] text-zinc-400">
                    Kod: <span className="font-mono text-zinc-200">{previewModal.shareCode}</span> • Yazar:{' '}
                    {previewModal.authorName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {previewModal.description && (
                  <p className="text-xs text-zinc-300">{previewModal.description}</p>
                )}

                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                    Roller ({previewModal.structure?.roles?.length || 0})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(previewModal.structure?.roles || []).map((r, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#161618] border border-white/[0.08] text-xs text-zinc-200"
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: r.color || '#99AAB5' }} />
                        <span>{r.name}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">
                    Kategoriler & Kanallar ({previewModal.categoryCount} Kategori / {previewModal.channelCount} Kanal)
                  </div>
                  {(previewModal.structure?.categories || []).map((cat, idx) => (
                    <div key={idx} className="rounded-xl bg-[#161618] border border-white/[0.06] p-3 space-y-1.5">
                      <div className="text-xs font-bold text-zinc-200">{cat.name}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-2">
                        {(cat.channels || []).map((ch, cIdx) => (
                          <div key={cIdx} className="flex items-center gap-1.5 text-xs text-zinc-400">
                            {ch.type === 'GUILD_VOICE' ? (
                              <Volume2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                            ) : (
                              <Hash className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                            )}
                            <span className="truncate">{ch.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-5 py-3 bg-[#161618] border-t border-white/[0.06] flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  className="px-4 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-zinc-300 cursor-pointer"
                >
                  Kapat
                </button>
                <button
                  type="button"
                  onClick={() => handleImportTemplate(previewModal)}
                  className="px-4 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer"
                >
                  Editörde Aç & Düzenle
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
