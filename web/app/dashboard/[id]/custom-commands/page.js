'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  Eye,
  AlertTriangle,
  Check,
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
  BookOpen,
  Search,
  X,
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
  {
    label: '⚠️ Uyarı Sistemi',
    code: `$onlyPerms[ManageMessages;⛔ Bu komutu yalnızca Mesajları Yönet yetkisine sahip yetkililer kullanabilir.]
$onlyIf[$targetID!=$authorID;⛔ Kendini uyaramazsın.]
$title[⚠️ Kullanıcı Uyarıldı]
$color[#F59E0B]
$thumbnail[$targetAvatar]
$setUserVar[son_sebep;$arg[sebep];$targetID]
$description[$targetMention, $mention tarafından uyarıldı.]
$addField[Sebep;$arg[sebep];false]
$addField[Toplam Uyarı;$addUserVar[uyari;1;$targetID];true]
$footer[$serverName • $date $time]
$timestamp`,
  },
];

const BDFD_CATEGORIES = [
  {
    id: 'embed',
    label: 'Embed',
    items: [
      { code: '$title[Başlık]', desc: 'Embed kartına başlık ekler' },
      { code: '$description[Metin]', desc: 'Embed kartı ana açıklamasını ayarlar' },
      { code: '$color[#5865F2]', desc: 'Embed kenar rengini hex koduyla belirler' },
      { code: '$footer[Alt bilgi]', desc: 'Embed kartının altına yazı ekler' },
      { code: '$author[İsim;$authorAvatar]', desc: 'Embed üst yazar alanını ayarlar' },
      { code: '$thumbnail[$targetAvatar]', desc: 'Sağ üst küçük görsel URL ekler' },
      { code: '$image[https://...]', desc: 'Alt kısma büyük görsel URL ekler' },
      { code: '$addField[Alan;Değer;true]', desc: 'Embed içine yeni alan (satır içi/dolu) ekler' },
      { code: '$timestamp', desc: 'Embed altına güncel zaman damgası ekler' },
    ],
  },
  {
    id: 'user',
    label: 'Kullanıcı & Sunucu',
    items: [
      { code: '$mention', desc: 'Komutu kullanan kişiyi etiketler' },
      { code: '$username', desc: 'Komutu kullananın kullanıcı adı' },
      { code: '$authorID', desc: 'Komutu kullananın Discord ID bilgisi' },
      { code: '$targetMention', desc: 'Parametrede seçilen üyeyi etiketler' },
      { code: '$targetName', desc: 'Seçilen üyenin kullanıcı adı' },
      { code: '$targetID', desc: 'Seçilen üyenin Discord ID bilgisi' },
      { code: '$targetRoleID', desc: 'Seçilen/etiketlenen rolün ID bilgisi' },
      { code: '$targetRoleMention', desc: 'Seçilen/etiketlenen rolü etiketler' },
      { code: '$targetRoleName', desc: 'Seçilen/etiketlenen rolün adı' },
      { code: '$authorAvatar', desc: 'Komutu kullananın profil resmi URL' },
      { code: '$targetAvatar', desc: 'Seçilen üyenin profil resmi URL' },
      { code: '$serverName', desc: 'Bulunulan sunucunun adı' },
      { code: '$memberCount', desc: 'Sunucudaki toplam üye sayısı' },
      { code: '$boostCount', desc: 'Sunucunun toplam boost sayısı' },
      { code: '$channelName', desc: 'Komutun kullanıldığı kanal adı' },
      { code: '$date', desc: 'Güncel tarih (GG.AA.YYYY)' },
      { code: '$time', desc: 'Güncel saat (SS:DD)' },
    ],
  },
  {
    id: 'vars',
    label: 'Değişkenler',
    items: [
      { code: '$getUserVar[isim;$targetID]', desc: 'Üyenin değişken değerini okur' },
      { code: '$setUserVar[isim;deger;$targetID]', desc: 'Üyeye özel sayı veya metin kaydeder' },
      { code: '$addUserVar[isim;1;$targetID]', desc: 'Üyenin sayısal değişkenini artırır' },
      { code: '$subUserVar[isim;1;$targetID]', desc: 'Üyenin sayısal değişkenini azaltır' },
      { code: '$resetUserVar[isim;$targetID]', desc: 'Üyenin değişkenini 0 olarak sıfırlar' },
      { code: '$topUserVar[isim;5]', desc: 'Değişkeni en yüksek ilk N üyeyi listeler' },
      { code: '$getServerVar[isim]', desc: 'Sunucu genelindeki değişkeni okur' },
      { code: '$setServerVar[isim;deger]', desc: 'Sunucu genelinde değişken kaydeder' },
      { code: '$addServerVar[isim;1]', desc: 'Sunucu genelindeki sayacı artırır' },
      { code: '$subServerVar[isim;1]', desc: 'Sunucu genelindeki sayacı azaltır' },
    ],
  },
  {
    id: 'logic',
    label: 'Koşul & Yetki',
    items: [
      { code: '$onlyIf[a==b;⛔ Hata mesajı]', desc: 'Koşul sağlanmazsa durdurur ve gizli hata gösterir' },
      { code: '$onlyPerms[ManageMessages;⛔ Yetkin yok]', desc: 'Yetki yoksa scripti durdurur ve hata gösterir' },
      { code: '$onlyRoles[ROL_ID;⛔ Rolün yok]', desc: 'Belirtilen rol yoksa scripti durdurur' },
      { code: '$if[a==b;Doğru;Yanlış]', desc: 'Koşula göre iki metinden birini seçer' },
      { code: '$hasRole[ROL_ID]', desc: 'Kullanan kişide rol varsa true döner' },
      { code: '$targetHasRole[ROL_ID]', desc: 'Seçilen üyede rol varsa true döner' },
      { code: '$hasPerm[ManageMessages]', desc: 'Kullanan kişide yetki varsa true döner' },
      { code: '$and[a==1;b==2]', desc: 'Tüm koşullar doğruysa true döner' },
      { code: '$or[a==1;b==2]', desc: 'En az bir koşul doğruysa true döner' },
      { code: '$contains[metin;aranan]', desc: 'Metin aranan kelimeyi içeriyorsa true döner' },
      { code: '$checkCondition[a>=b]', desc: 'Koşul doğruluk sonucunu true/false döndürür' },
    ],
  },
  {
    id: 'math',
    label: 'Matematik & Metin',
    items: [
      { code: '$random[1;100]', desc: 'İki sayı arasında rastgele tam sayı üretir' },
      { code: '$randomText[A;B;C]', desc: 'Seçeneklerden rastgele birini seçer' },
      { code: '$sum[a;b]', desc: 'Girilen sayıları toplar' },
      { code: '$sub[a;b]', desc: 'İlk sayıdan ikincisini çıkarır' },
      { code: '$multi[a;b]', desc: 'İki sayıyı çarpar' },
      { code: '$divide[a;b]', desc: 'İlk sayıyı ikincisine böler' },
      { code: '$round[3.6]', desc: 'Ondalıklı sayıyı en yakın tam sayıya yuvarlar' },
      { code: '$numberFormat[12500]', desc: 'Sayıyı binlik ayraçlı formatlar (12.500)' },
      { code: '$toUpperCase[metin]', desc: 'Metni tamamen BÜYÜK HARFE çevirir' },
      { code: '$toLowerCase[METİN]', desc: 'Metni tamamen küçük harfe çevirir' },
      { code: '$replaceText[metin;eski;yeni]', desc: 'Metin içindeki kelimeyi değiştirir' },
      { code: '$charCount[metin]', desc: 'Metnin karakter uzunluğunu verir' },
    ],
  },
  {
    id: 'actions',
    label: 'Aksiyonlar',
    items: [
      { code: '$giveRole[ROL_ID;$targetID]', desc: 'Üyeye güvenli şekilde rol verir' },
      { code: '$takeRole[ROL_ID;$targetID]', desc: 'Üyeden güvenli şekilde rol alır' },
      { code: '$toggleRole[ROL_ID]', desc: 'Rol varsa alır, yoksa verir' },
      { code: '$timeout[$targetID;10;Sebep]', desc: 'Üyeyi belirtilen dakika kadar susturur (yetkili)' },
      { code: '$bulkDelete[10]', desc: 'Kanaldaki son N mesajı temizler (maks 50)' },
      { code: '$deleteIn[10]', desc: 'Bot yanıtını belirtilen saniye sonra siler' },
      { code: '$sendChannel[$channelID;Mesaj]', desc: 'Belirtilen kanala ek mesaj gönderir' },
      { code: '$dmUser[$targetID;Mesaj]', desc: 'Belirtilen sunucu üyesine DM gönderir' },
      { code: '$addButton[Site;https://example.com]', desc: 'Mesajın altına link butonu ekler' },
      { code: '$addReactions[👍;👎]', desc: 'Gönderilen mesaja otomatik tepki ekler' },
      { code: '$arg[parametre]', desc: 'Slash komuttan girilen parametre değerini alır' },
      { code: '$ephemeral', desc: 'Yanıtı yalnızca komutu kullanan kişiye gösterir' },
      { code: '$dm', desc: 'Yanıtın bir kopyasını DM olarak da gönderir' },
    ],
  },
];

