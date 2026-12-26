const MAX_SCRIPT_LENGTH = 4000;
const MAX_EVAL_STEPS = 100;
const MAX_VAR_OPS = 15;

let dbModule = null;
function getVarStore(ctx) {
  if (ctx?.varStore) return ctx.varStore;
  if (!dbModule) {
    try {
      dbModule = require('./db');
    } catch {
      dbModule = {};
    }
  }
  return dbModule;
}

function sanitizeHttpsUrl(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str || str.length > 500) return '';
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function neutralizeMentions(text) {
  return String(text ?? '')
    .replace(/@everyone/gi, '@\u200beveryone')
    .replace(/@here/gi, '@\u200bhere');
}

// Kullanıcıdan veya fonksiyon sonucundan gelen metin script olarak yeniden yorumlanmasın diye
// sözdizimi karakterleri özel kullanım (PUA) karakterleriyle saklanır, tüketilirken geri çevrilir.
const SYNTAX_CHARS = '$[];=!<>';
const PUA_BASE = 0xe000;

function encodeData(value) {
  return String(value ?? '').replace(/[$[\];=!<>]/g, (c) =>
    String.fromCharCode(PUA_BASE + SYNTAX_CHARS.indexOf(c))
  );
}

function decodeData(value) {
  return String(value ?? '').replace(/[\uE000-\uE007]/g, (c) => SYNTAX_CHARS[c.charCodeAt(0) - PUA_BASE]);
}

/** condRaw kodlanmış olmalıdır: operatörler yalnızca script yazarının metninde aranır. */
function evaluateCondition(condRaw) {
  const expr = String(condRaw || '').trim();
  if (!expr || expr === 'false' || expr === '0') return false;
  if (expr === 'true' || expr === '1') return true;

  const ops = ['==', '!=', '>=', '<=', '>', '<'];
  for (const op of ops) {
    const idx = expr.indexOf(op);
    if (idx !== -1) {
      const leftRaw = decodeData(expr.slice(0, idx)).trim();
      const rightRaw = decodeData(expr.slice(idx + op.length)).trim();
      const leftNum = Number(leftRaw);
      const rightNum = Number(rightRaw);
      const bothNum =
        leftRaw !== '' && rightRaw !== '' && Number.isFinite(leftNum) && Number.isFinite(rightNum);

      const a = bothNum ? leftNum : leftRaw;
      const b = bothNum ? rightNum : rightRaw;

      if (op === '==') return a == b; // eslint-disable-line eqeqeq
      if (op === '!=') return a != b; // eslint-disable-line eqeqeq
      if (op === '>=') return a >= b;
      if (op === '<=') return a <= b;
      if (op === '>') return a > b;
      if (op === '<') return a < b;
    }
  }
  return Boolean(expr);
}

