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
  '$random[1;100]',
  '$randomText[Seçenek 1;Seçenek 2]',
  '$if[a==b;Doğru;Yanlış]',
  '$arg[secenek1]',
  '$addButton[Site;https://example.com]',
  '$addReactions[👍;👎]',
  '$toggleRole[ROL_ID]',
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
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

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
  }, [guildId]);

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

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn text-zinc-100">
      {/* Üst Başlık */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111113] border border-white/[0.08] rounded-xl p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-zinc-200">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white">Sunucuya Özel Slash Komutlar</h1>
            <p className="text-xs text-zinc-400">
              Parametre destekli, rol aksiyonlu ve güvenli <code>/komut</code> yanıtları oluşturun ({commands.length}/25).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAdd}
            disabled={commands.length >= 25}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Komut</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Senkronize Ediliyor...' : "Kaydet & Discord'a Senkronize Et"}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex items-center gap-2 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-center gap-2 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sol Sütun: Komut Listesi + Canlı Önizleme */}
        <div className="lg:col-span-4 space-y-4">
          <div className="space-y-2">
            {commands.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#111113] border border-white/[0.08] text-center space-y-2">
                <p className="text-xs text-zinc-400">Henüz özel slash komutu eklenmemiş.</p>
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
                  className={`p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    selectedIdx === idx
                      ? 'bg-[#18181b] border-white/20'
                      : 'bg-[#111113] border-white/[0.08] hover:border-white/15'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`w-2 h-2 rounded-full ${cmd.enabled ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
                      <span className="text-xs font-mono font-semibold text-white truncate">/{cmd.name}</span>
                      {(cmd.options?.length || 0) > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300">
                          {cmd.options.length} param
                        </span>
                      )}
                      {cmd.actionType && cmd.actionType !== 'NONE' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                          Rol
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
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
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
            const previewColor = (isScript && /^#[0-9A-Fa-f]{6}$/.test(scMatch('color').trim()) ? scMatch('color').trim() : current.embedColor) || '#5865F2';

            return (
              <div className="rounded-xl bg-[#111113] border border-white/[0.08] overflow-hidden">
                <div className="px-3.5 py-2 bg-[#161618] border-b border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="font-semibold uppercase tracking-wider">Canlı Önizleme</span>
                  <span className="font-mono text-zinc-300">/{current.name}</span>
                </div>
                <div className="p-3.5 bg-[#1c1d22] space-y-2 text-xs">
                  {current.messageType === 'NORMAL' ? (
                    <p className="text-zinc-200 whitespace-pre-wrap break-words">
                      {(current.normalContent || 'Mesaj içeriği...').split('|||')[0]}
                    </p>
                  ) : (
                    <div
                      className="rounded-lg bg-[#111113] p-3 border-l-4 space-y-1.5"
                      style={{ borderColor: previewColor }}
                    >
                      {previewTitle && (
                        <div className="font-bold text-white text-xs">{previewTitle}</div>
                      )}
                      <div className="text-zinc-300 text-[11px] whitespace-pre-wrap break-words">
                        {(previewBody || 'Yanıt açıklaması...').split('|||')[0]}
                      </div>
                      {previewFooter && (
                        <div className="text-[10px] text-zinc-500 pt-1">{previewFooter}</div>
                      )}
                    </div>
                  )}
                  {current.buttonLabel && current.buttonUrl && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2b2d31] text-zinc-200 text-[11px] font-medium">
                      <span>{current.buttonLabel}</span>
                      <ExternalLink className="w-3 h-3 text-zinc-400" />
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Sağ Editör */}
        <div className="lg:col-span-8">
          {!current ? (
            <div className="p-8 rounded-xl bg-[#111113] border border-white/[0.08] text-center text-xs text-zinc-500">
              Düzenlemek için soldan bir komut seçin veya yeni komut ekleyin.
            </div>
          ) : (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-5">
              {/* Temel Bilgiler */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400">Komut Adı (küçük harf, boşluksuz)</label>
                  <div className="flex items-center rounded-lg bg-[#161618] border border-white/[0.08] px-3">
                    <span className="text-xs text-zinc-500 font-mono">/</span>
                    <input
                      type="text"
                      value={current.name}
                      onChange={(e) =>
                        updateCurrent({
                          name: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32),
                        })
                      }
                      className="w-full bg-transparent py-2 pl-1 text-xs font-mono text-white outline-none"
                      placeholder="bilgi"
                    />
                  </div>
                  {reservedNames.includes(current.name) && (
                    <p className="text-[11px] text-amber-400">
                      Bu isim botun yerleşik global komutuyla çakışıyor; farklı bir ad seçin.
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400">Discord Açıklaması</label>
                  <input
                    type="text"
                    value={current.description}
                    onChange={(e) => updateCurrent({ description: e.target.value.slice(0, 100) })}
                    className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                    placeholder="Komut açıklaması..."
                  />
                </div>
              </div>

              {/* Hızlı Seçenekler */}
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(current.enabled)}
                    onChange={(e) => updateCurrent({ enabled: e.target.checked })}
                    className="accent-white"
                  />
                  <span>Komut Aktif</span>
                </label>

                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(current.ephemeral)}
                    onChange={(e) => updateCurrent({ ephemeral: e.target.checked })}
                    className="accent-white"
                  />
                  <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Gizli Yanıt (Ephemeral)</span>
                </label>

                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(current.sendDm)}
                    onChange={(e) => updateCurrent({ sendDm: e.target.checked })}
                    className="accent-white"
                  />
                  <Mail className="w-3.5 h-3.5 text-zinc-400" />
                  <span>DM&apos;e de Gönder</span>
                </label>

                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer" title="Metinleri ||| ile ayırarak rastgele yanıt seç">
                  <input
                    type="checkbox"
                    checked={Boolean(current.randomReplies)}
                    onChange={(e) => updateCurrent({ randomReplies: e.target.checked })}
                    className="accent-white"
                  />
                  <Shuffle className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Rastgele Yanıt Havuzu (|||)</span>
                </label>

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

              {/* Parametreler (Slash Options) */}
              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Komut Parametreleri (Seçenekler — maks. 3)</span>
                  </div>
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
                    Kullanıcıdan ek bilgi (ör. hedef üye, kanal, mesaj veya sayı) almak için parametre ekleyin.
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
                          className="sm:col-span-3 rounded bg-[#161618] border border-white/[0.08] px-2 py-1.5 text-[11px] font-mono text-white outline-none"
                        />
                        <input
                          type="text"
                          value={opt.description}
                          onChange={(e) => handleUpdateOption(oIdx, { description: e.target.value.slice(0, 100) })}
                          placeholder="Açıklama"
                          className="sm:col-span-4 rounded bg-[#161618] border border-white/[0.08] px-2 py-1.5 text-[11px] text-white outline-none"
                        />
                        <select
                          value={opt.type || 'STRING'}
                          onChange={(e) => handleUpdateOption(oIdx, { type: e.target.value })}
                          className="sm:col-span-2 rounded bg-[#161618] border border-white/[0.08] px-2 py-1.5 text-[11px] text-white outline-none"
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
                    <p className="text-[10px] text-zinc-400">
                      Metin içinde kullanım:{' '}
                      {current.options.map((o) => (
                        <code key={o.name} className="mr-1.5 text-zinc-200">{`{arg:${o.name}}`}</code>
                      ))}
                      • İlk üye parametresi için: <code className="text-zinc-200">&lt;hedefetiket&gt;</code>
                    </p>
                  </div>
                )}
              </div>

              {/* Yanıt Formatı */}
              <div className="space-y-3">
                <label className="text-[11px] font-medium text-zinc-400">Yanıt Formatı</label>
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
                      className={`py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        current.messageType === t.id
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-[#161618] text-zinc-300 border-white/[0.08]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {current.messageType === 'SCRIPT' && (
                  <div className="space-y-3 p-3.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                        <Code2 className="w-4 h-4 text-emerald-400" />
                        <span>BDFD Script Editörü (Güvenli Sandbox)</span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400">
                        {(current.scriptCode || '').length} / 4000
                      </span>
                    </div>

                    {/* Hazır Şablonlar */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-zinc-500 mr-1">Şablonlar:</span>
                      {BDFD_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => updateCurrent({ scriptCode: tpl.code })}
                          className="px-2 py-1 rounded-lg bg-[#111113] hover:bg-[#222226] border border-white/[0.08] text-[11px] text-zinc-200 cursor-pointer"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>

                    {/* Hızlı Fonksiyon Ekle */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-zinc-500 mr-1">Ekle:</span>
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
                          className="px-2 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.06] text-[10px] font-mono text-zinc-300 cursor-pointer"
                        >
                          {sn}
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={9}
                      spellCheck={false}
                      value={current.scriptCode || ''}
                      onChange={(e) => updateCurrent({ scriptCode: e.target.value.slice(0, 4000) })}
                      placeholder={`$title[Başlık]\n$color[#5865F2]\n$description[Merhaba $mention, zar: $random[1;6]]`}
                      className="w-full rounded-xl bg-[#0c0c0e] border border-white/[0.08] p-3 text-xs font-mono text-emerald-200 leading-relaxed outline-none"
                    />

                    <p className="text-[10px] text-zinc-500 leading-relaxed">
                      Tokenlar: <code>$username</code>, <code>$mention</code>, <code>$targetMention</code>,{' '}
                      <code>$serverName</code>, <code>$memberCount</code>, <code>$date</code>, <code>$time</code> •
                      Matematik/Koşul: <code>$sum</code>, <code>$sub</code>, <code>$multi</code>, <code>$divide</code>,{' '}
                      <code>$random</code>, <code>$randomText</code>, <code>$if</code>, <code>$hasRole</code> • Güvenli
                      aksiyonlar: <code>$giveRole</code>, <code>$takeRole</code>, <code>$toggleRole</code>
                    </p>
                  </div>
                )}

                {current.messageType === 'NORMAL' && (
                  <textarea
                    rows={4}
                    value={current.normalContent}
                    onChange={(e) => updateCurrent({ normalContent: e.target.value })}
                    className="w-full rounded-lg bg-[#161618] border border-white/[0.08] p-3 text-xs text-white outline-none"
                  />
                )}

                {current.messageType === 'EMBED' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="sm:col-span-3 space-y-1">
                        <label className="text-[11px] font-medium text-zinc-400">Embed Başlığı</label>
                        <input
                          type="text"
                          value={current.embedTitle}
                          onChange={(e) => updateCurrent({ embedTitle: e.target.value })}
                          className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-zinc-400">Renk</label>
                        <input
                          type="color"
                          value={current.embedColor || '#5865F2'}
                          onChange={(e) => updateCurrent({ embedColor: e.target.value })}
                          className="w-full h-9 rounded-lg bg-[#161618] border border-white/[0.08] p-1 cursor-pointer"
                        />
                      </div>
                    </div>
                    <textarea
                      rows={4}
                      value={current.embedDescription}
                      onChange={(e) => updateCurrent({ embedDescription: e.target.value })}
                      className="w-full rounded-lg bg-[#161618] border border-white/[0.08] p-3 text-xs text-white outline-none"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={current.embedFooter}
                        onChange={(e) => updateCurrent({ embedFooter: e.target.value })}
                        placeholder="Alt bilgi (Footer)"
                        className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                      />
                      <input
                        type="url"
                        value={current.embedImage || ''}
                        onChange={(e) => updateCurrent({ embedImage: e.target.value })}
                        placeholder="Büyük Görsel URL (https://...)"
                        className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                      />
                      <input
                        type="url"
                        value={current.embedThumbnail || ''}
                        onChange={(e) => updateCurrent({ embedThumbnail: e.target.value })}
                        placeholder="Küçük Görsel URL (https://...)"
                        className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                      />
                    </div>
                  </div>
                )}

                {current.messageType === 'CONTAINER' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="sm:col-span-3 space-y-1">
                        <label className="text-[11px] font-medium text-zinc-400">Container Başlığı</label>
                        <input
                          type="text"
                          value={current.containerTitle}
                          onChange={(e) => updateCurrent({ containerTitle: e.target.value })}
                          className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-zinc-400">Vurgu Rengi</label>
                        <input
                          type="color"
                          value={current.embedColor || '#5865F2'}
                          onChange={(e) => updateCurrent({ embedColor: e.target.value })}
                          className="w-full h-9 rounded-lg bg-[#161618] border border-white/[0.08] p-1 cursor-pointer"
                        />
                      </div>
                    </div>
                    <textarea
                      rows={4}
                      value={current.containerText}
                      onChange={(e) => updateCurrent({ containerText: e.target.value })}
                      className="w-full rounded-lg bg-[#161618] border border-white/[0.08] p-3 text-xs text-white outline-none"
                    />
                    <input
                      type="text"
                      value={current.containerSubText}
                      onChange={(e) => updateCurrent({ containerSubText: e.target.value })}
                      placeholder="Alt metin"
                      className="w-full rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Link Butonu & Oto Tepkiler */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.06]">
                <input
                  type="text"
                  value={current.buttonLabel || ''}
                  onChange={(e) => updateCurrent({ buttonLabel: e.target.value.slice(0, 80) })}
                  placeholder="Buton Yazısı (opsiyonel)"
                  className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="url"
                  value={current.buttonUrl || ''}
                  onChange={(e) => updateCurrent({ buttonUrl: e.target.value })}
                  placeholder="Buton Linki (https://...)"
                  className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={current.autoReactions || ''}
                  onChange={(e) => updateCurrent({ autoReactions: e.target.value.slice(0, 100) })}
                  placeholder="Oto Tepkiler (örn: 👍,👎)"
                  className="rounded-lg bg-[#161618] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              {/* Güvenli Rol Aksiyonu */}
              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Güvenli Rol Aksiyonu</span>
                  </div>
                  <span className="text-[10px] text-zinc-500">
                    Güvenlik gereği yönetici/moderasyon yetkili roller listelenmez.
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={current.actionType || 'NONE'}
                    onChange={(e) => updateCurrent({ actionType: e.target.value })}
                    className="rounded-lg bg-[#111113] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="NONE">Rol İşlemi Yok</option>
                    <option value="ADD_ROLE">Rol Ver</option>
                    <option value="REMOVE_ROLE">Rol Al</option>
                    <option value="TOGGLE_ROLE">Rol Değiştir (Varsa Al / Yoksa Ver)</option>
                  </select>

                  <select
                    value={current.actionRoleId || ''}
                    disabled={!current.actionType || current.actionType === 'NONE'}
                    onChange={(e) => updateCurrent({ actionRoleId: e.target.value })}
                    className="rounded-lg bg-[#111113] border border-white/[0.08] px-3 py-2 text-xs text-white outline-none disabled:opacity-40"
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

              {/* Kanal & Rol Kısıtlamaları */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.06]">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                    <Hash className="w-3.5 h-3.5" />
                    <span>İzinli Kanallar (Boş = tüm kanallar)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto subtle-scroll">
                    {channels.map((c) => {
                      const selected = String(current.allowedChannelIds || '')
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean);
                      const active = selected.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            const next = active ? selected.filter((x) => x !== c.id) : [...selected, c.id];
                            updateCurrent({ allowedChannelIds: next.join(',') });
                          }}
                          className={`px-2 py-1 rounded-lg text-[11px] border cursor-pointer ${
                            active
                              ? 'bg-white text-zinc-950 border-white font-semibold'
                              : 'bg-[#161618] text-zinc-300 border-white/[0.08]'
                          }`}
                        >
                          #{c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Kullanabilecek Roller (Boş = herkes)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto subtle-scroll">
                    {roles.map((r) => {
                      const selected = String(current.allowedRoleIds || '')
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean);
                      const active = selected.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            const next = active ? selected.filter((x) => x !== r.id) : [...selected, r.id];
                            updateCurrent({ allowedRoleIds: next.join(',') });
                          }}
                          className={`px-2 py-1 rounded-lg text-[11px] border cursor-pointer ${
                            active
                              ? 'bg-white text-zinc-950 border-white font-semibold'
                              : 'bg-[#161618] text-zinc-300 border-white/[0.08]'
                          }`}
                        >
                          @{r.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-zinc-500 pt-1">
                Değişkenler: <code>&lt;kullanıcıetiket&gt;</code>, <code>&lt;kullanıcıadı&gt;</code>,{' '}
                <code>&lt;sunucuadı&gt;</code>, <code>&lt;üyesayısı&gt;</code>, <code>&lt;kanaladı&gt;</code>,{' '}
                <code>&lt;aksiyon&gt;</code>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
