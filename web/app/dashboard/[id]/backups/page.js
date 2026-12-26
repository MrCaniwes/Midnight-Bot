'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useRouter } from 'next/navigation';
import {
  Archive,
  Server,
  Upload,
  Download,
  Share2,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Globe,
  X,
  Wand2,
} from 'lucide-react';
import { usePanel } from '@/components/dashboard/PanelProvider';

const MARKETPLACE_CATEGORIES = [
  'Oyun & Espor',
  'Topluluk',
  'Yazılım',
  'Anime & Kültür',
  'Eğitim',
  'Yaratıcı',
  'Diğer',
];

export default function ServerBackupsPage() {
  const { toast, confirm } = usePanel();
  const params = useParams();
  const router = useRouter();
  const guildId = params?.id;

  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [backupForm, setBackupForm] = useState({ name: '', description: '' });
  const [statusMsg, setStatusMsg] = useState(null);

  // Publish Modal State
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishTargetStructure, setPublishTargetStructure] = useState(null);
  const [publishForm, setPublishForm] = useState({
    name: '',
    description: '',
    category: 'Topluluk',
    tagsText: '',
    isPublic: true,
  });

  const loadBackups = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder/backups`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.backups)) {
        setBackups(data.backups);
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Yedekler yüklenemedi.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Sunucu bağlantı hatası.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBackups();
  }, [guildId]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPublishModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCreateLiveSnapshot = async (e) => {
    e.preventDefault();
    setCreatingBackup(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder/backups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'snapshot-live',
          name: backupForm.name.trim() || undefined,
          description: backupForm.description.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.backup) {
        setBackupForm({ name: '', description: '' });
        setBackups((prev) => [data.backup, ...prev.filter((b) => b.id !== data.backup.id)].slice(0, 15));
        setStatusMsg({ type: 'success', text: `"${data.backup.name}" yedeği başarıyla kaydedildi.` });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Yedek oluşturulamadı.' });
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Yedekleme hatası: ' + err.message });
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleOpenInBuilder = (bkp) => {
    if (!bkp?.structure || !guildId) return;
    try {
      sessionStorage.setItem(
        `midnight_sb_import_${guildId}`,
        JSON.stringify({ structure: bkp.structure, label: bkp.name })
      );
    } catch {}
    router.push(`/dashboard/${guildId}/server-builder`);
  };

  const handleDownloadJson = (bkp) => {
    if (!bkp?.structure) return;
    const blob = new Blob([JSON.stringify(bkp.structure, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bkp.name || 'sunucu-yedegi'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteBackup = async (id) => {
    if (!(await confirm({ title: 'Sunucu yedeği silinsin mi?', text: 'Bu işlem geri alınamaz.', confirmLabel: 'Yedeği sil', danger: true }))) return;
    try {
      const res = await fetch(`/api/guilds/${guildId}/server-builder/backups?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
      setBackups((prev) => prev.filter((b) => b.id !== id));
    } catch {
      toast('Yedek silinemedi.');
    }
  };

  const handleOpenPublishModal = (bkp) => {
    if (!bkp?.structure) return;
    setPublishTargetStructure(bkp.structure);
    setPublishForm({
      name: bkp.name || bkp.structure.serverName || '',
      description: bkp.description || bkp.structure.description || '',
      category: 'Topluluk',
      tagsText: '',
      isPublic: true,
    });
    setPublishModalOpen(true);
  };

  const handlePublishTemplate = async (e) => {
    e.preventDefault();
    if (!publishTargetStructure) return;
    setPublishing(true);
    setStatusMsg(null);
    try {
      const tags = publishForm.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6);

      const res = await fetch(`/api/guilds/${guildId}/server-builder/marketplace`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish',
          name: publishForm.name.trim() || publishTargetStructure.serverName,
          description: publishForm.description.trim(),
          category: publishForm.category,
          tags,
          isPublic: publishForm.isPublic,
          structure: publishTargetStructure,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.template) {
        setPublishModalOpen(false);
        setStatusMsg({
          type: 'success',
          text: `Şablon yayınlandı! Paylaşım kodunuz: ${data.template.shareCode}`,
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Şablon yayınlanamadı.' });
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Paylaşım hatası: ' + err.message });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn text-zinc-100">
      {/* Üst Başlık ve Oluşturma Alanı */}
      <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-amber-400">
              <Archive className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white">Sunucu Yedekleri</h1>
              <p className="text-xs text-zinc-500">
                Canlı sunucunuzun rol, kategori, kanal ve izin yapısını tek tıkla yedekleyin veya editörde geri yükleyin.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[12px] font-mono text-zinc-400 bg-[#161618] border border-white/[0.08] px-3 py-1.5 rounded-xl">
              {backups.length} / 15 Yedek
            </span>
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

        <form onSubmit={handleCreateLiveSnapshot} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <input aria-label="Yedek adı (Örn: Sezon 3 Öncesi Yedek)..."
            type="text"
            placeholder="Yedek adı (Örn: Sezon 3 Öncesi Yedek)..."
            value={backupForm.name}
            onChange={(e) => setBackupForm((f) => ({ ...f, name: e.target.value }))}
            className="md:col-span-4 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
          />
          <input aria-label="Kısa açıklama (opsiyonel)..."
            type="text"
            placeholder="Kısa açıklama (opsiyonel)..."
            value={backupForm.description}
            onChange={(e) => setBackupForm((f) => ({ ...f, description: e.target.value }))}
            className="md:col-span-5 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
          />
          <button
            type="submit"
            disabled={creatingBackup}
            className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {creatingBackup ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Server className="w-3.5 h-3.5" />
            )}
            <span>{creatingBackup ? 'Yedekleniyor...' : 'Canlı Sunucuyu Yedekle'}</span>
          </button>
        </form>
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

      {/* Yedek Listesi */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#111113] border border-white/[0.08] animate-pulse" />
          ))}
        </div>
      ) : backups.length === 0 ? (
        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-12 text-center space-y-2">
          <Archive className="w-9 h-9 text-zinc-600 mx-auto" />
          <div className="text-sm font-semibold text-zinc-200">Henüz Kayıtlı Yedek Yok</div>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Yukarıdaki formdan canlı Discord sunucunuzun anlık yedeğini alabilir veya AI Sunucu Mimarı üzerinden taslaklarınızı yedekleyebilirsiniz.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {backups.map((bkp) => (
            <div
              key={bkp.id}
              className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm font-bold text-white truncate">{bkp.name}</h2>
                  <span className="px-2 py-0.5 rounded-md bg-[#161618] border border-white/[0.08] text-[11px] font-mono text-zinc-400 shrink-0">
                    {bkp.roleCount}R • {bkp.categoryCount}K • {bkp.channelCount}Ch
                  </span>
                </div>
                {bkp.description && (
                  <p className="text-xs text-zinc-400 line-clamp-2">{bkp.description}</p>
                )}
                <div className="text-[12px] text-zinc-500">
                  {bkp.createdByName || 'Yetkili'} •{' '}
                  {bkp.createdAt ? new Date(bkp.createdAt).toLocaleString('tr-TR') : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => handleOpenInBuilder(bkp)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Editörde Aç</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPublishModal(bkp)}
                  title="Marketplace'te Paylaş"
                  className="p-2 rounded-lg bg-[#161618] hover:bg-[#1f1f24] text-zinc-300 border border-white/[0.08] cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadJson(bkp)}
                  title="JSON İndir"
                  className="p-2 rounded-lg bg-[#161618] hover:bg-[#1f1f24] text-zinc-300 border border-white/[0.08] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteBackup(bkp.id)}
                  title="Yedeği Sil"
                  className="p-2 rounded-lg bg-[#161618] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 border border-white/[0.08] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Marketplace'te Paylaş Modalı */}
      {typeof document !== 'undefined' &&
        publishModalOpen &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label="Yedeği Marketplace'te Paylaş"
            className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPublishModalOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden text-zinc-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#161618] border-b border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Share2 className="w-4 h-4 text-emerald-400" />
                  <span>Yedeği Marketplace&apos;te Paylaş</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPublishModalOpen(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handlePublishTemplate} className="p-5 space-y-4">
                <div>
                  <label htmlFor="backups-alan-1" className="block text-xs text-zinc-400 mb-1.5">Şablon Başlığı *</label>
                  <input id="backups-alan-1"
                    type="text"
                    required
                    value={publishForm.name}
                    onChange={(e) => setPublishForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="backups-alan-2" className="block text-xs text-zinc-400 mb-1.5">Açıklama</label>
                  <textarea id="backups-alan-2"
                    rows={3}
                    value={publishForm.description}
                    onChange={(e) => setPublishForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="backups-alan-3" className="block text-xs text-zinc-400 mb-1.5">Kategori</label>
                    <select id="backups-alan-3"
                      value={publishForm.category}
                      onChange={(e) => setPublishForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                    >
                      {MARKETPLACE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="backups-alan-4" className="block text-xs text-zinc-400 mb-1.5">Etiketler (virgülle)</label>
                    <input id="backups-alan-4"
                      type="text"
                      value={publishForm.tagsText}
                      onChange={(e) => setPublishForm((f) => ({ ...f, tagsText: e.target.value }))}
                      placeholder="oyun, tr, topluluk"
                      className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] cursor-pointer">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-zinc-400" />
                    <div>
                      <div className="text-xs font-medium text-zinc-200">Herkese Açık Listele</div>
                      <div className="text-[12px] text-zinc-500">
                        Kapalıysa yalnızca üretilecek paylaşım koduyla yüklenebilir.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(publishForm.isPublic)}
                    onChange={(e) => setPublishForm((f) => ({ ...f, isPublic: e.target.checked }))}
                  />
                </label>

                <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[12px] text-amber-200">
                  Güvenlik gereği sunucu ID&apos;leri ve <strong>Administrator</strong> izinleri yayınlarken otomatik temizlenir.
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPublishModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-300 cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={publishing || !publishForm.name.trim()}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {publishing ? 'Yayınlanıyor...' : 'Yayınla ve Kod Üret'}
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