function replaceZeroArgTokens(text, ctx, flags) {
  const now = new Date();
  const trDate = now.toLocaleDateString('tr-TR');
  const trTime = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

  let out = String(text || '');
  if (/\$ephemeral\b/i.test(out)) {
    flags.ephemeral = true;
    out = out.replace(/\$ephemeral\b/gi, '');
  }
  if (/\$dm\b/i.test(out)) {
    flags.sendDm = true;
    out = out.replace(/\$dm\b/gi, '');
  }
  if (/\$timestamp\b/i.test(out)) {
    flags.embed.timestamp = true;
    out = out.replace(/\$timestamp\b/gi, '');
  }

  return out
    .replace(/\$username\b/gi, encodeData(ctx.username || 'Kullanıcı'))
    .replace(/\$mention\b/gi, encodeData(ctx.userId ? `<@${ctx.userId}>` : '@kullanıcı'))
    .replace(/\$authorID\b/gi, encodeData(ctx.userId || ''))
    .replace(/\$targetMention\b/gi, encodeData(ctx.targetId ? `<@${ctx.targetId}>` : ctx.userId ? `<@${ctx.userId}>` : ''))
    .replace(/\$targetName\b/gi, encodeData(ctx.targetName || ctx.username || 'Kullanıcı'))
    .replace(/\$targetID\b/gi, encodeData(ctx.targetId || ctx.userId || ''))
    .replace(/\$targetRoleMention\b/gi, encodeData(ctx.targetRoleId ? `<@&${ctx.targetRoleId}>` : ''))
    .replace(/\$targetRoleName\b/gi, encodeData(ctx.targetRoleName || ''))
    .replace(/\$targetRoleID\b/gi, encodeData(ctx.targetRoleId || ''))
    .replace(/\$serverName\b/gi, encodeData(ctx.serverName || 'Sunucu'))
    .replace(/\$serverID\b/gi, encodeData(ctx.serverId || ''))
    .replace(/\$memberCount\b/gi, encodeData(String(ctx.memberCount || 0)))
    .replace(/\$boostCount\b/gi, encodeData(String(ctx.boostCount || 0)))
    .replace(/\$roleCount\b/gi, encodeData(String(ctx.roleCount || 0)))
    .replace(/\$channelName\b/gi, encodeData(ctx.channelName || 'kanal'))
    .replace(/\$channelID\b/gi, encodeData(ctx.channelId || ''))
    .replace(/\$authorAvatar\b/gi, encodeData(ctx.authorAvatar || ''))
    .replace(/\$userAvatar\b/gi, encodeData(ctx.authorAvatar || ''))
    .replace(/\$targetAvatar\b/gi, encodeData(ctx.targetAvatar || ctx.authorAvatar || ''))
    .replace(/\$serverIcon\b/gi, encodeData(ctx.serverIcon || ''))
    .replace(/\$date\b/gi, encodeData(trDate))
    .replace(/\$time\b/gi, encodeData(trTime));
}

/**
 * Güvenli BDFD benzeri ($fonksiyon[arg1;arg2]) mini script yorumlayıcısı.
 * Eval, VM veya rastgele JS çalıştırmaz; adım, değişken, uzunluk ve URL sınırlarına tabidir.
 */