const KNOWN_BDFD_FUNCTIONS = new Set([
  'arg', 'random', 'randomtext', 'sum', 'sub', 'multi', 'divide', 'round',
  'touppercase', 'tolowercase', 'charcount', 'replacetext', 'hasrole',
  'targethasrole', 'hasperm', 'checkcondition', 'contains', 'numberformat',
  'onlyif', 'onlyperms', 'onlyroles', 'and', 'or', 'if', 'author', 'title',
  'description', 'color', 'footer', 'image', 'thumbnail', 'addfield',
  'addbutton', 'addreactions', 'giverole', 'takerole', 'togglerole',
  'getuservar', 'setuservar', 'adduservar', 'subuservar', 'resetuservar',
  'getservervar', 'setservervar', 'addservervar', 'subservervar',
  'sendchannel', 'dmuser', 'topuservar', 'deletein', 'timeout', 'bulkdelete',
]);

function lintBdfdScript(rawCode) {
  const code = String(rawCode || '');
  const issues = [];
  if (!code.trim()) return issues;

  let depth = 0;
  for (let i = 0; i < code.length; i++) {
    if (code[i] === '[') depth++;
    else if (code[i] === ']') {
      depth--;
      if (depth < 0) {
        issues.push({ level: 'error', message: 'Fazladan kapanmış "]" parantezi bulundu.' });
        break;
      }
    }
  }
  if (depth > 0) {
    issues.push({ level: 'error', message: `${depth} adet açılmış "[" parantezi kapatılmamış.` });
  }

  const fnCalls = code.matchAll(/\$([a-zA-Z_][a-zA-Z0-9_]*)\s*\[([^\[\]]*)\]/g);
  const unknownSeen = new Set();
  for (const m of fnCalls) {
    const fnName = m[1].toLowerCase();
    const argBody = m[2];
    if (!KNOWN_BDFD_FUNCTIONS.has(fnName) && !unknownSeen.has(fnName)) {
      unknownSeen.add(fnName);
      issues.push({ level: 'error', message: `Bilinmeyen fonksiyon: $${m[1]}[...]` });
    }
    if ((fnName === 'onlyif' || fnName === 'onlyperms' || fnName === 'onlyroles') && !argBody.includes(';')) {
      issues.push({
        level: 'warn',
        message: `$${m[1]}[...] içinde ";" ile ayrılmış hata mesajı eksik olabilir.`,
      });
    }
  }

  if (/\$(?:title|description|footer)\[[^\]]*\$timestamp\b/i.test(code)) {
    issues.push({
      level: 'warn',
      message: '$timestamp bir metin değil embed saatidir; tek başına ayrı bir satıra yazın.',
    });
  }

  if (code.length > 3800) {
    issues.push({
      level: 'warn',
      message: `Script 4000 karakter sınırına yaklaşıyor (${code.length}/4000).`,
    });
  }

  return issues;
}

