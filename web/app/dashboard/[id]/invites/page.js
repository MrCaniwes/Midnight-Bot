'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import DiscordMarkdown from '@/components/DiscordMarkdown';
import {
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Hash,
  Copy,
  Check,
  Trash2,
  Plus,
  Trophy,
} from 'lucide-react';

const PRESET_COLORS = [
  { name: 'Discord Blurple', hex: '#5865F2' },
  { name: 'Zümrüt Yeşili', hex: '#10B981' },
  { name: 'Okyanus Mavisi', hex: '#06B6D4' },
  { name: 'Kehribar Sarısı', hex: '#F59E0B' },
  { name: 'Yakut Kırmızısı', hex: '#EF4444' },
  { name: 'Gece Moru', hex: '#8B5CF6' },
];

const PLACEHOLDERS = [
  { tag: '{user}', label: 'Üye Etiketi (@üye)' },
  { tag: '{username}', label: 'Üye Adı' },
  { tag: '{inviter}', label: 'Davet Eden (@davetçi)' },
  { tag: '{invitername}', label: 'Davet Eden Adı' },
  { tag: '{total}', label: 'Toplam Geçerli Davet' },
  { tag: '{regular}', label: 'Normal Katılım' },
  { tag: '{fake}', label: 'Sahte / Şüpheli' },
  { tag: '{left}', label: 'Ayrılan Üye' },
  { tag: '{bonus}', label: 'Bonus Davet' },
  { tag: '{memberCount}', label: 'Toplam Üye Sayısı' },
  { tag: '{guildName}', label: 'Sunucu Adı' },
];