async function evaluateBdfdScript(rawScript, ctx = {}) {
  const result = {
    content: '',
    embed: {
      title: '',
      description: '',
      color: '',
      footer: '',
      image: '',
      thumbnail: '',
      author: { name: '', iconURL: '' },
      timestamp: false,
      fields: [],
    },
    buttons: [],
    reactions: [],
    roleActions: [],
    modActions: [],
    deleteInSeconds: 0,
    channelMessages: [],
    dmMessages: [],
    aborted: false,
    abortMessage: '',
    ephemeral: false,
    sendDm: false,
  };

  let text = String(rawScript || '').slice(0, MAX_SCRIPT_LENGTH);
  if (!text.trim()) return result;

  // Önce argümansız token'ları çöz ki iç içe fonksiyonlarda ($if[$username==...]) kullanılabilsin
  text = replaceZeroArgTokens(text, ctx, result);

  const memberRoles = new Set(Array.isArray(ctx.memberRoleIds) ? ctx.memberRoleIds : []);
  const targetRoles = new Set(Array.isArray(ctx.targetRoleIds) ? ctx.targetRoleIds : []);
  const memberPerms = new Set(
    (Array.isArray(ctx.memberPermissions) ? ctx.memberPermissions : []).map((p) => String(p).toLowerCase())
  );
  const optionMap = ctx.optionMap && typeof ctx.optionMap === 'object' ? ctx.optionMap : {};

  // En içteki $[...] ifadesini bul ve adım sınırıyla yukarı doğru çöz
  const funcPattern = /\$([a-zA-Z_][a-zA-Z0-9_]*)\[([^\[\]]*)\]/;
  const store = getVarStore(ctx);
  let steps = 0;
  let varOps = 0;

  while (steps < MAX_EVAL_STEPS) {
    const match = funcPattern.exec(text);
    if (!match) break;
    steps++;

    const fn = match[1].toLowerCase();
    const rawArgs = match[2];
    const encodedArgs = rawArgs.split(';');
    const args = encodedArgs.map(decodeData);
    let replacement = '';

    switch (fn) {
      case 'arg': {
        const key = String(args[0] || '').trim().toLowerCase();
        replacement = optionMap[key] !== undefined ? String(optionMap[key]) : '';
        break;
      }
      case 'random': {
        const min = Math.trunc(Number(args[0]) || 0);
        const max = Math.trunc(Number(args[1]) || 100);
        const lo = Math.min(min, max);
        const hi = Math.max(min, max);
        replacement = String(Math.floor(Math.random() * (hi - lo + 1)) + lo);
        break;
      }
      case 'randomtext': {
        const choices = args.map((a) => a.trim()).filter(Boolean);
        replacement = choices.length ? choices[Math.floor(Math.random() * choices.length)] : '';
        break;
      }
      case 'sum': {
        const total = args.reduce((acc, v) => acc + (Number(v) || 0), 0);
        replacement = Number.isFinite(total) ? String(total) : '0';
        break;
      }
      case 'sub': {
        const val = (Number(args[0]) || 0) - (Number(args[1]) || 0);
        replacement = Number.isFinite(val) ? String(val) : '0';
        break;
      }
      case 'multi': {
        const val = (Number(args[0]) || 0) * (Number(args[1]) || 0);
        replacement = Number.isFinite(val) ? String(val) : '0';
        break;
      }
      case 'divide': {
        const divisor = Number(args[1]) || 0;
        const val = divisor !== 0 ? (Number(args[0]) || 0) / divisor : 0;
        replacement = Number.isFinite(val) ? String(val) : '0';
        break;
      }
      case 'round': {
        const val = Math.round(Number(args[0]) || 0);
        replacement = Number.isFinite(val) ? String(val) : '0';
        break;
      }
      case 'touppercase': {
        replacement = String(args.join(';') || '').toLocaleUpperCase('tr-TR');
        break;
      }
      case 'tolowercase': {
        replacement = String(args.join(';') || '').toLocaleLowerCase('tr-TR');
        break;
      }
      case 'charcount': {
        replacement = String(String(args.join(';') || '').length);
        break;
      }
      case 'replacetext': {
        const src = String(args[0] || '');
        const find = String(args[1] || '');
        const rep = String(args[2] || '');
        replacement = find ? src.split(find).join(rep) : src;
        break;
      }
      case 'hasrole': {
        const roleId = String(args[0] || '').trim();
        replacement = memberRoles.has(roleId) ? 'true' : 'false';
        break;
      }
      case 'targethasrole': {
        const roleId = String(args[0] || '').trim();
        replacement = targetRoles.has(roleId) ? 'true' : 'false';
        break;
      }
      case 'hasperm': {
        const perm = String(args[0] || '').trim().toLowerCase();
        replacement =
          memberPerms.has('administrator') || (perm && memberPerms.has(perm)) ? 'true' : 'false';
        break;
      }
      case 'checkcondition': {
        replacement = evaluateCondition(encodedArgs[0]) ? 'true' : 'false';
        break;
      }
      case 'contains': {
        const haystack = String(args[0] || '').toLocaleLowerCase('tr-TR');
        const needle = String(args[1] || '').toLocaleLowerCase('tr-TR');
        replacement = needle ? (haystack.includes(needle) ? 'true' : 'false') : 'false';
        break;
      }
      case 'numberformat': {
        const num = Number(args[0]);
        replacement = Number.isFinite(num) ? num.toLocaleString('tr-TR') : '0';
        break;
      }
      case 'onlyif': {
        if (!evaluateCondition(encodedArgs[0])) {
          result.aborted = true;
          result.abortMessage = String(args.slice(1).join(';') || '').trim() || 'Koşul sağlanmadı.';
        }
        break;
      }
      case 'onlyperms': {
        const reqPerm = String(args[0] || '').trim().toLowerCase();
        const hasAccess = memberPerms.has('administrator') || (reqPerm && memberPerms.has(reqPerm));
        if (!hasAccess) {
          result.aborted = true;
          result.abortMessage =
            String(args.slice(1).join(';') || '').trim() || 'Bu komutu kullanmak için yeterli yetkiniz yok.';
        }
        break;
      }
      case 'onlyroles': {
        const reqRoleId = String(args[0] || '').trim();
        if (!reqRoleId || !memberRoles.has(reqRoleId)) {
          result.aborted = true;
          result.abortMessage =
            String(args.slice(1).join(';') || '').trim() || 'Bu komutu kullanmak için gerekli role sahip değilsiniz.';
        }
        break;
      }
      case 'if': {
        const cond = evaluateCondition(encodedArgs[0]);
        replacement = cond ? String(args[1] ?? '') : String(args[2] ?? '');
        break;
      }
      case 'author': {
        const name = String(args[0] || '').trim().slice(0, 256);
        const iconURL = sanitizeHttpsUrl(args[1]);
        if (name) {
          result.embed.author = { name, iconURL };
        }
        break;
      }
      case 'title': {
        result.embed.title = String(args.join(';') || '').trim().slice(0, 256);
        break;
      }
      case 'description': {
        result.embed.description = String(args.join(';') || '').trim().slice(0, 4000);
        break;
      }
      case 'color': {
        const hex = String(args[0] || '').trim();
        if (/^#[0-9A-Fa-f]{6}$/.test(hex)) result.embed.color = hex;
        break;
      }
      case 'footer': {
        result.embed.footer = String(args.join(';') || '').trim().slice(0, 2048);
        break;
      }
      case 'image': {
        const safe = sanitizeHttpsUrl(args[0]);
        if (safe) result.embed.image = safe;
        break;
      }
      case 'thumbnail': {
        const safe = sanitizeHttpsUrl(args[0]);
        if (safe) result.embed.thumbnail = safe;
        break;
      }
      case 'addfield': {
        if (result.embed.fields.length < 10) {
          const name = String(args[0] || '').trim().slice(0, 256);
          const value = String(args[1] || '').trim().slice(0, 1024);
          const inline = String(args[2] || '').trim().toLowerCase() === 'true';
          if (name && value) {
            result.embed.fields.push({ name, value, inline });
          }
        }
        break;
      }
      case 'addbutton': {
        if (result.buttons.length < 2) {
          const label = String(args[0] || '').trim().slice(0, 80);
          const url = sanitizeHttpsUrl(args[1]);
          if (label && url) result.buttons.push({ label, url });
        }
        break;
      }
      case 'addreactions': {
        for (const rawEmoji of args) {
          if (result.reactions.length >= 3) break;
          const em = String(rawEmoji || '').trim();
          if (em) result.reactions.push(em);
        }
        break;
      }
      case 'giverole': {
        const roleId = String(args[0] || '').trim();
        const targetUserId = String(args[1] || '').trim();
        if (roleId && result.roleActions.length < 2) {
          result.roleActions.push({ type: 'ADD_ROLE', roleId, ...(targetUserId ? { targetUserId } : {}) });
        }
        break;
      }
      case 'takerole': {
        const roleId = String(args[0] || '').trim();
        const targetUserId = String(args[1] || '').trim();
        if (roleId && result.roleActions.length < 2) {
          result.roleActions.push({ type: 'REMOVE_ROLE', roleId, ...(targetUserId ? { targetUserId } : {}) });
        }
        break;
      }
      case 'togglerole': {
        const roleId = String(args[0] || '').trim();
        const targetUserId = String(args[1] || '').trim();
        if (roleId && result.roleActions.length < 2) {
          result.roleActions.push({ type: 'TOGGLE_ROLE', roleId, ...(targetUserId ? { targetUserId } : {}) });
        }
        break;
      }
      case 'getuservar': {
        if (varOps < MAX_VAR_OPS && typeof store.getCustomVar === 'function' && ctx.serverId) {
          varOps++;
          const uid = String(args[1] || ctx.userId || '').trim();
          replacement = await store.getCustomVar(ctx.serverId, 'USER', uid, args[0], '0');
        } else {
          replacement = '0';
        }
        break;
      }
      case 'setuservar': {
        if (varOps < MAX_VAR_OPS && typeof store.setCustomVar === 'function' && ctx.serverId) {
          varOps++;
          const uid = String(args[2] || ctx.userId || '').trim();
          await store.setCustomVar(ctx.serverId, 'USER', uid, args[0], args[1] ?? '0');
        }
        break;
      }
      case 'adduservar': {
        if (varOps < MAX_VAR_OPS && typeof store.addCustomVar === 'function' && ctx.serverId) {
          varOps++;
          const uid = String(args[2] || ctx.userId || '').trim();
          replacement = await store.addCustomVar(ctx.serverId, 'USER', uid, args[0], args[1] ?? 1);
        } else {
          replacement = '0';
        }
        break;
      }
      case 'subuservar': {
        if (varOps < MAX_VAR_OPS && typeof store.addCustomVar === 'function' && ctx.serverId) {
          varOps++;
          const uid = String(args[2] || ctx.userId || '').trim();
          const delta = -(Math.abs(Number(args[1]) || 1));
          replacement = await store.addCustomVar(ctx.serverId, 'USER', uid, args[0], delta);
        } else {
          replacement = '0';
        }
        break;
      }
      case 'resetuservar': {
        if (varOps < MAX_VAR_OPS && typeof store.setCustomVar === 'function' && ctx.serverId) {
          varOps++;
          const uid = String(args[1] || ctx.userId || '').trim();
          await store.setCustomVar(ctx.serverId, 'USER', uid, args[0], '0');
        }
        replacement = '0';
        break;
      }
      case 'getservervar': {
        if (varOps < MAX_VAR_OPS && typeof store.getCustomVar === 'function' && ctx.serverId) {
          varOps++;
          replacement = await store.getCustomVar(ctx.serverId, 'SERVER', '', args[0], '0');
        } else {
          replacement = '0';
        }
        break;
      }
      case 'setservervar': {
        if (varOps < MAX_VAR_OPS && typeof store.setCustomVar === 'function' && ctx.serverId) {
          varOps++;
          await store.setCustomVar(ctx.serverId, 'SERVER', '', args[0], args[1] ?? '0');
        }
        break;
      }
      case 'addservervar': {
        if (varOps < MAX_VAR_OPS && typeof store.addCustomVar === 'function' && ctx.serverId) {
          varOps++;
          replacement = await store.addCustomVar(ctx.serverId, 'SERVER', '', args[0], args[1] ?? 1);
        } else {
          replacement = '0';
        }
        break;
      }
      case 'subservervar': {
        if (varOps < MAX_VAR_OPS && typeof store.addCustomVar === 'function' && ctx.serverId) {
          varOps++;
          const delta = -(Math.abs(Number(args[1]) || 1));
          replacement = await store.addCustomVar(ctx.serverId, 'SERVER', '', args[0], delta);
        } else {
          replacement = '0';
        }
        break;
      }
      case 'sendchannel': {
        const channelId = String(args[0] || '').trim();
        const msgContent = neutralizeMentions(args.slice(1).join(';') || '').trim().slice(0, 2000);
        if (/^\d{17,20}$/.test(channelId) && msgContent && result.channelMessages.length < 1) {
          result.channelMessages.push({ channelId, content: msgContent });
        }
        break;
      }
      case 'dmuser': {
        const targetUid = String(args[0] || '').trim();
        const dmContent = neutralizeMentions(args.slice(1).join(';') || '').trim().slice(0, 2000);
        if (/^\d{17,20}$/.test(targetUid) && dmContent && result.dmMessages.length < 1) {
          result.dmMessages.push({ userId: targetUid, content: dmContent });
        }
        break;
      }
      case 'and': {
        replacement = encodedArgs.every((c) => evaluateCondition(c)) ? 'true' : 'false';
        break;
      }
      case 'or': {
        replacement = encodedArgs.some((c) => evaluateCondition(c)) ? 'true' : 'false';
        break;
      }
      case 'deletein': {
        const sec = Math.floor(Number(args[0]) || 0);
        if (sec > 0) {
          result.deleteInSeconds = Math.max(1, Math.min(120, sec));
        }
        break;
      }
      case 'timeout': {
        const userId = String(args[0] || '').trim();
        const minutes = Math.max(0, Math.min(10080, Math.floor(Number(args[1]) || 0)));
        const reason = String(args.slice(2).join(';') || 'BDFD Script Timeout').trim().slice(0, 200);
        if (/^\d{17,20}$/.test(userId) && result.modActions.length < 2) {
          result.modActions.push({ type: 'TIMEOUT', userId, minutes, reason });
        }
        break;
      }
      case 'bulkdelete': {
        const count = Math.max(0, Math.min(50, Math.floor(Number(args[0]) || 0)));
        if (count > 0 && result.modActions.length < 2) {
          result.modActions.push({ type: 'BULK_DELETE', count });
        }
        break;
      }
      case 'topuservar': {
        if (varOps < MAX_VAR_OPS && typeof store.getTopCustomUserVars === 'function' && ctx.serverId) {
          varOps++;
          const rows = await store.getTopCustomUserVars(ctx.serverId, args[0], args[1] || 5);
          replacement = rows.length
            ? rows.map((r, i) => `${i + 1}. <@${r.targetId}> — **${r.value}**`).join('\n')
            : 'Henüz kayıt yok.';
        } else {
          replacement = 'Henüz kayıt yok.';
        }
        break;
      }
      default: {
        replacement = '';
        break;
      }
    }

    if (result.aborted) break;

    text = text.slice(0, match.index) + encodeData(replacement) + text.slice(match.index + match[0].length);
  }

  if (result.aborted) {
    result.embed = {
      title: '',
      description: '',
      color: '',
      footer: '',
      image: '',
      thumbnail: '',
      author: { name: '', iconURL: '' },
      timestamp: false,
      fields: [],
    };
    result.roleActions = [];
    result.modActions = [];
    result.deleteInSeconds = 0;
    result.channelMessages = [];
    result.dmMessages = [];
    result.reactions = [];
    result.buttons = [];
    result.content = neutralizeMentions(result.abortMessage).slice(0, 1000) || 'Koşul sağlanmadı.';
    result.ephemeral = true;
    return result;
  }

  // Değerlendirme sonrası $token veya $ephemeral/$dm kalmışsa tekrar temizle
  text = decodeData(replaceZeroArgTokens(text, ctx, result));

  result.content = neutralizeMentions(text)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 2000);

  if (result.embed.title) result.embed.title = neutralizeMentions(result.embed.title);
  if (result.embed.description) result.embed.description = neutralizeMentions(result.embed.description);
  if (result.embed.footer) result.embed.footer = neutralizeMentions(result.embed.footer);
  if (result.embed.author?.name) result.embed.author.name = neutralizeMentions(result.embed.author.name);
  result.embed.fields = result.embed.fields.map((f) => ({
    name: neutralizeMentions(f.name),
    value: neutralizeMentions(f.value),
    inline: Boolean(f.inline),
  }));

  return result;
}

module.exports = {
  evaluateBdfdScript,
  MAX_SCRIPT_LENGTH,
  MAX_EVAL_STEPS,
};