function parseBdfdPreview(rawCode) {
  const result = {
    content: '',
    embed: {
      title: '',
      description: '',
      color: '#5865F2',
      footer: '',
      author: '',
      thumbnail: false,
      image: false,
      timestamp: false,
      fields: [],
    },
    buttons: [],
    reactions: [],
    badges: [],
    ephemeral: false,
  };

  let text = String(rawCode || '').slice(0, 4000);
  if (!text.trim()) return result;

  if (/\$ephemeral\b/i.test(text)) {
    result.ephemeral = true;
    result.badges.push('Gizli Yanıt (Ephemeral)');
    text = text.replace(/\$ephemeral\b/gi, '');
  }
  if (/\$dm\b/i.test(text)) {
    result.badges.push('DM Kopyası');
    text = text.replace(/\$dm\b/gi, '');
  }
  if (/\$timestamp\b/i.test(text)) {
    result.embed.timestamp = true;
    text = text.replace(/\$timestamp\b/gi, '');
  }

  const now = new Date();
  text = text
    .replace(/\$username\b/gi, 'Yetkili')
    .replace(/\$mention\b/gi, '@Yetkili')
    .replace(/\$authorID\b/gi, '123456789012345678')
    .replace(/\$targetMention\b/gi, '@HedefÜye')
    .replace(/\$targetName\b/gi, 'HedefÜye')
    .replace(/\$targetID\b/gi, '987654321098765432')
    .replace(/\$targetRoleMention\b/gi, '@ÖrnekRol')
    .replace(/\$targetRoleName\b/gi, 'ÖrnekRol')
    .replace(/\$targetRoleID\b/gi, '555666777888999000')
    .replace(/\$serverName\b/gi, 'Sunucunuz')
    .replace(/\$memberCount\b/gi, '142')
    .replace(/\$boostCount\b/gi, '7')
    .replace(/\$roleCount\b/gi, '18')
    .replace(/\$channelName\b/gi, 'genel-sohbet')
    .replace(/\$authorAvatar\b/gi, 'https://cdn.discordapp.com/embed/avatars/0.png')
    .replace(/\$targetAvatar\b/gi, 'https://cdn.discordapp.com/embed/avatars/1.png')
    .replace(/\$date\b/gi, now.toLocaleDateString('tr-TR'))
    .replace(/\$time\b/gi, now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));

  const fnPattern = /\$([a-zA-Z_][a-zA-Z0-9_]*)\[([^\[\]]*)\]/;
  for (let i = 0; i < 60; i++) {
    const m = fnPattern.exec(text);
    if (!m) break;
    const fn = m[1].toLowerCase();
    const args = m[2].split(';');
    let rep = '';

    if (fn === 'title') result.embed.title = args.join(';').trim();
    else if (fn === 'description') result.embed.description = args.join(';').trim();
    else if (fn === 'color' && /^#[0-9A-Fa-f]{6}$/.test(args[0]?.trim())) result.embed.color = args[0].trim();
    else if (fn === 'footer') result.embed.footer = args.join(';').trim();
    else if (fn === 'author') result.embed.author = args[0]?.trim() || '';
    else if (fn === 'thumbnail') result.embed.thumbnail = Boolean(args[0]?.trim());
    else if (fn === 'image') result.embed.image = Boolean(args[0]?.trim());
    else if (fn === 'addfield' && args[0]?.trim() && args[1]?.trim() && result.embed.fields.length < 10) {
      result.embed.fields.push({
        name: args[0].trim(),
        value: args[1].trim(),
        inline: args[2]?.trim().toLowerCase() === 'true',
      });
    } else if (fn === 'addbutton' && args[0]?.trim() && result.buttons.length < 2) {
      result.buttons.push(args[0].trim());
    } else if (fn === 'addreactions') {
      args.map((a) => a.trim()).filter(Boolean).slice(0, 3).forEach((e) => result.reactions.push(e));
    } else if (fn === 'deletein') result.badges.push(`${Math.max(1, Number(args[0]) || 1)} sn sonra silinir`);
    else if (fn === 'timeout') result.badges.push(`Timeout: ${args[1] || 0} dk`);
    else if (fn === 'bulkdelete') result.badges.push(`Bulk Delete: ${args[0] || 0} mesaj`);
    else if (fn === 'giverole' || fn === 'takerole' || fn === 'togglerole') result.badges.push(`Rol İşlemi (${fn})`);
    else if (fn === 'sendchannel') result.badges.push('Kanala Ek Mesaj');
    else if (fn === 'dmuser') result.badges.push('Üyeye DM');
    else if (fn === 'arg') rep = `<${args[0]?.trim() || 'arg'}>`;
    else if (fn === 'getuservar' || fn === 'getservervar') rep = '3';
    else if (fn === 'adduservar' || fn === 'addservervar') rep = String(Number(args[1]) || 1);
    else if (fn === 'subuservar' || fn === 'subservervar') rep = '2';
    else if (fn === 'resetuservar') rep = '0';
    else if (fn === 'random') rep = String(args[0]?.trim() || '1');
    else if (fn === 'randomtext') rep = args[0]?.trim() || '';
    else if (fn === 'if') rep = args[1] ?? '';
    else if (fn === 'numberformat') rep = (Number(args[0]) || 12500).toLocaleString('tr-TR');
    else if (fn === 'topuservar') rep = '1. @Üye — 5';

    text = text.slice(0, m.index) + rep + text.slice(m.index + m[0].length);
  }

  result.content = text.replace(/\n{3,}/g, '\n\n').trim();
  return result;
}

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
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideCategory, setGuideCategory] = useState('embed');
  const [guideSearch, setGuideSearch] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const scriptTextareaRef = useRef(null);

  const insertScriptAtCursor = (snippet) => {
    const el = scriptTextareaRef.current;
    const prev = current.scriptCode || '';
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const prefix = prev.slice(0, start);
      const suffix = prev.slice(end);
      const needsNewline = prefix.length > 0 && !prefix.endsWith('\n') && start === end;
      const insertion = (needsNewline ? '\n' : '') + snippet;
      const nextCode = (prefix + insertion + suffix).slice(0, 4000);
      updateCurrent({ scriptCode: nextCode });
      requestAnimationFrame(() => {
        if (scriptTextareaRef.current) {
          const nextPos = Math.min(nextCode.length, prefix.length + insertion.length);
          scriptTextareaRef.current.focus();
          scriptTextareaRef.current.setSelectionRange(nextPos, nextPos);
        }
      });
    } else {
      const nextCode = (prev + (prev ? '\n' : '') + snippet).slice(0, 4000);
      updateCurrent({ scriptCode: nextCode });
    }
  };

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

  const lintIssues = useMemo(
    () => (current?.messageType === 'SCRIPT' ? lintBdfdScript(current.scriptCode) : []),
    [current?.messageType, current?.scriptCode]
  );
  const lintErrorsCount = lintIssues.filter((i) => i.level === 'error').length;
  const scriptPreview = useMemo(
    () => (previewOpen && current?.messageType === 'SCRIPT' ? parseBdfdPreview(current.scriptCode) : null),
    [previewOpen, current?.messageType, current?.scriptCode]
  );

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
                    <div className="space-y-2.5 p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1.5">
                            <Code2 className="w-3.5 h-3.5 text-emerald-400" />
                            <select
                              value=""
                              onChange={(e) => {
                                const tpl = BDFD_TEMPLATES.find((t) => t.label === e.target.value);
                                if (tpl) updateCurrent({ scriptCode: tpl.code });
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#111113] hover:bg-[#1b1b1e] border border-white/[0.08] text-[11px] text-zinc-200 outline-none cursor-pointer"
                            >
                              <option value="" disabled>
                                Şablon Yükle...
                              </option>
                              {BDFD_TEMPLATES.map((tpl) => (
                                <option key={tpl.label} value={tpl.label}>
                                  {tpl.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            type="button"
                            onClick={() => setGuideOpen((v) => !v)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                              guideOpen
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-[#111113] hover:bg-[#1b1b1e] text-zinc-300 border-white/[0.08]'
                            }`}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Fonksiyon Rehberi</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPreviewOpen((v) => !v)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                              previewOpen
                                ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                                : 'bg-[#111113] hover:bg-[#1b1b1e] text-zinc-300 border-white/[0.08]'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Canlı Önizleme</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          {current.scriptCode?.trim() && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-medium ${
                                lintErrorsCount > 0
                                  ? 'bg-rose-500/10 text-rose-300 border-rose-500/25'
                                  : lintIssues.length > 0
                                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/25'
                                  : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                              }`}
                            >
                              {lintErrorsCount > 0 ? (
                                <>
                                  <AlertCircle className="w-3 h-3" />
                                  <span>{lintErrorsCount} hata</span>
                                </>
                              ) : lintIssues.length > 0 ? (
                                <>
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>{lintIssues.length} uyarı</span>
                                </>
                              ) : (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Sözdizimi temiz</span>
                                </>
                              )}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-zinc-400">
                            {(current.scriptCode || '').length} / 4000
                          </span>
                        </div>
                      </div>

                      {guideOpen && (
                        <div className="rounded-xl bg-[#111113] border border-white/[0.08] p-3 space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="relative flex-1">
                              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-zinc-500" />
                              <input
                                type="text"
                                value={guideSearch}
                                onChange={(e) => setGuideSearch(e.target.value)}
                                placeholder="Fonksiyon veya açıklama ara..."
                                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-[11px] text-zinc-100 placeholder-zinc-500 outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => setGuideOpen(false)}
                              className="self-end sm:self-auto p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] cursor-pointer"
                              title="Rehberi Kapat"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {!guideSearch.trim() && (
                            <div className="flex flex-wrap items-center gap-1">
                              {BDFD_CATEGORIES.map((cat) => (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => setGuideCategory(cat.id)}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                                    guideCategory === cat.id
                                      ? 'bg-zinc-100 text-zinc-950'
                                      : 'bg-[#161618] text-zinc-400 hover:text-zinc-200 border border-white/[0.06]'
                                  }`}
                                >
                                  {cat.label}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-56 overflow-y-auto subtle-scroll pr-1">
                            {(guideSearch.trim()
                              ? BDFD_CATEGORIES.flatMap((cat) =>
                                  cat.items.filter((it) => {
                                    const q = guideSearch.toLowerCase();
                                    return (
                                      it.code.toLowerCase().includes(q) ||
                                      it.desc.toLowerCase().includes(q)
                                    );
                                  })
                                )
                              : BDFD_CATEGORIES.find((c) => c.id === guideCategory)?.items || []
                            ).map((item) => (
                              <button
                                key={item.code}
                                type="button"
                                onClick={() => insertScriptAtCursor(item.code)}
                                className="text-left p-2 rounded-lg bg-[#161618] hover:bg-[#1d1d20] border border-white/[0.06] hover:border-emerald-500/30 transition-colors cursor-pointer space-y-0.5"
                              >
                                <div className="text-[11px] font-mono text-emerald-300 truncate">
                                  {item.code}
                                </div>
                                <div className="text-[10px] text-zinc-400 leading-snug line-clamp-2">
                                  {item.desc}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <textarea
                        ref={scriptTextareaRef}
                        rows={8}
                        spellCheck={false}
                        value={current.scriptCode || ''}
                        onChange={(e) => updateCurrent({ scriptCode: e.target.value.slice(0, 4000) })}
                        placeholder={`$title[Başlık]\n$color[#5865F2]\n$description[Merhaba $mention, zar: $random[1;6]]`}
                        className="w-full rounded-xl bg-[#0c0c0e] border border-white/[0.08] p-2.5 text-xs font-mono text-emerald-200 leading-relaxed outline-none"
                      />

                      {lintIssues.length > 0 && (
                        <div className="space-y-1">
                          {lintIssues.map((issue, idx) => (
                            <div
                              key={idx}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                                issue.level === 'error'
                                  ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                                  : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                              }`}
                            >
                              {issue.level === 'error' ? (
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{issue.message}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {previewOpen && scriptPreview && (
                        <div className="rounded-xl bg-[#1e1f22] border border-white/[0.08] p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center text-[10px] font-bold text-white">
                                M
                              </div>
                              <span className="text-xs font-semibold text-white">Midnight</span>
                              <span className="px-1.5 py-0.5 rounded bg-[#5865F2] text-[9px] font-bold text-white">
                                BOT
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              {scriptPreview.badges.map((b, i) => (
                                <span
                                  key={i}
                                  className="px-1.5 py-0.5 rounded bg-black/30 border border-white/10 text-[10px] text-zinc-300"
                                >
                                  {b}
                                </span>
                              ))}
                            </div>
                          </div>

                          {scriptPreview.content && (
                            <p className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
                              {scriptPreview.content}
                            </p>
                          )}

                          {(scriptPreview.embed.title ||
                            scriptPreview.embed.description ||
                            scriptPreview.embed.footer ||
                            scriptPreview.embed.author ||
                            scriptPreview.embed.fields.length > 0) && (
                            <div
                              className="rounded-lg bg-[#2b2d31] border-l-4 p-3 space-y-2"
                              style={{ borderLeftColor: scriptPreview.embed.color || '#5865F2' }}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1.5 min-w-0 flex-1">
                                  {scriptPreview.embed.author && (
                                    <div className="text-[11px] font-semibold text-zinc-200">
                                      {scriptPreview.embed.author}
                                    </div>
                                  )}
                                  {scriptPreview.embed.title && (
                                    <div className="text-xs font-bold text-white">
                                      {scriptPreview.embed.title}
                                    </div>
                                  )}
                                  {scriptPreview.embed.description && (
                                    <div className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                                      {scriptPreview.embed.description}
                                    </div>
                                  )}
                                  {scriptPreview.embed.fields.length > 0 && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                      {scriptPreview.embed.fields.map((f, idx) => (
                                        <div key={idx} className={f.inline ? '' : 'sm:col-span-2'}>
                                          <div className="text-[11px] font-semibold text-zinc-100">{f.name}</div>
                                          <div className="text-[11px] text-zinc-300">{f.value}</div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                {scriptPreview.embed.thumbnail && (
                                  <div className="w-14 h-14 rounded-lg bg-zinc-700/60 border border-white/10 flex items-center justify-center text-[10px] text-zinc-300 shrink-0">
                                    Avatar
                                  </div>
                                )}
                              </div>

                              {(scriptPreview.embed.footer || scriptPreview.embed.timestamp) && (
                                <div className="text-[10px] text-zinc-400 pt-1">
                                  {[
                                    scriptPreview.embed.footer,
                                    scriptPreview.embed.timestamp ? 'Bugün saat 16:20' : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' • ')}
                                </div>
                              )}
                            </div>
                          )}

                          {scriptPreview.buttons.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {scriptPreview.buttons.map((b, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#4e5058] text-[11px] font-medium text-white"
                                >
                                  {b}
                                  <ExternalLink className="w-3 h-3 opacity-80" />
                                </span>
                              ))}
                            </div>
                          )}

                          {scriptPreview.reactions.length > 0 && (
                            <div className="flex items-center gap-1">
                              {scriptPreview.reactions.map((r, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 rounded bg-[#2b2d31] border border-white/10 text-xs"
                                >
                                  {r} 1
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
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
                              <option value="ROLE">Rol</option>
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
