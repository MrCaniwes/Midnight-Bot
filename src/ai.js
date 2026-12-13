let PermissionsBitField = null;
try {
  PermissionsBitField = require('discord.js').PermissionsBitField;
} catch {}
const logger = require('./logger');
const { getAiSettings, DEFAULT_AI_PROMPT } = require('./db');
const { AI_ADMIN_TOOLS } = require('./aiActions');
const { buildUserAiPromptSnippet, recordUserAiInteraction } = require('./aiMemory');

const AI_BASE_URL = process.env.AI_BASE_URL || 'https://9router.mrcaniwes.store/v1';
const AI_API_KEY = process.env.AI_API_KEY || '';
const AI_ASSISTANT_GLOBALLY_DISABLED = true;
const AI_DISABLED_MESSAGE =
  'Yapay Zeka (AI Asistan) modülü sistem yöneticisi tarafından global olarak devre dışı bırakılmıştır.';

// Available model catalog for dashboard selection
const AVAILABLE_MODELS = [
  {
    id: 'gemini/gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    provider: 'Google Gemini',
    badge: 'Tavsiye Edilen • Ultra Hızlı & Düşük Token',
    recommended: true,
  },
  {
    id: 'groq/openai/gpt-oss-120b',
    name: 'GPT-OSS 120B (Groq)',
    provider: 'Groq',
    badge: 'Groq • 120B Devasa Model & Işık Hızı',
    recommended: false,
  },
  {
    id: 'groq/openai/gpt-oss-20b',
    name: 'GPT-OSS 20B (Groq)',
    provider: 'Groq',
    badge: 'Groq • Çok Hızlı',
    recommended: false,
  },
  {
    id: 'groq/qwen/qwen3.8-27b',
    name: 'Qwen 3.8 27B (Groq)',
    provider: 'Groq',
    badge: 'Groq • Çok Dilli & Akıllı',
    recommended: false,
  },
  {
    id: 'gemini/gemini-3.1-flash-lite-preview',
    name: 'Gemini 3.1 Flash Lite',
    provider: 'Google Gemini',
    badge: 'Akıllı & Hızlı',
    recommended: false,
  },
  {
    id: 'gemini/gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google Gemini',
    badge: 'Gelişmiş Düşünme',
    recommended: false,
  },
];

// In-memory cooldown tracker: `${guildId}_${userId}` -> timestamp
const userCooldowns = new Map();

/**
 * Generate AI reply using 9Router OpenAI-compatible endpoint.
 * Highly optimized to minimize token consumption.
 */
