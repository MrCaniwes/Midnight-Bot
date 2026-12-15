'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Terminal,
  Plus,
  Trash2,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  EyeOff,
  Clock,
  Shield,
  Sliders,
  Hash,
  Sparkles,
  ExternalLink,
  Mail,
  Shuffle,
  Code2,
  MessageSquare,
  Database,
  RefreshCw,
} from 'lucide-react';

const BDFD_TEMPLATES = [
  {
    label: '🎲 Zar / Şans',
    code: `$title[🎲 Şans Zarı]
$color[#5865F2]
$description[Merhaba $mention, zar atıldı!
Sonuç: **$random[1;6]** • $if[$random[1;6]>=4;Şanslı günün 🎉;Bir dahaki sefere 🍀]]
$footer[$serverName • $time]`,
  },
  {
    label: '✊ Taş-Kağıt-Makas',
    code: `$title[✊ Taş - Kağıt - Makas]
$color[#10B981]
$description[$mention botun seçimi: **$randomText[🪨 Taş;📄 Kağıt;✂️ Makas]**!]
$footer[$serverName]`,
  },
  {
    label: '🪪 Kullanıcı Kartı',
    code: `$title[🪪 $targetName Profili]
$color[#8B5CF6]
$addField[Kullanıcı;$targetMention;true]
$addField[Sunucu;$serverName;true]
$addField[Toplam Üye;$memberCount kişi;true]
$footer[Tarih: $date $time]`,
  },
  {
    label: '🎟️ Abone Rol + Sayaç',
    code: `$giveRole[ABONE_ROL_ID;$targetID]
$title[✅ Abone Rolü Verildi]
$color[#10B981]
$description[$targetMention kullanıcısına abone rolü verildi!
Yetkili: $mention • Toplam Abone Kaydı: **$addUserVar[abonesayisi;1;$authorID]**]
$footer[$serverName]`,
  },
  {
    label: '💰 Para Gönder',
    code: `$title[💰 Özel Ekonomi Transferi]
$color[#F59E0B]
$description[$mention → $targetMention kullanıcısına **$arg[miktar]** coin gönderdi!
Alıcı Yeni Bakiye: **$addUserVar[para;$arg[miktar];$targetID]**]
$footer[$serverName]`,
  },
  {
    label: '🏷️ Rol Alma',
    code: `$ephemeral
$toggleRole[ROL_ID_BURAYA]
$title[🏷️ Rol Güncellendi]
$color[#F59E0B]
$description[$mention rol durumun başarıyla güncellendi!]`,
  },
];

const BDFD_SNIPPETS = [
  '$title[Başlık]',
  '$description[Açıklama $mention]',
  '$color[#5865F2]',
  '$footer[$serverName]',
  '$addField[Alan;Değer;true]',
  '$getUserVar[abonesayisi]',
  '$addUserVar[abonesayisi;1;$authorID]',
  '$getServerVar[sayac]',
  '$addServerVar[sayac;1]',
  '$topUserVar[abonesayisi;5]',
  '$giveRole[ROL_ID;$targetID]',
  '$random[1;100]',
  '$randomText[Seçenek 1;Seçenek 2]',
  '$if[a==b;Doğru;Yanlış]',
  '$arg[secenek1]',
  '$addButton[Site;https://example.com]',
  '$addReactions[👍;👎]',
  '$thumbnail[$authorAvatar]',
  '$thumbnail[$targetAvatar]',
  '$ephemeral',
];

