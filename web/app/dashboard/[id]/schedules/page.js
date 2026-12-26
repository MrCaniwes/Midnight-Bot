'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'next/navigation';
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Calendar,
  Plus,
  Trash2,
  Edit2,
  Send,
  Check,
  X,
  Shuffle,
  Hash,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import { usePanel } from '@/components/dashboard/PanelProvider';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-zinc-300 mb-1.5';

const INTERVAL_PRESETS = [
  { label: '30 Dk', val: 30 },
  { label: '1 Saat', val: 60 },
  { label: '2 Saat', val: 120 },
  { label: '4 Saat', val: 240 },
  { label: '6 Saat', val: 360 },
  { label: '12 Saat', val: 720 },
  { label: '24 Saat', val: 1440 },
];

const EMBED_PRESET_COLORS = ['#5865F2', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#8B5CF6'];

function IntervalPicker({ label, value, onChange }) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="schedules-alan-1" className="text-xs font-medium text-zinc-300">{label}</label>
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] text-zinc-500">Özel Dakika:</span>
          <input id="schedules-alan-1"
            type="number"
            min="10"
            max="10080"
            value={value}
            onChange={(e) => onChange(Math.max(10, Number(e.target.value)))}
            className="w-20 px-2 py-1 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-center text-zinc-100 font-mono outline-none"
          />
          <span className="text-[12px] text-zinc-500">Dk</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {INTERVAL_PRESETS.map((item) => (
          <button
            key={item.val}
            type="button"
            onClick={() => onChange(item.val)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
              value === item.val
                ? 'bg-white text-zinc-950 border-white font-semibold'
                : 'bg-[#111113] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function formatIntervalLabel(minutes) {
  return minutes >= 60 ? `${minutes / 60} Saat` : `${minutes} Dk`;
}

export default function ScheduledAnnouncementsPage() {
  const { toast, confirm, failLoad } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [testingId, setTestingId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);

  const [formName, setFormName] = useState('');
  const [formChannelId, setFormChannelId] = useState('');
  const [formMode, setFormMode] = useState('INTERVAL'); // 'INTERVAL' | 'DAILY' | 'POOL'
  const [formIntervalMinutes, setFormIntervalMinutes] = useState(120);
  const [formDailyTime, setFormDailyTime] = useState('20:00');
  const [formContent, setFormContent] = useState('');
  const [formPool, setFormPool] = useState(['']);
  const [formIsEmbed, setFormIsEmbed] = useState(false);
  const [formEmbedTitle, setFormEmbedTitle] = useState('');
  const [formEmbedColor, setFormEmbedColor] = useState('#5865F2');
  const [formEnabled, setFormEnabled] = useState(true);
  const [modalSaving, setModalSaving] = useState(false);

  const loadData = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const [guildRes, schedRes] = await Promise.all([
        fetch(`/api/guilds/${guildId}/details`),
        fetch(`/api/guilds/${guildId}/schedules`),
      ]);

      if (guildRes.ok) {
        const gData = await guildRes.json();
        setGuildDetails(gData);
      }

      if (schedRes.ok) {
        const sData = await schedRes.json();
        if (Array.isArray(sData.schedules)) {
          setSchedules(sData.schedules);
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

  useEffect(() => {
    setMounted(true);
  }, []);

  const textChannels = guildDetails?.textChannels || [];

  const handleOpenNew = () => {
    setEditingSchedule(null);
    setFormName('Yeni Zamanlanmış Duyuru');
    setFormChannelId(textChannels[0]?.id || '');
    setFormMode('INTERVAL');
    setFormIntervalMinutes(120);
    setFormDailyTime('20:00');
    setFormContent('📢 Merhaba {sunucu} ailesi! Kurallara uymayı ve sohbetin tadını çıkarmayı unutmayın!');
    setFormPool([
      '📢 Sunucumuzun kurallarını okumayı unutmayın!',
      "✨ Her gün saat 20:00'de ses odalarında etkinliklerimiz başlıyor!",
      '🚀 Sunucumuza boost basarak özel roller ve avantajlar kazanabilirsiniz!',
    ]);
    setFormIsEmbed(true);
    setFormEmbedTitle('📢 Sunucu Hatırlatıcısı');
    setFormEmbedColor('#5865F2');
    setFormEnabled(true);
    setModalOpen(true);
  };

  const handleOpenEdit = (sched) => {
    setEditingSchedule(sched);
    setFormName(sched.name || 'Zamanlanmış Mesaj');
    setFormChannelId(sched.channelId || textChannels[0]?.id || '');
    setFormMode(sched.mode || 'INTERVAL');
    setFormIntervalMinutes(sched.intervalMinutes || 120);
    setFormDailyTime(sched.dailyTime || '20:00');
    setFormContent(sched.content || '');
    setFormPool(Array.isArray(sched.pool) && sched.pool.length > 0 ? sched.pool : ['']);
    setFormIsEmbed(Boolean(sched.isEmbed));
    setFormEmbedTitle(sched.embedTitle || '');
    setFormEmbedColor(sched.embedColor || '#5865F2');
    setFormEnabled(sched.enabled !== undefined ? sched.enabled : true);
    setModalOpen(true);
  };

  const handleSaveModal = async () => {
    if (!formName.trim()) {
      toast('Lütfen görev adı belirtin.');
      return;
    }
    if (!formChannelId) {
      toast('Lütfen hedef metin kanalı seçin.');
      return;
    }
    if (formMode !== 'POOL' && !formContent.trim()) {
      toast('Lütfen gönderilecek mesaj içeriğini girin.');
      return;
    }
    if (formMode === 'POOL') {
      const validPool = formPool.filter((p) => p.trim().length > 0);
      if (validPool.length === 0) {
        toast('Lütfen havuz için en az 1 mesaj ekleyin.');
        return;
      }
    }

    setModalSaving(true);
    try {
      const payload = {
        id: editingSchedule?.id,
        name: formName,
        channelId: formChannelId,
        mode: formMode,
        intervalMinutes: Number(formIntervalMinutes) || 120,
        dailyTime: formDailyTime,
        content: formContent,
        pool: formPool.filter((p) => p.trim().length > 0),
        isEmbed: formIsEmbed,
        embedTitle: formEmbedTitle,
        embedColor: formEmbedColor,
        enabled: formEnabled,
      };

      const res = await fetch(`/api/guilds/${guildId}/schedules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        if (data.warning) toast(data.warning, 'warning');
        else setSaveStatus({ type: 'success', text: 'Zamanlanmış duyuru kaydedildi.' });
        notifyModuleStatus('schedules', true);
        setModalOpen(false);
        loadData();
      } else {
        toast(data.error || 'Kaydetme işlemi başarısız oldu.');
      }
    } catch (err) {
      toast('Bağlantı hatası: ' + err.message);
    } finally {
      setModalSaving(false);
      setTimeout(() => setSaveStatus(null), 4000);
    }
  };

  const handleToggle = async (sched) => {
    try {
      const updated = { ...sched, enabled: !sched.enabled };
      const res = await fetch(`/api/guilds/${guildId}/schedules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error('Kayıt başarısız');
      setSchedules((prev) =>
        prev.map((s) => (s.id === sched.id ? { ...s, enabled: !s.enabled } : s))
      );
    } catch (err) {
      console.error('Durum değiştirme hatası:', err);
      toast('Durum değiştirilemedi.');
    }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Zamanlanmış duyuru silinsin mi?', text: 'Bu işlem geri alınamaz.', confirmLabel: 'Duyuruyu sil', danger: true }))) return;
    try {
      const res = await fetch(`/api/guilds/${guildId}/schedules?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSchedules((prev) => prev.filter((s) => s.id !== id));
        setSaveStatus({ type: 'success', text: 'Duyuru silindi.' });
        setTimeout(() => setSaveStatus(null), 3000);
      } else {
        toast('Duyuru silinemedi.');
      }
    } catch (err) {
      toast('Silme hatası: ' + err.message);
    }
  };

  const handleTestSend = async (sched) => {
    setTestingId(sched.id);
    try {
      const res = await fetch(`/api/guilds/${guildId}/schedules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TEST',
          schedule: sched,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSaveStatus({
          type: 'success',
          text: `Test mesajı #${data.channelName} kanalına başarıyla gönderildi!`,
        });
      } else {
        setSaveStatus({
          type: 'error',
          text: `Test başarısız: ${data.error || 'Bilinmeyen hata'}`,
        });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', text: 'Bağlantı hatası: ' + err.message });
    } finally {
      setTestingId(null);
      setTimeout(() => setSaveStatus(null), 5000);
    }
  };

  const handleAddPoolItem = () => setFormPool((prev) => [...prev, '']);
  const handleUpdatePoolItem = (index, value) => {
    const updated = [...formPool];
    updated[index] = value;
    setFormPool(updated);
  };
  const handleRemovePoolItem = (index) => {
    if (formPool.length <= 1) return;
    setFormPool((prev) => prev.filter((_, i) => i !== index));
  };

  const activeCount = schedules.filter((s) => s.enabled).length;
  const intervalCount = schedules.filter((s) => s.mode === 'INTERVAL').length;
  const dailyCount = schedules.filter((s) => s.mode === 'DAILY').length;
  const poolCount = schedules.filter((s) => s.mode === 'POOL').length;

  const statCards = [
    { label: 'Aktif Görevler', value: activeCount, suffix: `/ ${schedules.length} Toplam`, icon: Check },
    { label: 'Klasik Aralık', value: intervalCount, suffix: 'Görev', icon: Clock },
    { label: 'Her Gün Saatte', value: dailyCount, suffix: 'Görev', icon: Calendar },
    { label: 'Mesaj Havuzu', value: poolCount, suffix: 'Rotasyon', icon: Shuffle },
  ];

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* Top Compact Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs text-zinc-300">
          <span
            className={`w-2 h-2 rounded-full ${
              activeCount > 0 ? 'bg-emerald-400' : 'bg-zinc-600'
            }`}
          />
          <span className="font-medium">Zamanlanmış Mesajlar</span>
          <span className="text-zinc-500 font-mono">
            • {activeCount}/{schedules.length} aktif
          </span>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Yeni Otomasyon Ekle</span>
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

      {/* Compact 4-Stat Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="p-4 rounded-2xl bg-[#111113] border border-white/[0.08] flex items-center justify-between gap-3"
            >
              <div>
                <span className="text-[12px] font-medium text-zinc-400 block">{stat.label}</span>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-xl font-semibold text-white font-mono">{stat.value}</span>
                  <span className="text-[12px] text-zinc-500">{stat.suffix}</span>
                </div>
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#161618] border border-white/[0.06] flex items-center justify-center text-zinc-400 shrink-0">
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Schedules List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
            TANIMLI GÖREVLER ({schedules.length})
          </span>
        </div>

        <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4">
          {loading ? (
            <div className="space-y-2.5 animate-pulse">
              <div className="h-24 rounded-xl bg-[#161618] border border-white/[0.06]" />
              <div className="h-24 rounded-xl bg-[#161618] border border-white/[0.06]" />
            </div>
          ) : schedules.length === 0 ? (
            <div className="py-10 px-4 rounded-xl border border-dashed border-white/[0.08] text-center space-y-3">
              <div className="w-10 h-10 mx-auto rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-zinc-400">
                <Clock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-zinc-100">
                  Henüz Zamanlanmış Bir Görev Yok
                </h3>
                <p className="text-[12px] text-zinc-500 max-w-md mx-auto leading-relaxed">
                  Belirli aralıklarla kuralları hatırlatan, her gün belirli bir saatte duyuru geçen veya mesaj havuzundan sırayla gönderim yapan otomasyonlar tanımlayabilirsiniz.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenNew}
                className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>İlk Görevi Tanımla</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {schedules.map((sched) => {
                const targetChannel = textChannels.find((c) => c.id === sched.channelId);
                const isPool = sched.mode === 'POOL';
                const poolItems = Array.isArray(sched.pool) ? sched.pool : [];

                return (
                  <div
                    key={sched.id}
                    className={`p-4 rounded-xl bg-[#161618] border border-white/[0.06] transition-opacity ${
                      sched.enabled ? 'opacity-100' : 'opacity-65'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-2.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xs font-semibold text-white">{sched.name}</h3>

                          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#111113] text-zinc-300 border border-white/[0.08] inline-flex items-center gap-1">
                            {sched.mode === 'INTERVAL' && (
                              <>
                                <Clock className="w-3 h-3 text-zinc-400" />
                                <span>Her {formatIntervalLabel(sched.intervalMinutes)}</span>
                              </>
                            )}
                            {sched.mode === 'DAILY' && (
                              <>
                                <Calendar className="w-3 h-3 text-zinc-400" />
                                <span>Her Gün {sched.dailyTime}</span>
                              </>
                            )}
                            {sched.mode === 'POOL' && (
                              <>
                                <Shuffle className="w-3 h-3 text-zinc-400" />
                                <span>
                                  Havuz ({poolItems.length}) • Her {formatIntervalLabel(sched.intervalMinutes)}
                                </span>
                              </>
                            )}
                          </span>

                          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#111113] text-zinc-400 border border-white/[0.06] inline-flex items-center gap-1">
                            <Hash className="w-3 h-3" />
                            <span>{targetChannel ? targetChannel.name : 'Bilinmeyen Kanal'}</span>
                          </span>

                          {sched.isEmbed && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#242429] text-zinc-300 border border-white/[0.06]">
                              Embed
                            </span>
                          )}
                        </div>

                        <div className="p-3 rounded-lg bg-[#111113] border border-white/[0.06] text-xs text-zinc-300">
                          {isPool ? (
                            <div className="space-y-1">
                              <div className="text-[12px] font-medium text-zinc-400">
                                Havuz Mesajları ({poolItems.length}):
                              </div>
                              <ul className="list-disc list-inside space-y-0.5 text-[12px] text-zinc-400">
                                {poolItems.slice(0, 3).map((item, idx) => (
                                  <li key={idx} className="truncate text-zinc-300">
                                    {item}
                                  </li>
                                ))}
                                {poolItems.length > 3 && (
                                  <li className="text-zinc-500">...ve {poolItems.length - 3} mesaj daha</li>
                                )}
                              </ul>
                            </div>
                          ) : (
                            <p className="line-clamp-2 leading-relaxed">
                              {sched.content || 'İçerik belirtilmemiş'}
                            </p>
                          )}
                        </div>

                        <p className="text-[12px] text-zinc-500 font-mono">
                          Son Gönderim:{' '}
                          {sched.lastSentAt
                            ? new Date(sched.lastSentAt).toLocaleString('tr-TR')
                            : 'Henüz tetiklenmedi'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => handleTestSend(sched)}
                          disabled={testingId === sched.id}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111113] hover:bg-[#1f1f23] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors disabled:opacity-50"
                          title="Bu mesajı şu anda test olarak gönderir"
                        >
                          {testingId === sched.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-zinc-400" />
                          ) : (
                            <Send className="w-3.5 h-3.5 text-zinc-400" />
                          )}
                          <span>{testingId === sched.id ? 'Gönderiliyor...' : 'Test Et'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(sched)}
                          className="p-1.5 rounded-lg bg-[#111113] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-300 hover:text-white transition-colors"
                          title="Düzenle"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(sched.id)}
                          className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="ml-1">
                          <ToggleSwitch label={`${sched.name} aktif`}
                            enabled={Boolean(sched.enabled)}
                            onClick={() => handleToggle(sched)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Portal Modal */}
      {mounted &&
        modalOpen &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label={editingSchedule
                        ? 'Zamanlanmış Duyuruyu Düzenle'
                        : 'Yeni Zamanlanmış Duyuru Oluştur'} className="fixed inset-0 z-[9999] overflow-y-auto bg-black/75 backdrop-blur-sm">
            <div className="min-h-full flex items-center justify-center p-3 sm:p-6 text-left">
              <div className="w-full max-w-2xl flex flex-col max-h-[85vh] rounded-2xl bg-[#111113] border border-white/[0.08] shadow-2xl overflow-hidden my-auto animate-fadeIn">
                {/* Modal Header */}
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06] shrink-0">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {editingSchedule
                        ? 'Zamanlanmış Duyuruyu Düzenle'
                        : 'Yeni Zamanlanmış Duyuru Oluştur'}
                    </h3>
                    <p className="text-[12px] text-zinc-500">
                      Mod seçin, hedef kanalı ve duyuru içeriklerini belirleyin.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="p-1.5 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-400 hover:text-white transition-colors"
                    title="Kapat"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="flex-1 overflow-y-auto subtle-scroll min-h-0 p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="schedules-alan-2" className={LABEL_CLASS}>Görev Adı</label>
                      <input id="schedules-alan-2"
                        type="text"
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="Örn: Sosyal Medya Hatırlatıcısı"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="schedules-alan-3" className={LABEL_CLASS}>Hedef Metin Kanalı</label>
                      <select id="schedules-alan-3"
                        value={formChannelId}
                        onChange={(e) => setFormChannelId(e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="" disabled>
                          Kanal Seçin...
                        </option>
                        {textChannels.map((c) => (
                          <option key={c.id} value={c.id}>
                            #{c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Mode Switcher */}
                  <div>
                    <label className={LABEL_CLASS}>Çalışma Modu</label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#161618] border border-white/[0.06]">
                      {[
                        { id: 'INTERVAL', label: '1. Klasik Aralık', sub: 'Her X Saatte Bir', icon: Clock },
                        { id: 'DAILY', label: '2. Belirli Saat', sub: 'Her Gün Saatte', icon: Calendar },
                        { id: 'POOL', label: '3. Mesaj Havuzu', sub: 'Rotasyon / Sırayla', icon: Shuffle },
                      ].map((m) => {
                        const Icon = m.icon;
                        const active = formMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setFormMode(m.id)}
                            className={`flex flex-col items-center justify-center p-2.5 rounded-lg text-xs transition-colors ${
                              active
                                ? 'bg-[#242429] text-white border border-white/[0.08] font-semibold'
                                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 mb-1" />
                            <span>{m.label}</span>
                            <span className="text-[11px] font-normal text-zinc-500">{m.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mode Specific Params */}
                  {formMode === 'INTERVAL' && (
                    <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                      <IntervalPicker
                        label="Gönderim Sıklığı (Aralık)"
                        value={formIntervalMinutes}
                        onChange={setFormIntervalMinutes}
                      />
                    </div>
                  )}

                  {formMode === 'DAILY' && (
                    <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                      <label htmlFor="schedules-alan-4" className="block text-xs font-medium text-zinc-300">
                        Her Gün Gönderilecek Saat (TSİ)
                      </label>
                      <input id="schedules-alan-4"
                        type="time"
                        value={formDailyTime}
                        onChange={(e) => setFormDailyTime(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-white font-mono outline-none focus:border-zinc-500"
                      />
                      <p className="text-[12px] text-zinc-500">
                        Örn: Saat <code className="text-zinc-300 font-mono">20:00</code> ayarlandığında her akşam tam 20:00&apos;de gönderilir.
                      </p>
                    </div>
                  )}

                  {formMode === 'POOL' && (
                    <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-zinc-100">
                            Mesaj Havuzu (Rotasyon)
                          </div>
                          <p className="text-[12px] text-zinc-500 mt-0.5">
                            Aynı mesaj üst üste gitmeyecek şekilde sırayla/rastgele seçilir.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleAddPoolItem}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#111113] hover:bg-[#1f1f23] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-colors shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Mesaj Ekle</span>
                        </button>
                      </div>

                      <div className="pt-2.5 border-t border-white/[0.06]">
                        <IntervalPicker
                          label="Havuzdan Seçim Aralığı"
                          value={formIntervalMinutes}
                          onChange={setFormIntervalMinutes}
                        />
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto subtle-scroll pr-1">
                        {formPool.map((msg, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <span className="text-[12px] font-mono text-zinc-500 pt-2 w-5 text-right shrink-0">
                              {idx + 1}.
                            </span>
                            <textarea aria-label="Mesaj metni"
                              rows={2}
                              value={msg}
                              onChange={(e) => handleUpdatePoolItem(idx, e.target.value)}
                              placeholder={`Mesaj ${idx + 1} içeriği...`}
                              className="flex-1 px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none"
                            />
                            {formPool.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemovePoolItem(idx)}
                                className="p-2 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors mt-0.5"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {formMode !== 'POOL' && (
                    <div>
                      <label htmlFor="schedules-alan-5" className={LABEL_CLASS}>Gönderilecek Mesaj İçeriği</label>
                      <textarea id="schedules-alan-5"
                        rows={3}
                        value={formContent}
                        onChange={(e) => setFormContent(e.target.value)}
                        placeholder="Mesajınızı buraya yazın..."
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] text-[12px] text-zinc-400">
                    <span className="font-medium text-zinc-200">Dinamik Değişkenler:</span>{' '}
                    <code className="text-zinc-300 font-mono">{'{sunucu}'}</code>,{' '}
                    <code className="text-zinc-300 font-mono">{'{uye_sayisi}'}</code>,{' '}
                    <code className="text-zinc-300 font-mono">{'{tarih}'}</code>,{' '}
                    <code className="text-zinc-300 font-mono">{'{saat}'}</code>
                  </div>

                  {/* Embed Settings */}
                  <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                    <div
                      onClick={() => setFormIsEmbed(!formIsEmbed)}
                      className="flex items-center justify-between gap-3 cursor-pointer select-none"
                    >
                      <div>
                        <div className="text-xs font-medium text-zinc-100">
                          Discord Embed Kartı Olarak Gönder
                        </div>
                        <p className="text-[12px] text-zinc-500">
                          Mesajı düz yazı yerine renkli Discord kartı içine alır.
                        </p>
                      </div>
                      <ToggleSwitch label="Discord Embed Kartı Olarak Gönder"
                        enabled={formIsEmbed}
                        onClick={(e) => {
                          e.stopPropagation();
                          setFormIsEmbed(!formIsEmbed);
                        }}
                      />
                    </div>

                    {formIsEmbed && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/[0.06]">
                        <div>
                          <label htmlFor="schedules-alan-6" className="block text-[12px] font-medium text-zinc-400 mb-1">
                            Embed Başlığı
                          </label>
                          <input id="schedules-alan-6"
                            type="text"
                            value={formEmbedTitle}
                            onChange={(e) => setFormEmbedTitle(e.target.value)}
                            placeholder="Örn: 📢 Sunucu Hatırlatıcısı"
                            className="w-full px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-white outline-none focus:border-zinc-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[12px] font-medium text-zinc-400 mb-1">
                            Embed Rengi
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            <input aria-label="Renk seç"
                              type="color"
                              value={formEmbedColor}
                              onChange={(e) => setFormEmbedColor(e.target.value)}
                              className="w-8 h-8 rounded-lg border border-white/[0.08] bg-[#111113] p-0.5 cursor-pointer shrink-0"
                            />
                            <input aria-label="Renk kodu (Hex)"
                              type="text"
                              value={formEmbedColor}
                              onChange={(e) => setFormEmbedColor(e.target.value)}
                              className="w-20 px-2.5 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-white font-mono uppercase outline-none"
                            />
                            <div className="flex items-center gap-1">
                              {EMBED_PRESET_COLORS.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setFormEmbedColor(c)}
                                  className={`w-5 h-5 rounded-md transition-transform ${
                                    formEmbedColor.toLowerCase() === c.toLowerCase()
                                      ? 'scale-110 ring-2 ring-white'
                                      : 'opacity-75 hover:opacity-100'
                                  }`}
                                  style={{ backgroundColor: c }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-white/[0.06] shrink-0">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs font-medium text-zinc-300 transition-colors"
                  >
                    İptal
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveModal}
                    disabled={modalSaving}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {modalSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Kaydediliyor...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {editingSchedule ? 'Değişiklikleri Güncelle' : 'Görevi Başlat'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
