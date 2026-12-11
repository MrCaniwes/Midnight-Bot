'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Image as ImageIcon,
  Film,
  Video,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Hash,
  Trash2,
  MessageSquare,
  Terminal,
} from 'lucide-react';

const MEDIA_TYPES = [
  {
    id: 'ALL_MEDIA',
    label: 'Resim & Video',
    desc: 'Hem fotoğraflara hem videolara izin verilir, düz yazı silinir.',
    icon: Film,
  },
  {
    id: 'IMAGE_ONLY',
    label: 'Sadece Resim',
    desc: 'Yalnızca fotoğraflara izin verilir. Video veya yazı atılamaz.',
    icon: ImageIcon,
  },
  {
    id: 'VIDEO_ONLY',
    label: 'Sadece Video',
    desc: 'Yalnızca video ve kliplere izin verilir. Fotoğraf veya yazı atılamaz.',
    icon: Video,
  },
];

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

export default function MediaChannelsDashboardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  const [mediaChannels, setMediaChannels] = useState([]);
  const [textChannels, setTextChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [sectionTab, setSectionTab] = useState('config'); // 'config' | 'list'
  const [previewMode, setPreviewMode] = useState('accepted'); // 'accepted' | 'rejected'

  const [form, setForm] = useState({
    channelId: '',
    allowedType: 'ALL_MEDIA',
    allowLinks: true,
    deleteWarningSeconds: 5,
    autoThread: true,
    autoReactions: '👍,❤️,🔥',
    exemptRoleIds: '',
  });

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
        if (detailsRes.ok) {
          const detailsData = await detailsRes.json();
          setGuildDetails(detailsData);
        }

        const res = await fetch(`/api/guilds/${guildId}/media`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items)) setMediaChannels(data.items);
          if (Array.isArray(data.textChannels)) {
            setTextChannels(data.textChannels);
            if (data.textChannels.length > 0 && !form.channelId) {
              setForm((prev) => ({ ...prev, channelId: data.textChannels[0].id }));
            }
          }
          if (Array.isArray(data.roles)) setRoles(data.roles);
        }
      } catch (err) {
        console.error('Medya kanalları verisi yüklenirken hata:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [guildId]);

  const selectedChannel = textChannels.find((c) => c.id === form.channelId);

  const handleSaveChannel = async (e) => {
    if (e) e.preventDefault();
    if (!guildId || !form.channelId) return;

    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: form }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSaveStatus({ type: 'success', text: 'Medya kanalı ayarları başarıyla kaydedildi!' });
        notifyModuleStatus('media', true);
        const updatedList = mediaChannels.filter((c) => c.channelId !== form.channelId);
        setMediaChannels([...updatedList, data.item]);
      } else {
        setSaveStatus({ type: 'error', text: data.error || 'Kaydetme işlemi başarısız oldu.' });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', text: 'Bağlantı hatası: ' + err.message });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveStatus(null), 4000);
    }
  };

  const handleDeleteChannel = async (channelId) => {
    if (!confirm('Bu kanaldaki medya kısıtlamasını kaldırmak istediğinizden emin misiniz?')) return;
    try {
      const res = await fetch(`/api/guilds/${guildId}/media?channelId=${channelId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setMediaChannels((prev) => prev.filter((c) => c.channelId !== channelId));
        setSaveStatus({ type: 'success', text: 'Kanal medya kısıtlaması kaldırıldı.' });
      }
    } catch (err) {
      alert('Silinemedi: ' + err.message);
    }
  };

  const handleEditSelect = (item) => {
    setForm({
      channelId: item.channelId,
      allowedType: item.allowedType || 'ALL_MEDIA',
      allowLinks: item.allowLinks ?? true,
      deleteWarningSeconds: item.deleteWarningSeconds ?? 5,
      autoThread: item.autoThread ?? true,
      autoReactions: item.autoReactions || '👍,❤️,🔥',
      exemptRoleIds: item.exemptRoleIds || '',
    });
    setSectionTab('config');
  };

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* Top Compact Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs text-zinc-300">
          <span
            className={`w-2 h-2 rounded-full ${
              mediaChannels.length > 0 ? 'bg-emerald-400' : 'bg-zinc-600'
            }`}
          />
          <span className="font-medium">Sadece Medya Kanalları</span>
          <span className="text-zinc-500 font-mono">• {mediaChannels.length} kanal aktif</span>
        </div>

        <button
          type="button"
          onClick={handleSaveChannel}
          disabled={saving || loading || !form.channelId}
          className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
        >
          {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Kaydediliyor...' : 'Kanal Ayarını Kaydet'}</span>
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
          <span>{saveStatus.text}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pulse">
          <div className="lg:col-span-7 h-[430px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[360px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Configuration Studio (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                MEDYA KANALI YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'config', label: 'Kural Ayarları' },
                  { id: 'list', label: `Aktif Kanallar (${mediaChannels.length})` },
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
              {sectionTab === 'config' ? (
                <div className="space-y-4 animate-fadeIn">
                  <div>
                    <label className={LABEL_CLASS}>Hedef Metin Kanalı *</label>
                    <select
                      value={form.channelId}
                      onChange={(e) => setForm({ ...form, channelId: e.target.value })}
                      className={INPUT_CLASS}
                    >
                      <option value="">Bir Metin Kanalı Seçin...</option>
                      {textChannels.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Kural bu kanala yazılan mesajlara uygulanır (Yöneticiler hariç).
                    </p>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>İzin Verilen Medya Türü</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {MEDIA_TYPES.map((type) => {
                        const Icon = type.icon;
                        const isSelected = form.allowedType === type.id;
                        return (
                          <button
                            key={type.id}
                            type="button"
                            onClick={() => setForm({ ...form, allowedType: type.id })}
                            className={`p-3 rounded-xl text-left border transition-colors ${
                              isSelected
                                ? 'bg-[#1c1c20] border-white/25 text-white'
                                : 'bg-[#161618] border-white/[0.06] text-zinc-400 hover:text-zinc-200 hover:border-white/[0.14]'
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-1">
                              <Icon className="w-3.5 h-3.5 text-zinc-300" />
                              <span className="font-semibold text-xs text-zinc-100">
                                {type.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500 leading-snug">{type.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div
                      onClick={() => setForm((prev) => ({ ...prev, allowLinks: !prev.allowLinks }))}
                      className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] flex items-center justify-between gap-3 cursor-pointer select-none transition-colors"
                    >
                      <div>
                        <span className="text-xs font-medium text-zinc-100 block">
                          Medya Linklerine İzin Ver
                        </span>
                        <span className="text-[11px] text-zinc-500">YouTube, TikTok, Tenor GIF vb.</span>
                      </div>
                      <ToggleSwitch
                        enabled={form.allowLinks}
                        onClick={(e) => {
                          e.stopPropagation();
                          setForm((prev) => ({ ...prev, allowLinks: !prev.allowLinks }));
                        }}
                      />
                    </div>

                    <div
                      onClick={() => setForm((prev) => ({ ...prev, autoThread: !prev.autoThread }))}
                      className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] flex items-center justify-between gap-3 cursor-pointer select-none transition-colors"
                    >
                      <div>
                        <span className="text-xs font-medium text-zinc-100 block">
                          Otomatik Yorum Başlığı
                        </span>
                        <span className="text-[11px] text-zinc-500">Medya altına Thread açar</span>
                      </div>
                      <ToggleSwitch
                        enabled={form.autoThread}
                        onClick={(e) => {
                          e.stopPropagation();
                          setForm((prev) => ({ ...prev, autoThread: !prev.autoThread }));
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Otomatik Tepkiler (Reactions)</label>
                      <input
                        type="text"
                        value={form.autoReactions}
                        onChange={(e) => setForm({ ...form, autoReactions: e.target.value })}
                        placeholder="Örn: 👍,❤️,🔥"
                        className={INPUT_CLASS}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Geçerli medyaya botun ekleyeceği emojiler (virgülle).
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">Silinme Uyarı Süresi</span>
                        <span className="font-mono text-zinc-300">
                          {form.deleteWarningSeconds === 0
                            ? 'Uyarı Yok'
                            : `${form.deleteWarningSeconds} Sn`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="20"
                        value={form.deleteWarningSeconds}
                        onChange={(e) =>
                          setForm({ ...form, deleteWarningSeconds: Number(e.target.value) })
                        }
                        className="w-full accent-white bg-zinc-800 rounded-lg cursor-pointer h-1.5"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] flex items-start gap-2.5 text-xs">
                    <Terminal className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-zinc-500 leading-relaxed">
                      Discord üzerinden{' '}
                      <code className="text-zinc-300 bg-[#111113] border border-white/[0.06] px-1.5 py-0.5 rounded font-mono">
                        /medya-kanali ekle
                      </code>{' '}
                      veya{' '}
                      <code className="text-zinc-300 bg-[#111113] border border-white/[0.06] px-1.5 py-0.5 rounded font-mono">
                        /medya-kanali liste
                      </code>{' '}
                      komutlarıyla da yönetebilirsiniz.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 animate-fadeIn">
                  {mediaChannels.length === 0 ? (
                    <div className="py-10 rounded-xl border border-dashed border-white/[0.08] text-center text-xs text-zinc-500">
                      Henüz ayarlanmış bir medya kanalı yok. &ldquo;Kural Ayarları&rdquo; sekmesinden kanal ekleyebilirsiniz.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[460px] overflow-y-auto subtle-scroll pr-1">
                      {mediaChannels.map((item) => {
                        const ch = textChannels.find((c) => c.id === item.channelId);
                        const typeObj =
                          MEDIA_TYPES.find((t) => t.id === item.allowedType) || MEDIA_TYPES[0];
                        return (
                          <div
                            key={item.channelId}
                            className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-white truncate">
                                  #{ch?.name || item.channelId}
                                </span>
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#242429] text-zinc-300 border border-white/[0.06]">
                                  {typeObj.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[11px] text-zinc-500 mt-1">
                                <span>Linkler: {item.allowLinks ? 'Açık' : 'Kapalı'}</span>
                                <span>Thread: {item.autoThread ? 'Açık' : 'Kapalı'}</span>
                                <span>Tepki: {item.autoReactions || 'Yok'}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleEditSelect(item)}
                                className="px-3 py-1.5 rounded-lg bg-[#111113] hover:bg-[#242429] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors"
                              >
                                Düzenle
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteChannel(item.channelId)}
                                className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 text-zinc-400 hover:text-rose-400 border border-white/[0.08] hover:border-rose-500/30 transition-colors"
                                title="Kaldır"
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
                {selectedChannel ? selectedChannel.name : 'galeri-medya'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              {/* Scenario Switcher */}
              <div className="grid grid-cols-2 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setPreviewMode('accepted')}
                  className={`py-1.5 px-2 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                    previewMode === 'accepted'
                      ? 'bg-[#242429] text-white border border-white/[0.08]'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>Medya Paylaşımı</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('rejected')}
                  className={`py-1.5 px-2 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                    previewMode === 'rejected'
                      ? 'bg-[#242429] text-white border border-white/[0.08]'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-400" />
                  <span>Düz Yazı (Silinir)</span>
                </button>
              </div>

              {/* Discord Chat Area */}
              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                {previewMode === 'accepted' ? (
                  <div className="flex items-start gap-2.5 animate-fadeIn">
                    <div className="w-8 h-8 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white font-semibold text-xs shrink-0">
                      A
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-white">Ahmet</span>
                        <span className="text-[10px] text-zinc-500">Bugün 20:30</span>
                      </div>

                      <div className="rounded-xl bg-[#1c1d22] border border-white/[0.08] h-28 flex items-center justify-center text-zinc-400 text-xs font-medium gap-2">
                        <ImageIcon className="w-4 h-4 text-zinc-400" />
                        <span>tatil_ani.jpg</span>
                      </div>

                      {form.autoReactions && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {form.autoReactions
                            .split(',')
                            .map((r) => r.trim())
                            .filter(Boolean)
                            .map((emoji, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-[#1c1d22] border border-white/[0.08] text-xs text-zinc-200 flex items-center gap-1"
                              >
                                <span>{emoji}</span>
                                <span className="text-[10px] text-zinc-400 font-mono">1</span>
                              </span>
                            ))}
                        </div>
                      )}

                      {form.autoThread && (
                        <div className="p-2 rounded-lg bg-[#1c1d22] border border-white/[0.06] flex items-center gap-2 text-xs">
                          <MessageSquare className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          <span className="font-medium text-zinc-200 text-[11px]">
                            💬・Ahmet Paylaşımı
                          </span>
                          <span className="text-[10px] text-zinc-500 ml-auto">Alt Başlık</span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="opacity-50 flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white font-semibold text-xs shrink-0">
                        M
                      </div>
                      <div className="text-xs">
                        <span className="font-semibold text-white">Mehmet</span>
                        <p className="text-zinc-400 line-through">
                          selam arkadaşlar bu akşam oyun var mı?
                        </p>
                        <span className="text-[10px] text-rose-400 font-medium">
                          [Bot tarafından silindi]
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white font-semibold text-xs shrink-0">
                        M
                      </div>
                      <div className="text-xs space-y-1">
                        <span className="font-semibold text-white">Midnight Bot</span>
                        <p className="text-rose-200 text-[11px] leading-relaxed">
                          @Mehmet, bu kanalda sohbet yasaktır! Lütfen yalnızca{' '}
                          <strong className="text-white">
                            {form.allowedType === 'IMAGE_ONLY'
                              ? 'resim/fotoğraf'
                              : form.allowedType === 'VIDEO_ONLY'
                              ? 'video'
                              : 'resim veya video'}
                          </strong>{' '}
                          paylaşın.
                        </p>
                        <span className="text-[10px] text-zinc-500 block">
                          (Bu uyarı {form.deleteWarningSeconds} saniye sonra otomatik silinir)
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  İzin:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {MEDIA_TYPES.find((t) => t.id === form.allowedType)?.label}
                  </strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[10px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    Link: {form.allowLinks ? 'Açık' : 'Kapalı'}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    Thread: {form.autoThread ? 'Açık' : 'Kapalı'}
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