async function generateAiReply({
  guildId,
  prompt,
  referencedText = null,
  user = null,
  member = null,
  guildOwnerId = null,
  botUsername = null,
  botDisplayName = null,
}) {
  if (AI_ASSISTANT_GLOBALLY_DISABLED) {
    return { success: false, disabled: true, error: AI_DISABLED_MESSAGE };
  }

  if (!prompt || !prompt.trim()) {
    return { success: false, error: 'Boş soru iletildi.' };
  }

  const aiSettings = await getAiSettings(guildId);
  if (!aiSettings || aiSettings.enabled === false) {
    return { success: false, error: 'Sunucuda yapay zeka sistemi kapalı.' };
  }

  // 1. Cooldown check (Spam ve token koruması)
  const userId = user?.id || 'unknown';
  const cooldownKey = `${guildId}_${userId}`;
  const now = Date.now();
  const cooldownDuration = (aiSettings.cooldownSeconds || 3) * 1000;

  if (userCooldowns.has(cooldownKey)) {
    const lastTime = userCooldowns.get(cooldownKey);
    const diff = now - lastTime;
    if (diff < cooldownDuration) {
      const waitSec = Math.ceil((cooldownDuration - diff) / 1000);
      return {
        success: false,
        cooldown: true,
        waitSec,
        error: `Lütfen çok hızlı mesaj göndermeyin. (${waitSec} sn bekleyin)`,
      };
    }
  }
  userCooldowns.set(cooldownKey, now);

  // 2. Token Tasarrufu: Girdi temizliği ve bot etiketlerinin arındırılması
  let cleanPrompt = prompt.replace(/<@!?\d+>/g, '').trim();

  const escapeRegex = (s) => (s ? s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '');
  if (botDisplayName) {
    cleanPrompt = cleanPrompt.replace(new RegExp(`@?${escapeRegex(botDisplayName)}`, 'gi'), '').trim();
  }
  if (botUsername) {
    cleanPrompt = cleanPrompt.replace(new RegExp(`@?${escapeRegex(botUsername)}`, 'gi'), '').trim();
  }
  // Yaygın bot öneklerini temizle
  cleanPrompt = cleanPrompt.replace(/^@(vexora|midnight|bot)[^\s]*/i, '').trim();

  // Temizlendikten sonra mesaj boş kaldıysa (kullanıcı sadece botu etiketlediyse):
  if (!cleanPrompt) {
    cleanPrompt = 'Selam!';
  }

  // Kullanıcı sorusunu max 600 karaktere kırp (aşırı uzun spamleri token yakmasın diye engeller)
  if (cleanPrompt.length > 600) {
    cleanPrompt = cleanPrompt.substring(0, 600) + '...';
  }

  // 3. Kullanıcıya özel izole hafıza parçasını oluştur (~15-20 token)
  let userContextSnippet = '';
  if (user && user.id) {
    try {
      userContextSnippet = await buildUserAiPromptSnippet(guildId, user, guildOwnerId);
    } catch {}
  }

  // 4. Mesaj dizisini oluştur (Kompakt ve token tasarruflu)
  const baseSystemPrompt = (aiSettings.systemPrompt || DEFAULT_AI_PROMPT).trim();
  const finalSystemPrompt = userContextSnippet
    ? `${baseSystemPrompt}\n\n${userContextSnippet}`
    : baseSystemPrompt;

  const messages = [
    { role: 'system', content: finalSystemPrompt },
  ];

  // Yanıtlanan (reply) bir mesaj varsa, model uyumluluğu için bağlam olarak kullanıcı mesajının başına ekle
  let finalPrompt = cleanPrompt;
  if (referencedText && typeof referencedText === 'string') {
    const cleanRef = referencedText.replace(/<@!?\d+>/g, '').trim().substring(0, 180);
    if (cleanRef) {
      finalPrompt = `[Yanıtlanan Mesaj: "${cleanRef}"]\n${cleanPrompt}`;
    }
  }

  // Kullanıcı mesajını ekle
  const userName = user?.displayName || user?.username || 'Kullanıcı';
  messages.push({
    role: 'user',
    content: `${userName}: ${finalPrompt}`,
  });

  const model = aiSettings.model || 'gemini/gemini-3.5-flash-lite';
  const maxTokens = Math.max(50, Math.min(800, aiSettings.maxTokens || 300));

  // Kullanıcının yetkisi yoksa fonksiyon araçlarını boşuna gönderme (Token tasarrufu ve model kafa karışıklığını önler)
  let canUseTools = false;
  if (member && member.permissions && PermissionsBitField) {
    try {
      canUseTools =
        member.permissions.has(PermissionsBitField.Flags.Administrator) ||
        member.permissions.has(PermissionsBitField.Flags.ManageGuild) ||
        member.permissions.has(PermissionsBitField.Flags.ManageRoles) ||
        member.permissions.has(PermissionsBitField.Flags.ModerateMembers) ||
        member.permissions.has(PermissionsBitField.Flags.KickMembers) ||
        member.permissions.has(PermissionsBitField.Flags.BanMembers) ||
        member.permissions.has(PermissionsBitField.Flags.ManageMessages);
    } catch {}
  }

  const requestPayload = {
    model,
    messages,
    max_tokens: maxTokens,
    temperature: 0.85,
    stream: false,
  };

  if (canUseTools) {
    requestPayload.tools = AI_ADMIN_TOOLS;
    requestPayload.tool_choice = 'auto';
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000); // 12 sn zaman aşımı

    const response = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(requestPayload),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text();
      logger.error('AI_ERROR', `9Router status ${response.status}: ${errText}`);
      return {
        success: false,
        error: `Yapay zeka motoru yanıt veremedi (${response.status}).`,
      };
    }

    const rawText = await response.text();
    let data = null;
    let choice = null;

    try {
      data = JSON.parse(rawText);
      choice = data?.choices?.[0]?.message;
    } catch {
      // 9Router SSE streaming yanıtı dönerse güvenli fallback
      const lines = rawText.split('\n');
      let combined = '';
      for (const l of lines) {
        if (l.startsWith('data: ') && !l.includes('[DONE]')) {
          try {
            const chunk = JSON.parse(l.replace('data: ', ''));
            combined += chunk.choices?.[0]?.delta?.content || '';
          } catch {}
        }
      }
      choice = { content: combined };
    }

    // 1. Tool / Fonksiyon çağrısı var mı? (Admin eylemi)
    if (choice?.tool_calls && Array.isArray(choice.tool_calls) && choice.tool_calls.length > 0) {
      if (user && user.id) {
        recordUserAiInteraction(guildId, user, cleanPrompt, '[Yetkili Eylemi Tetiklendi]', guildOwnerId).catch(() => {});
      }
      return {
        success: true,
        toolCalls: choice.tool_calls,
        model,
      };
    }

    let replyContent = choice?.content || '';

    // 9Router dahili sistem sızıntılarını (ponytail, noop, mashing) temizle
    replyContent = replyContent
      .replace(/`?ponytail:[^`\n]*`?/gi, '')
      .replace(/Keyboard mashing detected\.?/gi, '')
      .trim();

    // Robotik/mekanik "işlem talebi belirtilmedi" kalıplarını doğal sohbete dönüştür
    if (/kullanıcısına yönelik herhangi bir işlem talebi belirtilmedi|belirtilmemiş işlemler gerçekleştirilemez/i.test(replyContent)) {
      replyContent = 'Efendim kankam, buradayım! Bir şey mi dicektin?';
    }

    if (!replyContent) {
      replyContent = 'Klavyenin üstüne mi oturdun kanka naptın öyle ahaha, hiçbir şey anlamadım!';
    }

    // Asenkron olarak kullanıcının hafıza ve etkileşim kaydını güncelle (bot yanıtını geciktirmez)
    if (user && user.id) {
      recordUserAiInteraction(guildId, user, cleanPrompt, replyContent, guildOwnerId).catch(() => {});
    }

    return {
      success: true,
      text: replyContent,
      tokensUsed: data?.usage?.total_tokens || null,
      model,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { success: false, error: 'Yapay zeka servisi zaman aşımına uğradı (12s).' };
    }
    logger.error('AI_ERROR', `İstek hatası: ${err.message}`);
    return { success: false, error: `Bağlantı hatası: ${err.message}` };
  }
}

/**
 * Live test function for the web dashboard playground.
 */
async function testAiPrompt({ model, systemPrompt, prompt, maxTokens = 300 }) {
  if (AI_ASSISTANT_GLOBALLY_DISABLED) {
    return { success: false, disabled: true, latencyMs: 0, error: AI_DISABLED_MESSAGE };
  }

  const startTime = Date.now();
  const targetModel = model || 'gemini/gemini-3.5-flash-lite';
  const targetPrompt = prompt || 'Merhaba Midnight Bot!';

  const messages = [
    { role: 'system', content: (systemPrompt || DEFAULT_AI_PROMPT).trim() },
    { role: 'user', content: targetPrompt },
  ];

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: targetModel,
        messages,
        max_tokens: Math.min(600, Number(maxTokens) || 300),
        temperature: 0.7,
        stream: false,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        latencyMs,
        error: errData?.error?.message || `HTTP ${response.status}`,
      };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content || 'Yanıt alınamadı.';

    return {
      success: true,
      latencyMs,
      reply: content.trim(),
      usage: data?.usage || null,
      model: targetModel,
    };
  } catch (err) {
    const latencyMs = Date.now() - startTime;
    return {
      success: false,
      latencyMs,
      error: err.message,
    };
  }
}

module.exports = {
  generateAiReply,
  testAiPrompt,
  AVAILABLE_MODELS,
  AI_BASE_URL,
  AI_ASSISTANT_GLOBALLY_DISABLED,
  AI_DISABLED_MESSAGE,
};
