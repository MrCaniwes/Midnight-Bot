'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Sparkles,
  Plus,
  Trash2,
  Send,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Hash,
} from 'lucide-react';
import { usePanel } from '@/components/dashboard/PanelProvider';

const QUICK_EMOJIS = ['🔥', '🎮', '🎨', '🎵', '💎', '⚡', '🛡️', '👑', '❤️', '🌙'];

const EMPTY_PANEL = {
  id: '',
  name: 'Emoji Rol Paneli',
  title: 'Rolleriniz',
  description: 'Aşağıdaki tepkilere tıklayarak istediğiniz rolleri alabilirsiniz.',
  messageType: 'EMBED',
  accentColor: '#5865F2',
  channelId: '',
  messageId: '',
  existingMessage: false,
  uniqueMode: false,
  reactions: [],
};

export default function ReactionRolesPage() {
  const { toast, confirm, failLoad } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [guildDetails, setGuildDetails] = useState(null);
  const [panels, setPanels] = useState([]);
  const [form, setForm] = useState(EMPTY_PANEL);
  const [statusMsg, setStatusMsg] = useState(null);

  const [newEmoji, setNewEmoji] = useState('🔥');
  const [newRoleId, setNewRoleId] = useState('');
  const [newLabel, setNewLabel] = useState('');

  const loadData = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const [detRes, rrRes] = await Promise.all([
        fetch(`/api/guilds/${guildId}/details`, { cache: 'no-store' }),
        fetch(`/api/guilds/${guildId}/reactionroles`, { cache: 'no-store' }),
      ]);
      if (detRes.ok) {
        const d = await detRes.json();
        setGuildDetails(d);
      }
      if (rrRes.ok) {
        const r = await rrRes.json();
        const list = Array.isArray(r.panels) ? r.panels : [];
        setPanels(list);
        if (list.length > 0 && !form.id) {
          setForm(list[0]);
        }
      } else {
        failLoad();
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Emoji rol verileri yüklenemedi.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [guildId]);

  const emitStatus = (list) => {
    try {
      window.dispatchEvent(
        new CustomEvent('midnight:module-status', {
          detail: { module: 'reactionroles', enabled: list.length > 0 },
        })
      );
    } catch {}
  };

  const roles = guildDetails?.roles || [];
  const textChannels = guildDetails?.textChannels || [];

  const handleAddReaction = () => {
    const em = newEmoji.trim();
    if (!em || !newRoleId) return;
    if (form.reactions.some((r) => r.emoji === em)) {
      setStatusMsg({ type: 'error', text: 'Bu emoji bu panelde zaten ekli.' });
      return;
    }
    setForm((prev) => ({
      ...prev,
      reactions: [...prev.reactions, { emoji: em, roleId: newRoleId, label: newLabel.trim() }],
    }));
    setNewLabel('');
    setStatusMsg(null);
  };

  const handleRemoveReaction = (idx) => {
    setForm((prev) => ({
      ...prev,
      reactions: prev.reactions.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveOrPublish = async (action = 'save') => {
    if (action === 'publish') setPublishing(true);
    else setSaving(true);
    setStatusMsg(null);

    try {
      const res = await fetch(`/api/guilds/${guildId}/reactionroles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, panel: form }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'İşlem başarısız oldu.' });
        return;
      }
      if (data.panel) {
        setForm(data.panel);
        setPanels((prev) => {
          const exists = prev.some((p) => p.id === data.panel.id);
          const next = exists
            ? prev.map((p) => (p.id === data.panel.id ? data.panel : p))
            : [data.panel, ...prev];
          emitStatus(next);
          return next;
        });
      }
      setStatusMsg({
        type: 'success',
        text:
          action === 'publish'
            ? 'Emoji rol paneli kanala gönderildi ve tepkiler eklendi!'
            : 'Emoji rol paneli kaydedildi.',
      });
    } catch {
      setStatusMsg({ type: 'error', text: 'Sunucuyla iletişim kurulurken hata oluştu.' });
    } finally {
      setSaving(false);
      setPublishing(false);
    }
  };

  const handleDeletePanel = async (panelId) => {
    if (!(await confirm({ title: 'Emoji rol paneli silinsin mi?', text: 'Bu işlem geri alınamaz.', confirmLabel: 'Paneli sil', danger: true }))) return;
    try {
      const res = await fetch(
        `/api/guilds/${guildId}/reactionroles?panelId=${encodeURIComponent(panelId)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        const next = panels.filter((p) => p.id !== panelId);
        setPanels(next);
        emitStatus(next);
        if (form.id === panelId) {
          setForm(next[0] || EMPTY_PANEL);
        }
        setStatusMsg({ type: 'success', text: 'Panel silindi.' });
      } else {
        toast('Panel silinemedi.');
      }
    } catch {
      toast('Panel silinemedi.');
    }
  };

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
        <div className="flex items-center gap-2.5 flex-wrap">
          {panels.map((p) => (
            <div
              key={p.id}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                form.id === p.id
                  ? 'bg-white text-zinc-950 border-white font-semibold'
                  : 'bg-[#111113] text-zinc-300 border-white/[0.08] hover:border-white/20'
              }`}
              onClick={() => setForm(p)}
            >
              <span>{p.name}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeletePanel(p.id);
                }}
                className="opacity-60 hover:opacity-100 hover:text-rose-500"
                title="Paneli Sil"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setForm({ ...EMPTY_PANEL })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111113] hover:bg-[#1a1a1f] border border-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Panel</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSaveOrPublish('save')}
            disabled={saving || publishing}
            className="px-3.5 py-2 rounded-xl bg-[#111113] hover:bg-[#1a1a1f] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Kaydediliyor...' : 'Taslak Kaydet'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSaveOrPublish('publish')}
            disabled={saving || publishing}
            className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{publishing ? 'Gönderiliyor...' : 'Kanala Gönder & Tepki Ekle'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium border ${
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

      {/* 2 Sütun Yapılandırma + Önizleme */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sol Yapılandırma */}
        <div className="lg:col-span-7 bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="reactionroles-alan-1" className="text-xs font-medium text-zinc-300">Panel Adı</label>
              <input id="reactionroles-alan-1"
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reactionroles-alan-2" className="text-xs font-medium text-zinc-300 flex items-center gap-1">
                <Hash className="w-3.5 h-3.5 text-zinc-500" />
                <span>Hedef Metin Kanalı</span>
              </label>
              <select id="reactionroles-alan-2"
                value={form.channelId}
                onChange={(e) => setForm((f) => ({ ...f, channelId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Kanal seçin...</option>
                {textChannels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mod & Seçenekler */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06] cursor-pointer">
              <div>
                <div className="text-xs font-medium text-zinc-200">Tekil Seçim (Unique)</div>
                <div className="text-[11px] text-zinc-500">Bu panelden aynı anda en fazla 1 rol</div>
              </div>
              <input
                type="checkbox"
                checked={form.uniqueMode}
                onChange={(e) => setForm((f) => ({ ...f, uniqueMode: e.target.checked }))}
                className="accent-white cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06] cursor-pointer">
              <div>
                <div className="text-xs font-medium text-zinc-200">Mevcut Mesaja Bağla</div>
                <div className="text-[11px] text-zinc-500">Yeni mesaj atmadan var olan mesaja tepki ekle</div>
              </div>
              <input
                type="checkbox"
                checked={form.existingMessage}
                onChange={(e) => setForm((f) => ({ ...f, existingMessage: e.target.checked }))}
                className="accent-white cursor-pointer"
              />
            </label>
          </div>

          {form.existingMessage ? (
            <div className="space-y-1.5">
              <label htmlFor="reactionroles-alan-3" className="text-xs font-medium text-zinc-300">Mevcut Mesaj ID</label>
              <input id="reactionroles-alan-3"
                type="text"
                placeholder="Örn: 1234567890123456789"
                value={form.messageId}
                onChange={(e) => setForm((f) => ({ ...f, messageId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs font-mono text-zinc-200 focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="reactionroles-alan-4" className="text-xs font-medium text-zinc-300">Mesaj Başlığı</label>
                  <input id="reactionroles-alan-4"
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="reactionroles-alan-5" className="text-xs font-medium text-zinc-300">Vurgu Rengi</label>
                  <input id="reactionroles-alan-5"
                    type="color"
                    value={form.accentColor}
                    onChange={(e) => setForm((f) => ({ ...f, accentColor: e.target.value }))}
                    className="w-full h-9 rounded-xl bg-[#161618] border border-white/[0.08] p-1 cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reactionroles-alan-6" className="text-xs font-medium text-zinc-300">Açıklama</label>
                <textarea id="reactionroles-alan-6"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none resize-none"
                />
              </div>
            </div>
          )}

          {/* Emoji-Rol Eşleşme Ekleme */}
          <div className="pt-3 border-t border-white/[0.06] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">Emoji &amp; Rol Eşleşmeleri</span>
              <div className="flex flex-wrap gap-1">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setNewEmoji(em)}
                    className={`w-6 h-6 rounded text-xs flex items-center justify-center cursor-pointer ${
                      newEmoji === em ? 'bg-white/20' : 'bg-[#161618] hover:bg-white/10'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input aria-label={"Emoji (🔥 veya <:ad:id>)"}
                type="text"
                placeholder="Emoji (🔥 veya <:ad:id>)"
                value={newEmoji}
                onChange={(e) => setNewEmoji(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
              <select aria-label="Verilecek rol"
                value={newRoleId}
                onChange={(e) => setNewRoleId(e.target.value)}
                className="sm:col-span-4 px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Rol seçin...</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    @{r.name}
                  </option>
                ))}
              </select>
              <input aria-label="Açıklama (opsiyonel)"
                type="text"
                placeholder="Açıklama (opsiyonel)"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddReaction}
                disabled={!newEmoji.trim() || !newRoleId}
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Ekle
              </button>
            </div>

            {form.reactions.length > 0 && (
              <div className="space-y-1.5">
                {form.reactions.map((item, idx) => {
                  const roleObj = roles.find((r) => r.id === item.roleId);
                  return (
                    <div
                      key={`${item.emoji}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.06] text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base">{item.emoji}</span>
                        <span className="font-medium text-zinc-200 truncate">
                          @{roleObj?.name || item.roleId}
                        </span>
                        {item.label && (
                          <span className="text-[12px] text-zinc-500 truncate">({item.label})</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveReaction(idx)}
                        className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sağ Canlı Önizleme */}
        <div className="lg:col-span-5 bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">
              Canlı Discord Önizlemesi
            </span>
            <span className="text-[12px] text-zinc-500">
              {form.uniqueMode ? 'Tekil Seçim' : 'Çoklu Seçim'}
            </span>
          </div>

          <div
            className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 p-4 space-y-2.5"
            style={{ borderLeftColor: form.accentColor || '#5865F2' }}
          >
            <div className="text-xs font-bold text-white">{form.title || 'Emoji Rol Paneli'}</div>
            <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
              {form.description || 'Aşağıdaki tepkilere tıklayarak rol alabilirsiniz.'}
            </p>
            {form.reactions.length > 0 && (
              <div className="space-y-1 pt-1 text-xs text-zinc-200">
                {form.reactions.map((r, i) => {
                  const rObj = roles.find((x) => x.id === r.roleId);
                  return (
                    <div key={i} className="flex items-center gap-1.5">
                      <span>{r.emoji}</span>
                      <span className="text-zinc-500">—</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#5865F2]/20 text-[#8ea1e1] font-mono text-[12px]">
                        @{rObj?.name || 'Rol'}
                      </span>
                      {r.label && <span className="text-zinc-400 text-[12px]">({r.label})</span>}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tepki Hapları */}
            {form.reactions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/[0.06]">
                {form.reactions.map((r, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#2b2d31] border border-white/[0.08] text-xs text-zinc-200"
                  >
                    <span>{r.emoji}</span>
                    <span className="font-mono text-[12px] text-zinc-400">1</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