const TEMPLATE_FIELDS = [
  { key: 'welcomeMessage', preview: 'welcome', label: 'Standart Davet Karşılama Şablonu', shortLabel: 'Karşılama' },
  { key: 'vanityMessage', preview: 'vanity', label: 'Özel URL (Vanity) ile Katılım Şablonu', shortLabel: 'Özel URL' },
  { key: 'leaveMessage', preview: 'leave', label: 'Sunucudan Ayrılma Şablonu', shortLabel: 'Ayrılma' },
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

export default function InvitesDashboardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [user, setUser] = useState(null);
  const [guildDetails, setGuildDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [copiedTag, setCopiedTag] = useState(null);
  const [sectionTab, setSectionTab] = useState('general'); // 'general' | 'messages' | 'rewards'
  const [previewTab, setPreviewTab] = useState('welcome'); // 'welcome' | 'vanity' | 'leave'

  const [settings, setSettings] = useState({
    enabled: true,
    channelId: '',
    leaveChannelId: '',
    fakeThresholdDays: 7,
    messageType: 'EMBED',
    welcomeMessage: '🎉 {user} sunucuya katıldı! Davet eden: {inviter} (**{total}** davet)',
    leaveMessage: '📤 {user} aramızdan ayrıldı. Davet eden: {inviter} (Kalan: **{total}** davet)',
    vanityMessage: '🎉 {user} sunucuya **Özel URL (Vanity)** ile katıldı!',
    directMessage: '🎉 {user} sunucuya doğrudan veya bot ile katıldı!',
    embedTitle: '📥 Yeni Üye Katıldı!',
    embedColor: '#5865F2',
    rewards: [],
  });

  const [leaderboard, setLeaderboard] = useState([]);
  const [textChannels, setTextChannels] = useState([]);
  const [roles, setRoles] = useState([]);

  const [newRewardCount, setNewRewardCount] = useState(5);
  const [newRewardRoleId, setNewRewardRoleId] = useState('');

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

        const res = await fetch(`/api/guilds/${guildId}/invites`);
        if (res.ok) {
          const data = await res.json();
          if (data.settings) {
            setSettings({
              enabled: data.settings.enabled ?? true,
              channelId: data.settings.channelId || '',
              leaveChannelId: data.settings.leaveChannelId || '',
              fakeThresholdDays: data.settings.fakeThresholdDays ?? 7,
              messageType: data.settings.messageType || 'EMBED',
              welcomeMessage:
                data.settings.welcomeMessage ||
                '🎉 {user} sunucuya katıldı! Davet eden: {inviter} (**{total}** davet)',
              leaveMessage:
                data.settings.leaveMessage ||
                '📤 {user} aramızdan ayrıldı. Davet eden: {inviter} (Kalan: **{total}** davet)',
              vanityMessage:
                data.settings.vanityMessage ||
                '🎉 {user} sunucuya **Özel URL (Vanity)** ile katıldı!',
              directMessage:
                data.settings.directMessage ||
                '🎉 {user} sunucuya doğrudan veya bot ile katıldı!',
              embedTitle: data.settings.embedTitle || '📥 Yeni Üye Katıldı!',
              embedColor: data.settings.embedColor || '#5865F2',
              rewards: Array.isArray(data.settings.rewards) ? data.settings.rewards : [],
            });
          }
          if (Array.isArray(data.leaderboard)) setLeaderboard(data.leaderboard);
          if (Array.isArray(data.textChannels)) setTextChannels(data.textChannels);
          if (Array.isArray(data.roles)) {
            setRoles(data.roles);
            if (data.roles.length > 0) {
              setNewRewardRoleId(data.roles[0].id);
            }
          }
        }
      } catch (err) {
        console.error('Davet verisi yüklenirken hata:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [guildId]);

  const guild = guildDetails?.guild;
  const selectedLogChannel = textChannels.find((c) => c.id === settings.channelId);
  const selectedLeaveChannel = textChannels.find((c) => c.id === settings.leaveChannelId);

  const handleCopy = (tag) => {
    navigator.clipboard.writeText(tag);
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(null), 2000);
  };

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleAddReward = () => {
    if (!newRewardRoleId || newRewardCount <= 0) return;
    const foundRole = roles.find((r) => r.id === newRewardRoleId);
    const roleName = foundRole ? foundRole.name : 'Rol';

    const existing = settings.rewards.find((r) => r.count === Number(newRewardCount));
    if (existing) {
      alert(`${newRewardCount} davet için zaten bir ödül rolü tanımlanmış.`);
      return;
    }

    const updated = [
      ...settings.rewards,
      {
        count: Number(newRewardCount),
        roleId: newRewardRoleId,
        roleName,
      },
    ].sort((a, b) => a.count - b.count);

    setSettings({ ...settings, rewards: updated });
    setNewRewardCount((prev) => prev + 5);
  };

  const handleRemoveReward = (index) => {
    const updated = [...settings.rewards];
    updated.splice(index, 1);
    setSettings({ ...settings, rewards: updated });
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!guildId) return;

    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.success || data.settings)) {
        setSaveStatus({ type: 'success', text: 'Davet takip ayarları başarıyla kaydedildi!' });
        notifyModuleStatus('invites', settings.enabled);
        if (data.settings) setSettings(data.settings);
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

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d?.user) setUser(d.user);
      })
      .catch(() => {});
  }, []);

  const viewerName = user?.global_name || user?.username || 'Kullanıcı';

  const renderPreviewDescription = (raw) => {
    if (!raw) return '';
    return raw
      .replace(/\{user\}|<kullanıcı>|<kullanıcıetiket>/g, `@${viewerName}`)
      .replace(/\{username\}|<kullanıcıadı>/g, viewerName)
      .replace(/\{inviter\}|<daveteden>/g, `@${viewerName}`)
      .replace(/\{invitername\}|<davetedenadı>/g, viewerName)
      .replace(/\{total\}|<toplam>|<davetsayısı>/g, '14')
      .replace(/\{regular\}|<normal>/g, '12')
      .replace(/\{fake\}|<sahte>/g, '0')
      .replace(/\{left\}|<ayrılan>/g, '1')
      .replace(/\{bonus\}|<bonus>/g, '3')
      .replace(/\{memberCount\}|<üyesayısı>/g, String(guild?.memberCount || 342))
      .replace(/\{guildName\}|<sunucuadı>/g, guild?.name || 'Sunucumuz');
  };

  const activePreviewMessage =
    previewTab === 'vanity'
      ? settings.vanityMessage
      : previewTab === 'leave'
      ? settings.leaveMessage
      : settings.welcomeMessage;

  const activePreviewChannel =
    previewTab === 'leave' && selectedLeaveChannel
      ? selectedLeaveChannel.name
      : selectedLogChannel?.name || 'davet-log';

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* Top Compact Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-3">
            <span
              className={`w-2 h-2 rounded-full ${
                settings.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
            <span className="text-xs font-medium text-zinc-200">Davet Takip Sistemi</span>
            <ToggleSwitch
              enabled={settings.enabled}
              onClick={() => updateSetting('enabled', !settings.enabled)}
            />
          </div>

          {leaderboard.length > 0 && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-[11px] text-zinc-400 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-zinc-400" />
              <span>{leaderboard.length} aktif davetçi kayıtlı</span>
            </div>
          )}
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
                DAVET YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'general', label: 'Kanallar & Filtre' },
                  { id: 'messages', label: 'Mesaj Şablonları' },
                  { id: 'rewards', label: `Rol Ödülleri (${settings.rewards.length})` },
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
              {/* TAB 1: Kanallar & Filtre */}
              {sectionTab === 'general' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={LABEL_CLASS}>Davet Karşılama Log Kanalı</label>
                      <select
                        value={settings.channelId}
                        onChange={(e) => updateSetting('channelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Kanal Seçilmedi (Mesaj Atılmaz)</option>
                        {textChannels.map((c) => (
                          <option key={c.id} value={c.id}>
                            #{c.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Üye katıldığında davet bildirimi buraya gönderilir.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Ayrılma Log Kanalı (Opsiyonel)</label>
                      <select
                        value={settings.leaveChannelId}
                        onChange={(e) => updateSetting('leaveChannelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Ayrılma Mesajı Gönderme</option>
                        {textChannels.map((c) => (
                          <option key={c.id} value={c.id}>
                            #{c.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Üye ayrıldığında davetçiden düşüş burada loglanır.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-200">Sahte Hesap Gün Eşiği</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#111113] border border-white/[0.08] text-amber-400 font-mono text-xs font-medium">
                        {settings.fakeThresholdDays} Gün
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={settings.fakeThresholdDays}
                      onChange={(e) => updateSetting('fakeThresholdDays', Number(e.target.value))}
                      className="w-full accent-white bg-zinc-800 rounded-lg cursor-pointer h-1.5"
                    />
                    <p className="text-[11px] text-zinc-500 leading-relaxed">
                      Discord hesabı oluşturulalı bu günden az olan kullanıcılar{' '}
                      <strong className="text-zinc-300">sahte davet</strong> olarak sayılır ve net davet toplamına eklenmez.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] flex items-start gap-3 text-xs">
                    <Trophy className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-medium text-zinc-200">Discord Slash Komutları</div>
                      <p className="text-[11px] text-zinc-500">
                        Sunucunuzda{' '}
                        <code className="text-zinc-300 bg-[#111113] border border-white/[0.06] px-1.5 py-0.5 rounded font-mono">
                          /davet istatistik
                        </code>{' '}
                        ve{' '}
                        <code className="text-zinc-300 bg-[#111113] border border-white/[0.06] px-1.5 py-0.5 rounded font-mono">
                          /davet liderlik
                        </code>{' '}
                        komutları otomatik olarak çalışır.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Mesaj Şablonları */}
              {sectionTab === 'messages' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-zinc-300">Bildirim Formatı</span>
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#161618] border border-white/[0.06] text-xs font-medium">
                      {[
                        { id: 'EMBED', label: 'Discord Embed' },
                        { id: 'TEXT', label: 'Düz Metin' },
                      ].map((fmt) => (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => updateSetting('messageType', fmt.id)}
                          className={`px-3 py-1 rounded-lg transition-colors ${
                            settings.messageType === fmt.id
                              ? 'bg-[#242429] text-white border border-white/[0.08]'
                              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                          }`}
                        >
                          {fmt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {settings.messageType === 'EMBED' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className={LABEL_CLASS}>Embed Başlığı</label>
                        <input
                          type="text"
                          value={settings.embedTitle}
                          onChange={(e) => updateSetting('embedTitle', e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-medium text-zinc-300">Embed Kenar Rengi</label>
                          <span className="font-mono text-[10px] text-zinc-500">{settings.embedColor}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={settings.embedColor}
                            onChange={(e) => updateSetting('embedColor', e.target.value)}
                            className="w-9 h-9 rounded-lg bg-[#161618] border border-white/[0.08] cursor-pointer p-0.5 shrink-0"
                          />
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {PRESET_COLORS.map((col) => (
                              <button
                                key={col.hex}
                                type="button"
                                onClick={() => updateSetting('embedColor', col.hex)}
                                className={`w-5 h-5 rounded-md transition-transform ${
                                  settings.embedColor === col.hex
                                    ? 'scale-110 ring-2 ring-white'
                                    : 'opacity-70 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: col.hex }}
                                title={col.name}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 block mb-1.5">
                      Kullanılabilir Değişkenler (Tıklayarak Kopyala)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {PLACEHOLDERS.map((p) => (
                        <button
                          key={p.tag}
                          type="button"
                          onClick={() => handleCopy(p.tag)}
                          title={p.label}
                          className="px-2 py-1 rounded-lg bg-[#161618] hover:bg-[#1f1f23] border border-white/[0.06] hover:border-white/[0.14] text-zinc-300 hover:text-white text-[11px] font-mono flex items-center gap-1.5 transition-colors"
                        >
                          <span>{p.tag}</span>
                          {copiedTag === p.tag ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-zinc-500" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  <div className="space-y-3">
                    {TEMPLATE_FIELDS.map((tpl) => (
                      <div key={tpl.key}>
                        <label className={LABEL_CLASS}>{tpl.label}</label>
                        <textarea
                          rows={2}
                          value={settings[tpl.key]}
                          onFocus={() => setPreviewTab(tpl.preview)}
                          onChange={(e) => updateSetting(tpl.key, e.target.value)}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: Rol Ödülleri */}
              {sectionTab === 'rewards' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                        Davet Sayısı
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="1000"
                        value={newRewardCount}
                        onChange={(e) => setNewRewardCount(Math.max(1, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none font-mono"
                      />
                    </div>

                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                        Verilecek Discord Rolü
                      </label>
                      <select
                        value={newRewardRoleId}
                        onChange={(e) => setNewRewardRoleId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none"
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        onClick={handleAddReward}
                        className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ödül Ekle</span>
                      </button>
                    </div>
                  </div>

                  {settings.rewards.length === 0 ? (
                    <div className="py-8 rounded-xl border border-dashed border-white/[0.08] text-center text-xs text-zinc-500">
                      Henüz bir davet rol ödülü tanımlanmamış. Yukarıdan davet sayısı ve rol seçerek ekleyebilirsiniz.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[340px] overflow-y-auto subtle-scroll pr-1">
                      {settings.rewards.map((reward, idx) => (
                        <div
                          key={`${reward.count}_${idx}`}
                          className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-[#242429] border border-white/[0.08] flex items-center justify-center font-mono text-zinc-300 text-xs shrink-0">
                              #{idx + 1}
                            </span>
                            <div className="text-xs font-medium text-zinc-100 flex items-center gap-2 truncate">
                              <span>{reward.count} Davet</span>
                              <span className="text-zinc-600">→</span>
                              <span className="text-zinc-300 font-mono truncate">
                                @{reward.roleName || 'Rol'}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveReward(idx)}
                            className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 text-zinc-400 hover:text-rose-400 border border-white/[0.06] hover:border-rose-500/30 transition-colors shrink-0"
                            title="Ödülü Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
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
                {activePreviewChannel}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              {/* Preview Tab Switcher */}
              <div className="grid grid-cols-3 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-[11px] font-medium">
                {TEMPLATE_FIELDS.map((tpl) => (
                  <button
                    key={tpl.preview}
                    type="button"
                    onClick={() => setPreviewTab(tpl.preview)}
                    className={`py-1.5 px-2 rounded-lg transition-colors truncate ${
                      previewTab === tpl.preview
                        ? 'bg-[#242429] text-white border border-white/[0.08]'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    {tpl.shortLabel}
                  </button>
                ))}
              </div>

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
                    <span className="text-[10px] text-zinc-500 ml-1">Bugün 20:45</span>
                  </div>
                </div>

                {/* Embed / Plain Text Preview */}
                {settings.messageType === 'EMBED' ? (
                  <div
                    className="rounded-xl bg-[#1c1d22] border border-white/[0.08] border-l-4 p-3.5 space-y-2"
                    style={{ borderLeftColor: settings.embedColor || '#5865F2' }}
                  >
                    {settings.embedTitle && previewTab !== 'leave' && (
                      <div className="text-xs font-semibold text-white">
                        {settings.embedTitle}
                      </div>
                    )}
                    <div className="text-xs text-zinc-300 leading-relaxed break-words whitespace-pre-wrap">
                      <DiscordMarkdown text={renderPreviewDescription(activePreviewMessage)} />
                    </div>
                    <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-zinc-500">
                      <span>{guild?.name || 'Sunucu Adı'} • Toplam {guild?.memberCount || 342} Üye</span>
                      <span>Bugün 20:45</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-zinc-200 leading-relaxed break-words whitespace-pre-wrap">
                    <DiscordMarkdown text={renderPreviewDescription(activePreviewMessage)} />
                  </div>
                )}
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span>
                    Eşik: <strong className="text-zinc-200 font-mono">{settings.fakeThresholdDays}g</strong>
                  </span>
                  <span className="text-zinc-600">•</span>
                  <span>
                    Ödül: <strong className="text-zinc-200 font-mono">{settings.rewards.length}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[10px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    {settings.messageType === 'EMBED' ? 'Embed' : 'Düz Metin'}
                  </span>
                  <span
                    className={`font-medium flex items-center gap-1.5 ${
                      settings.enabled ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        settings.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
                      }`}
                    />
                    {settings.enabled ? 'Aktif' : 'Devre Dışı'}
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