function createEmptyCommand() {
  return {
    id: `csc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: 'bilgi',
    description: 'Sunucu hakkında bilgi verir.',
    enabled: true,
    ephemeral: false,
    messageType: 'EMBED',
    normalContent: 'Merhaba <kullanıcıetiket>! <sunucuadı> sunucusuna hoş geldin.',
    embedTitle: '📌 Sunucu Bilgisi',
    embedDescription: 'Merhaba <kullanıcıetiket>!\n\nŞu anda **<sunucuadı>** sunucusunda **<üyesayısı>** üyeyiz.',
    embedColor: '#5865F2',
    embedFooter: 'Midnight Özel Komut Sistemi',
    containerTitle: '📌 Sunucu Bilgisi',
    containerText: 'Merhaba <kullanıcıetiket>!\n---\n• **Sunucu:** <sunucuadı>\n• **Üye Sayısı:** <üyesayısı>',
    containerSubText: '*Özel Sunucu Komutu*',
    allowedRoleIds: '',
    allowedChannelIds: '',
    cooldownSeconds: 2,
    options: [],
    embedImage: '',
    embedThumbnail: '',
    buttonLabel: '',
    buttonUrl: '',
    autoReactions: '',
    actionType: 'NONE',
    actionRoleId: '',
    sendDm: false,
    randomReplies: false,
    scriptCode: '',
    triggerType: 'SLASH',
    triggerValue: '',
    targetChannelId: '',
  };
}

export default function CustomCommandsPage() {
  const params = useParams();
  const guildId = params?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [commands, setCommands] = useState([]);
  const [roles, setRoles] = useState([]);
  const [channels, setChannels] = useState([]);
  const [reservedNames, setReservedNames] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [editorTab, setEditorTab] = useState('content');
  const [guildVars, setGuildVars] = useState([]);
  const [varsLoading, setVarsLoading] = useState(false);
  const [varSaving, setVarSaving] = useState(false);
  const [newVar, setNewVar] = useState({ scope: 'SERVER', targetId: '', varKey: '', value: '0' });
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadGuildVars = async () => {
    if (!guildId) return;
    setVarsLoading(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/custom-commands/vars`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.vars)) {
        setGuildVars(data.vars);
      }
    } catch {}
    finally {
      setVarsLoading(false);
    }
  };

  useEffect(() => {
    if (!guildId) return;
    setLoading(true);
    fetch(`/api/guilds/${guildId}/custom-commands`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setErrorMsg(data.error);
          return;
        }
        setCommands(Array.isArray(data.commands) ? data.commands : []);
        setRoles(Array.isArray(data.roles) ? data.roles : []);
        setChannels(Array.isArray(data.channels) ? data.channels : []);
        setReservedNames(Array.isArray(data.reservedNames) ? data.reservedNames : []);
      })
      .catch(() => setErrorMsg('Özel komutlar yüklenemedi.'))
      .finally(() => setLoading(false));
    loadGuildVars();
  }, [guildId]);

  const handleSaveVar = async (e) => {
    e?.preventDefault?.();
    const cleanKey = String(newVar.varKey || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!cleanKey) {
      setErrorMsg('Değişken adı yalnızca küçük harf, rakam ve alt çizgi (_) içermelidir.');
      return;
    }
    if (newVar.scope === 'USER' && !String(newVar.targetId || '').trim()) {
      setErrorMsg('Kullanıcı bazlı değişkenler için geçerli bir Kullanıcı ID girin.');
      return;
    }
    setVarSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/guilds/${guildId}/custom-commands/vars`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: newVar.scope,
          targetId: newVar.scope === 'SERVER' ? '' : String(newVar.targetId).trim(),
          varKey: cleanKey,
          value: String(newVar.value ?? '0'),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Değişken kaydedilemedi.');
        return;
      }
      setGuildVars(Array.isArray(data.vars) ? data.vars : []);
      setNewVar({ scope: newVar.scope, targetId: '', varKey: '', value: '0' });
      setSuccessMsg(`"${cleanKey}" değişkeni veritabanına kaydedildi.`);
    } catch {
      setErrorMsg('Değişken kaydedilirken hata oluştu.');
    } finally {
      setVarSaving(false);
    }
  };

  const handleDeleteVar = async (v) => {
    setErrorMsg('');
    try {
      const res = await fetch(
        `/api/guilds/${guildId}/custom-commands/vars?scope=${encodeURIComponent(
          v.scope
        )}&targetId=${encodeURIComponent(v.targetId || '')}&varKey=${encodeURIComponent(v.varKey)}`,
        { method: 'DELETE' }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.vars)) {
        setGuildVars(data.vars);
      }
    } catch {}
  };

  const current = commands[selectedIdx] || null;

  const updateCurrent = (patch) => {
    setCommands((prev) => prev.map((c, idx) => (idx === selectedIdx ? { ...c, ...patch } : c)));
  };

  const handleAdd = () => {
    if (commands.length >= 25) {
      setErrorMsg('Bir sunucu için en fazla 25 özel slash komutu tanımlanabilir.');
      return;
    }
    const next = createEmptyCommand();
    let suffix = 1;
    const existing = new Set(commands.map((c) => c.name));
    while (existing.has(next.name) || reservedNames.includes(next.name)) {
      next.name = `komut${suffix++}`;
    }
    setCommands((prev) => [...prev, next]);
    setSelectedIdx(commands.length);
  };

  const handleRemove = (idx) => {
    setCommands((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIdx((prev) => Math.max(0, prev >= idx ? prev - 1 : prev));
  };

  const handleAddOption = () => {
    if (!current) return;
    const opts = Array.isArray(current.options) ? [...current.options] : [];
    if (opts.length >= 3) return;
    opts.push({
      name: `secenek${opts.length + 1}`,
      description: 'Seçenek değeri',
      type: 'STRING',
      required: false,
    });
    updateCurrent({ options: opts });
  };

  const handleUpdateOption = (optIdx, patch) => {
    if (!current) return;
    const opts = (Array.isArray(current.options) ? current.options : []).map((o, i) =>
      i === optIdx ? { ...o, ...patch } : o
    );
    updateCurrent({ options: opts });
  };

  const handleRemoveOption = (optIdx) => {
    if (!current) return;
    const opts = (Array.isArray(current.options) ? current.options : []).filter((_, i) => i !== optIdx);
    updateCurrent({ options: opts });
  };

  const handleSave = async () => {
    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/guilds/${guildId}/custom-commands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commands }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Kaydedilemedi.');
        return;
      }
      setCommands(Array.isArray(data.commands) ? data.commands : commands);
      window.dispatchEvent(
        new CustomEvent('midnight-module-status', {
          detail: {
            module: 'custom-commands',
            enabled: (data.commands || commands).some((c) => c.enabled),
          },
        })
      );
      if (data.syncWarning) {
        setSuccessMsg(`Komutlar kaydedildi ancak Discord senkronizasyon uyarısı: ${data.syncWarning}`);
      } else {
        setSuccessMsg(`${data.synced ?? 0} aktif özel slash komutu Discord'a senkronize edildi.`);
      }
    } catch {
      setErrorMsg('Kaydetme sırasında bağlantı hatası oluştu.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-zinc-400">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-300" />
        <span>Özel slash komutları yükleniyor...</span>
      </div>
    );
  }

  const safeRolesForAction = roles.filter((r) => r.safeForAction !== false);
  const selectedAllowedChannels = current
    ? String(current.allowedChannelIds || '').split(',').map((x) => x.trim()).filter(Boolean)
    : [];
  const selectedAllowedRoles = current
    ? String(current.allowedRoleIds || '').split(',').map((x) => x.trim()).filter(Boolean)
    : [];

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn text-zinc-100">
      {/* Kompakt Üst Başlık */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-zinc-200">
            <Terminal className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white">Sunucuya Özel Slash Komutlar</h1>
            <p className="text-[11px] text-zinc-400">
              Parametre destekli, BDFD script&apos;li ve rol aksiyonlu özel komutlar ({commands.length}/25).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAdd}
            disabled={commands.length >= 25}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Komut</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Senkronize Ediliyor...' : "Kaydet & Discord'a Senkronize Et"}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex items-center gap-2 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-center gap-2 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Sol Sütun: Komut Listesi + Canlı Önizleme */}
        <div className="lg:col-span-3 space-y-3">
          <div className="space-y-1.5 max-h-[260px] overflow-y-auto subtle-scroll pr-1">
            {commands.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#111113] border border-white/[0.08] text-center space-y-2">
                <p className="text-xs text-zinc-400">Henüz özel komut yok.</p>
                <button
                  type="button"
                  onClick={handleAdd}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>İlk Komutu Ekle</span>
                </button>
              </div>
            ) : (
              commands.map((cmd, idx) => (
                <div
                  key={cmd.id || idx}
                  onClick={() => setSelectedIdx(idx)}
                  className={`px-3 py-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    selectedIdx === idx
                      ? 'bg-[#18181b] border-white/20'
                      : 'bg-[#111113] border-white/[0.08] hover:border-white/15'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${cmd.enabled ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
                      <span className="text-xs font-mono font-semibold text-white truncate">
                        {cmd.triggerType === 'MESSAGE_PREFIX'
                          ? cmd.triggerValue || '!komut'
                          : cmd.triggerType === 'MEMBER_JOIN' || cmd.triggerType === 'MEMBER_LEAVE'
                            ? cmd.name
                            : `/${cmd.name}`}
                      </span>
                      {cmd.triggerType && cmd.triggerType !== 'SLASH' && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 shrink-0">
                          {cmd.triggerType === 'MESSAGE_PREFIX' ? 'PREFIX' : 'EVENT'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">{cmd.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove(idx);
                    }}
                    className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Canlı Önizleme */}
          {current && (() => {
            const isScript = current.messageType === 'SCRIPT';
            const sc = current.scriptCode || '';
            const scMatch = (name) => sc.match(new RegExp(`\\$${name}\\[([^\\]]*)\\]`, 'i'))?.[1] || '';
            const previewTitle = isScript
              ? scMatch('title')
              : current.messageType === 'EMBED'
                ? current.embedTitle
                : current.containerTitle;
            const previewBody = isScript
              ? scMatch('description') || sc
              : current.messageType === 'EMBED'
                ? current.embedDescription
                : current.containerText;
            const previewFooter = isScript
              ? scMatch('footer')
              : current.messageType === 'EMBED'
                ? current.embedFooter
                : current.containerSubText;
            const previewColor =
              (isScript && /^#[0-9A-Fa-f]{6}$/.test(scMatch('color').trim())
                ? scMatch('color').trim()
                : current.embedColor) || '#5865F2';

            return (
              <div className="rounded-xl bg-[#111113] border border-white/[0.08] overflow-hidden">
                <div className="px-3 py-2 bg-[#161618] border-b border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="font-semibold uppercase tracking-wider">Canlı Önizleme</span>
                  <span className="font-mono text-zinc-300">/{current.name}</span>
                </div>
                <div className="p-3 bg-[#1c1d22] space-y-2 text-xs max-h-[260px] overflow-y-auto subtle-scroll">
                  {current.messageType === 'NORMAL' ? (
                    <p className="text-zinc-200 whitespace-pre-wrap break-words">
                      {(current.normalContent || 'Mesaj içeriği...').split('|||')[0]}
                    </p>
                  ) : (
                    <div
                      className="rounded-lg bg-[#111113] p-2.5 border-l-4 space-y-1"
                      style={{ borderColor: previewColor }}
                    >
                      {previewTitle && <div className="font-bold text-white text-xs">{previewTitle}</div>}
                      <div className="text-zinc-300 text-[11px] whitespace-pre-wrap break-words">
                        {(previewBody || 'Yanıt açıklaması...').split('|||')[0]}
                      </div>
                      {previewFooter && <div className="text-[10px] text-zinc-500 pt-1">{previewFooter}</div>}
                    </div>
                  )}
                  {current.buttonLabel && current.buttonUrl && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#2b2d31] text-zinc-200 text-[11px] font-medium">
                      <span>{current.buttonLabel}</span>
                      <ExternalLink className="w-3 h-3 text-zinc-400" />
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Sağ Sütun: 3 Sekmeli Kompakt Editör */}
        <div className="lg:col-span-9">
          {!current ? (
            <div className="p-8 rounded-xl bg-[#111113] border border-white/[0.08] text-center text-xs text-zinc-500">
              Düzenlemek için soldan bir komut seçin veya yeni komut ekleyin.
            </div>
          ) : (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 space-y-3.5">
              {/* Üst Satır: Tetikleyici + Komut/Hedef + Açıklama + Aktif */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400">Tetikleyici</label>
                  <select
                    value={current.triggerType || 'SLASH'}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      const patch = { triggerType: nextType };
                      if (nextType === 'MEMBER_JOIN' && !current.name) patch.name = 'uye_katildi';
                      if (nextType === 'MEMBER_LEAVE' && !current.name) patch.name = 'uye_ayrildi';
                      if (nextType === 'MESSAGE_PREFIX' && !current.triggerValue) patch.triggerValue = '!abone';
                      updateCurrent(patch);
                    }}
                    className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-2.5 py-1.5 text-xs text-white outline-none"
                  >
                    <option value="SLASH">Slash (/komut)</option>
                    <option value="MESSAGE_PREFIX">Mesaj Öneği (!komut)</option>
                    <option value="MEMBER_JOIN">Olay: Üye Katıldı</option>
                    <option value="MEMBER_LEAVE">Olay: Üye Ayrıldı</option>
                  </select>
                </div>

                {(current.triggerType || 'SLASH') === 'SLASH' && (
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[11px] font-medium text-zinc-400">Komut Adı</label>
                    <div className="flex items-center rounded-lg bg-[#161618] border border-white/[0.08] px-2.5">
                      <span className="text-xs text-zinc-500 font-mono">/</span>
                      <input
                        type="text"
                        value={current.name}
                        onChange={(e) =>
                          updateCurrent({
                            name: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32),
                          })
                        }
                        className="w-full bg-transparent py-1.5 pl-1 text-xs font-mono text-white outline-none"
                        placeholder="abonerolver"
                      />
                    </div>
                  </div>
                )}

                {current.triggerType === 'MESSAGE_PREFIX' && (
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[11px] font-medium text-zinc-400">Mesaj Tetikleyicisi</label>
                    <input
                      type="text"
                      value={current.triggerValue || ''}
                      onChange={(e) => updateCurrent({ triggerValue: e.target.value.slice(0, 40) })}
                      className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs font-mono text-white outline-none"
                      placeholder="!abone"
                    />
                  </div>
                )}

                {(current.triggerType === 'MEMBER_JOIN' || current.triggerType === 'MEMBER_LEAVE') && (
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[11px] font-medium text-zinc-400">Olay Mesaj Kanalı</label>
                    <select
                      value={current.targetChannelId || ''}
                      onChange={(e) => updateCurrent({ targetChannelId: e.target.value })}
                      className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-2.5 py-1.5 text-xs text-white outline-none"
                    >
                      <option value="">Sadece Script Çalıştır (Mesaj Yok)</option>
                      {channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-4 space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400">Açıklama</label>
                  <input
                    type="text"
                    value={current.description}
                    onChange={(e) => updateCurrent({ description: e.target.value.slice(0, 100) })}
                    className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                    placeholder="Komut/olay açıklaması..."
                  />
                </div>

                <label className="sm:col-span-2 flex items-center justify-center gap-2 h-[34px] rounded-lg bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(current.enabled)}
                    onChange={(e) => updateCurrent({ enabled: e.target.checked })}
                    className="accent-white"
                  />
                  <span>Aktif</span>
                </label>
              </div>

              {reservedNames.includes(current.name) && (
                <p className="text-[11px] text-amber-400">
                  Bu isim botun yerleşik global komutuyla çakışıyor; farklı bir ad seçin.
                </p>
              )}

              {/* İç Sekme Çubuğu */}
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#161618] border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setEditorTab('content')}
                  className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    editorTab === 'content' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Yanıt &amp; BDFD Script</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorTab('actions')}
                  className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    editorTab === 'actions' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>
                    Parametre &amp; Aksiyon ({current.options?.length || 0}
                    {current.actionType && current.actionType !== 'NONE' ? ' + Rol' : ''})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorTab('access')}
                  className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    editorTab === 'access' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>
                    Yetki &amp; Kanallar ({selectedAllowedChannels.length + selectedAllowedRoles.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorTab('vars')}
                  className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    editorTab === 'vars' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Değişkenler ({guildVars.length})</span>
                </button>
              </div>

              {/* SEKME 1: YANIT & BDFD SCRIPT */}
              {editorTab === 'content' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'NORMAL', label: 'Normal Metin' },
                      { id: 'EMBED', label: 'Embed Kartı' },
                      { id: 'CONTAINER', label: 'Components V2' },
                      { id: 'SCRIPT', label: 'BDFD Script' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => updateCurrent({ messageType: t.id })}
                        className={`py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                          current.messageType === t.id
                            ? 'bg-[#222226] text-white border-white/25'
                            : 'bg-[#161618] text-zinc-400 border-white/[0.06] hover:text-zinc-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {current.messageType === 'SCRIPT' && (
                    <div className="space-y-2 p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Code2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-[11px] font-semibold text-zinc-200 mr-1">Şablonlar:</span>
                          {BDFD_TEMPLATES.map((tpl) => (
                            <button
                              key={tpl.label}
                              type="button"
                              onClick={() => updateCurrent({ scriptCode: tpl.code })}
                              className="px-2 py-0.5 rounded-md bg-[#111113] hover:bg-[#222226] border border-white/[0.08] text-[11px] text-zinc-200 cursor-pointer"
                            >
                              {tpl.label}
                            </button>
                          ))}
                        </div>
                        <span className="text-[10px] font-mono text-zinc-400">
                          {(current.scriptCode || '').length} / 4000
                        </span>
                      </div>

                      <div className="flex items-center gap-1 overflow-x-auto subtle-scroll pb-1">
                        {BDFD_SNIPPETS.map((sn) => (
                          <button
                            key={sn}
                            type="button"
                            onClick={() =>
                              updateCurrent({
                                scriptCode: ((current.scriptCode || '') + (current.scriptCode ? '\n' : '') + sn).slice(
                                  0,
                                  4000
                                ),
                              })
                            }
                            className="shrink-0 px-2 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.06] text-[10px] font-mono text-zinc-300 cursor-pointer"
                          >
                            {sn}
                          </button>
                        ))}
                      </div>

                      <textarea
                        rows={7}
                        spellCheck={false}
                        value={current.scriptCode || ''}
                        onChange={(e) => updateCurrent({ scriptCode: e.target.value.slice(0, 4000) })}
                        placeholder={`$title[Başlık]\n$color[#5865F2]\n$description[Merhaba $mention, zar: $random[1;6]]`}
                        className="w-full rounded-xl bg-[#0c0c0e] border border-white/[0.08] p-2.5 text-xs font-mono text-emerald-200 leading-relaxed outline-none"
                      />
                    </div>
                  )}

                  {current.messageType === 'NORMAL' && (
                    <textarea
                      rows={6}
                      value={current.normalContent}
                      onChange={(e) => updateCurrent({ normalContent: e.target.value })}
                      className="w-full rounded-lg bg-[#161618] border border-white/[0.08] p-3 text-xs text-white outline-none"
                    />
                  )}

                  {current.messageType === 'EMBED' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <input
                          type="text"
                          value={current.embedTitle}
                          onChange={(e) => updateCurrent({ embedTitle: e.target.value })}
                          placeholder="Embed Başlığı"
                          className="sm:col-span-3 rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <input
                          type="color"
                          value={current.embedColor || '#5865F2'}
                          onChange={(e) => updateCurrent({ embedColor: e.target.value })}
                          className="w-full h-8 rounded-lg bg-[#161618] border border-white/[0.08] p-1 cursor-pointer"
                        />
                      </div>
                      <textarea
                        rows={4}
                        value={current.embedDescription}
                        onChange={(e) => updateCurrent({ embedDescription: e.target.value })}
                        placeholder="Açıklama..."
                        className="w-full rounded-lg bg-[#161618] border border-white/[0.08] p-2.5 text-xs text-white outline-none"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={current.embedFooter}
                          onChange={(e) => updateCurrent({ embedFooter: e.target.value })}
                          placeholder="Alt bilgi (Footer)"
                          className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <input
                          type="url"
                          value={current.embedImage || ''}
                          onChange={(e) => updateCurrent({ embedImage: e.target.value })}
                          placeholder="Büyük Görsel (https://...)"
                          className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <div className="space-y-1.5">
                          <select
                            value={
                              ['AUTHOR_AVATAR', 'TARGET_AVATAR', 'SERVER_ICON'].includes(current.embedThumbnail)
                                ? current.embedThumbnail
                                : '__URL__'
                            }
                            onChange={(e) => {
                              const v = e.target.value;
                              updateCurrent({ embedThumbnail: v === '__URL__' ? '' : v });
                            }}
                            className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-2.5 py-1.5 text-xs text-white outline-none"
                          >
                            <option value="__URL__">Thumbnail: Özel URL</option>
                            <option value="AUTHOR_AVATAR">Thumbnail: Kullanan / Giren Avatarı</option>
                            <option value="TARGET_AVATAR">Thumbnail: Etiketlenen Avatarı</option>
                            <option value="SERVER_ICON">Thumbnail: Sunucu İkonu</option>
                          </select>
                          {!['AUTHOR_AVATAR', 'TARGET_AVATAR', 'SERVER_ICON'].includes(current.embedThumbnail) && (
                            <input
                              type="url"
                              value={current.embedThumbnail || ''}
                              onChange={(e) => updateCurrent({ embedThumbnail: e.target.value })}
                              placeholder="Thumbnail URL (https://...)"
                              className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {current.messageType === 'CONTAINER' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <input
                          type="text"
                          value={current.containerTitle}
                          onChange={(e) => updateCurrent({ containerTitle: e.target.value })}
                          placeholder="Container Başlığı"
                          className="sm:col-span-3 rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <input
                          type="color"
                          value={current.embedColor || '#5865F2'}
                          onChange={(e) => updateCurrent({ embedColor: e.target.value })}
                          className="w-full h-8 rounded-lg bg-[#161618] border border-white/[0.08] p-1 cursor-pointer"
                        />
                      </div>
                      <textarea
                        rows={4}
                        value={current.containerText}
                        onChange={(e) => updateCurrent({ containerText: e.target.value })}
                        className="w-full rounded-lg bg-[#161618] border border-white/[0.08] p-2.5 text-xs text-white outline-none"
                      />
                      <input
                        type="text"
                        value={current.containerSubText}
                        onChange={(e) => updateCurrent({ containerSubText: e.target.value })}
                        placeholder="Alt metin"
                        className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                  )}

                  {/* Alt Seçenekler Şeridi */}
                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-white/[0.06] text-xs">
                    <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(current.ephemeral)}
                        onChange={(e) => updateCurrent({ ephemeral: e.target.checked })}
                        className="accent-white"
                      />
                      <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Gizli (Ephemeral)</span>
                    </label>

                    <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(current.sendDm)}
                        onChange={(e) => updateCurrent({ sendDm: e.target.checked })}
                        className="accent-white"
                      />
                      <Mail className="w-3.5 h-3.5 text-zinc-400" />
                      <span>DM&apos;e Gönder</span>
                    </label>

                    {current.messageType !== 'SCRIPT' && (
                      <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(current.randomReplies)}
                          onChange={(e) => updateCurrent({ randomReplies: e.target.checked })}
                          className="accent-white"
                        />
                        <Shuffle className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Rastgele Havuz (|||)</span>
                      </label>
                    )}

                    <div className="flex items-center gap-1.5 ml-auto">
                      <Clock className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="text-[11px] text-zinc-400">Bekleme (sn):</span>
                      <input
                        type="number"
                        min={2}
                        max={3600}
                        value={current.cooldownSeconds ?? 2}
                        onChange={(e) => updateCurrent({ cooldownSeconds: Math.max(2, Number(e.target.value) || 2) })}
                        className="w-16 rounded-lg bg-[#161618] border border-white/[0.08] px-2 py-1 text-xs text-white outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SEKME 2: PARAMETRE & AKSİYON */}
              {editorTab === 'actions' && (
                <div className="space-y-3.5">
                  <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-200">
                        Komut Parametreleri (Seçenekler — maks. 3)
                      </span>
                      <button
                        type="button"
                        onClick={handleAddOption}
                        disabled={(current.options?.length || 0) >= 3}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111113] hover:bg-[#222226] border border-white/[0.08] text-[11px] text-zinc-200 cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Parametre Ekle</span>
                      </button>
                    </div>

                    {(current.options?.length || 0) === 0 ? (
                      <p className="text-[11px] text-zinc-500">
                        Hedef üye, kanal, metin veya sayı almak için parametre ekleyin (<code>{`{arg:ad}`}</code> veya <code>$arg[ad]</code>).
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {current.options.map((opt, oIdx) => (
                          <div key={oIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#111113] p-2 rounded-lg border border-white/[0.06]">
                            <input
                              type="text"
                              value={opt.name}
                              onChange={(e) =>
                                handleUpdateOption(oIdx, {
                                  name: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32),
                                })
                              }
                              placeholder="ad"
                              className="sm:col-span-3 rounded bg-[#161618] border border-white/[0.08] px-2 py-1 text-[11px] font-mono text-white outline-none"
                            />
                            <input
                              type="text"
                              value={opt.description}
                              onChange={(e) => handleUpdateOption(oIdx, { description: e.target.value.slice(0, 100) })}
                              placeholder="Açıklama"
                              className="sm:col-span-4 rounded bg-[#161618] border border-white/[0.08] px-2 py-1 text-[11px] text-white outline-none"
                            />
                            <select
                              value={opt.type || 'STRING'}
                              onChange={(e) => handleUpdateOption(oIdx, { type: e.target.value })}
                              className="sm:col-span-2 rounded bg-[#161618] border border-white/[0.08] px-2 py-1 text-[11px] text-white outline-none"
                            >
                              <option value="STRING">Metin</option>
                              <option value="USER">Üye</option>
                              <option value="INTEGER">Sayı</option>
                              <option value="CHANNEL">Kanal</option>
                            </select>
                            <label className="sm:col-span-2 flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(opt.required)}
                                onChange={(e) => handleUpdateOption(oIdx, { required: e.target.checked })}
                                className="accent-white"
                              />
                              <span>Zorunlu</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => handleRemoveOption(oIdx)}
                              className="sm:col-span-1 p-1 text-zinc-500 hover:text-rose-400 justify-self-end cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Güvenli Rol Aksiyonu</span>
                      </div>
                      <span className="text-[10px] text-zinc-500">Yönetici yetkili roller güvenlik gereği engellidir.</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={current.actionType || 'NONE'}
                        onChange={(e) => updateCurrent({ actionType: e.target.value })}
                        className="rounded-lg bg-[#111113] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                      >
                        <option value="NONE">Rol İşlemi Yok</option>
                        <option value="ADD_ROLE">Rol Ver</option>
                        <option value="REMOVE_ROLE">Rol Al</option>
                        <option value="TOGGLE_ROLE">Rol Değiştir (Toggle)</option>
                      </select>

                      <select
                        value={current.actionRoleId || ''}
                        disabled={!current.actionType || current.actionType === 'NONE'}
                        onChange={(e) => updateCurrent({ actionRoleId: e.target.value })}
                        className="rounded-lg bg-[#111113] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none disabled:opacity-40"
                      >
                        <option value="">Hedef Rol Seçin...</option>
                        {safeRolesForAction.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={current.buttonLabel || ''}
                      onChange={(e) => updateCurrent({ buttonLabel: e.target.value.slice(0, 80) })}
                      placeholder="Link Buton Yazısı (opsiyonel)"
                      className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                    />
                    <input
                      type="url"
                      value={current.buttonUrl || ''}
                      onChange={(e) => updateCurrent({ buttonUrl: e.target.value })}
                      placeholder="Buton Linki (https://...)"
                      className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                    />
                    <input
                      type="text"
                      value={current.autoReactions || ''}
                      onChange={(e) => updateCurrent({ autoReactions: e.target.value.slice(0, 100) })}
                      placeholder="Oto Tepkiler (örn: 👍,👎)"
                      className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                </div>
              )}

              {/* SEKME 3: YETKİ & KANALLAR */}
              {editorTab === 'access' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2 p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                      <Hash className="w-3.5 h-3.5 text-zinc-400" />
                      <span>İzinli Kanallar (Boş = tümü)</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-[240px] overflow-y-auto subtle-scroll">
                      {channels.map((c) => {
                        const active = selectedAllowedChannels.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              const next = active
                                ? selectedAllowedChannels.filter((x) => x !== c.id)
                                : [...selectedAllowedChannels, c.id];
                              updateCurrent({ allowedChannelIds: next.join(',') });
                            }}
                            className={`px-2 py-1 rounded-lg text-[11px] border cursor-pointer ${
                              active
                                ? 'bg-white text-zinc-950 border-white font-semibold'
                                : 'bg-[#111113] text-zinc-300 border-white/[0.08]'
                            }`}
                          >
                            #{c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                      <Shield className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Kullanabilecek Roller (Boş = herkes)</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-[240px] overflow-y-auto subtle-scroll">
                      {roles.map((r) => {
                        const active = selectedAllowedRoles.includes(r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              const next = active
                                ? selectedAllowedRoles.filter((x) => x !== r.id)
                                : [...selectedAllowedRoles, r.id];
                              updateCurrent({ allowedRoleIds: next.join(',') });
                            }}
                            className={`px-2 py-1 rounded-lg text-[11px] border cursor-pointer ${
                              active
                                ? 'bg-white text-zinc-950 border-white font-semibold'
                                : 'bg-[#111113] text-zinc-300 border-white/[0.08]'
                            }`}
                          >
                            @{r.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
              {/* SEKME 4: DEĞİŞKENLER (VERİTABANI) */}
              {editorTab === 'vars' && (
                <div className="space-y-3">
                  <form
                    onSubmit={handleSaveVar}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end p-3 rounded-xl bg-[#161618] border border-white/[0.06]"
                  >
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[10px] text-zinc-400">Kapsam</label>
                      <select
                        value={newVar.scope}
                        onChange={(e) => setNewVar({ ...newVar, scope: e.target.value })}
                        className="w-full rounded-lg bg-[#111113] border border-white/[0.08] px-2 py-1.5 text-xs text-white outline-none"
                      >
                        <option value="SERVER">Sunucu Geneli</option>
                        <option value="USER">Kullanıcı</option>
                      </select>
                    </div>

                    {newVar.scope === 'USER' && (
                      <div className="sm:col-span-3 space-y-1">
                        <label className="text-[10px] text-zinc-400">Kullanıcı ID</label>
                        <input
                          type="text"
                          value={newVar.targetId}
                          onChange={(e) => setNewVar({ ...newVar, targetId: e.target.value.replace(/\D/g, '') })}
                          placeholder="1234567890..."
                          className="w-full rounded-lg bg-[#111113] border border-white/[0.08] px-2.5 py-1.5 text-xs font-mono text-white outline-none"
                        />
                      </div>
                    )}

                    <div className={`${newVar.scope === 'USER' ? 'sm:col-span-3' : 'sm:col-span-4'} space-y-1`}>
                      <label className="text-[10px] text-zinc-400">Değişken Adı</label>
                      <input
                        type="text"
                        value={newVar.varKey}
                        onChange={(e) =>
                          setNewVar({
                            ...newVar,
                            varKey: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32),
                          })
                        }
                        placeholder="abonesayisi veya para"
                        className="w-full rounded-lg bg-[#111113] border border-white/[0.08] px-2.5 py-1.5 text-xs font-mono text-white outline-none"
                      />
                    </div>

                    <div className={`${newVar.scope === 'USER' ? 'sm:col-span-2' : 'sm:col-span-4'} space-y-1`}>
                      <label className="text-[10px] text-zinc-400">Değer (Metin veya Sayı)</label>
                      <input
                        type="text"
                        value={newVar.value}
                        onChange={(e) => setNewVar({ ...newVar, value: e.target.value.slice(0, 200) })}
                        placeholder="0 veya VIP"
                        className="w-full rounded-lg bg-[#111113] border border-white/[0.08] px-2.5 py-1.5 text-xs text-white outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2 flex gap-1.5">
                      <button
                        type="submit"
                        disabled={varSaving}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {varSaving ? '...' : 'Kaydet'}
                      </button>
                      <button
                        type="button"
                        onClick={loadGuildVars}
                        title="Yenile"
                        className="p-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${varsLoading ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </form>

                  <div className="rounded-xl bg-[#161618] border border-white/[0.06] overflow-hidden">
                    <div className="max-h-[240px] overflow-y-auto subtle-scroll divide-y divide-white/[0.05]">
                      {guildVars.length === 0 ? (
                        <div className="p-5 text-center text-xs text-zinc-500">
                          Henüz kayıtlı değişken yok. Yukarıdan ekleyebilir veya BDFD Script ile oluşturabilirsiniz.
                        </div>
                      ) : (
                        guildVars.map((v, i) => (
                          <div
                            key={`${v.scope}_${v.targetId}_${v.varKey}_${i}`}
                            onClick={() =>
                              setNewVar({
                                scope: v.scope,
                                targetId: v.targetId || '',
                                varKey: v.varKey,
                                value: v.value,
                              })
                            }
                            className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-white/[0.03] cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                                  v.scope === 'SERVER'
                                    ? 'bg-violet-500/15 text-violet-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {v.scope === 'SERVER' ? 'SUNUCU' : 'ÜYE'}
                              </span>
                              <span className="font-mono text-zinc-200 truncate">
                                {v.scope === 'SERVER' ? `$getServerVar[${v.varKey}]` : `$getUserVar[${v.varKey}]`}
                              </span>
                              {v.targetId && (
                                <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                                  ({v.targetId})
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2 py-0.5 rounded bg-[#111113] border border-white/[0.06] text-xs font-mono text-amber-300 max-w-[160px] truncate">
                                {v.value}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteVar(v);
                                }}
                                className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
