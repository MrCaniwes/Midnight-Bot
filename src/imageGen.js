const logger = require('./logger');

const AI_BASE_URL = process.env.AI_BASE_URL || 'https://9router.mrcaniwes.store/v1';
const AI_API_KEY = process.env.AI_API_KEY || '';

const STYLE_PROMPTS = {
  anime: 'anime art style, vibrant colors, expressive details, high quality anime illustration',
  gercekci: 'ultra realistic photograph, 8k resolution, raw photo, natural lighting, highly detailed textures',
  siberpunk: 'cyberpunk aesthetic, dark futuristic city, neon glow, holographic reflections, moody cinematic lighting',
  fantastik: 'epic fantasy art, magical aura, ethereal glowing atmosphere, mythical concept art',
  dijital: '3D digital render, octane render style, smooth lighting, trending on ArtStation',
  serbest: 'highly detailed, artistic, masterpiece composition',
};

const ASPECT_RATIOS = {
  kare: { width: 1024, height: 1024, label: '1:1 Kare' },
  yatay: { width: 1280, height: 720, label: '16:9 Yatay' },
  dikey: { width: 720, height: 1280, label: '9:16 Dikey' },
};

/**
 * Translates and enriches a Turkish prompt into an English generation prompt.
 * Uses only ~15 tokens on Gemini Flash Lite so images actually draw what the user requested
 * instead of drawing weird things due to Turkish words.
 */
async function enhanceImagePrompt(userPrompt, style = 'serbest') {
  if (!userPrompt || !userPrompt.trim()) return 'beautiful scenic landscape, clouds and blue sky';

  const styleText = STYLE_PROMPTS[style] || STYLE_PROMPTS.serbest;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const response = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gemini/gemini-3.5-flash-lite',
        messages: [
          {
            role: 'system',
            content: 'You are an image prompt translator. Translate the Turkish user request into a high quality English text-to-image prompt. Output ONLY the English prompt string, without quotes or explanations. Keep it under 25 words.',
          },
          {
            role: 'user',
            content: userPrompt,
          },
        ],
        max_tokens: 40,
        temperature: 0.5,
        stream: false,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (response.ok) {
      const data = await response.json();
      const translated = data?.choices?.[0]?.message?.content?.trim();
      if (translated) {
        return `${translated}, ${styleText}`;
      }
    }
  } catch (err) {
    logger.warn('IMAGE_AI', `Prompt çevirisi atlandı (${err.message})`);
  }

  // Fallback
  return `${userPrompt.trim()}, ${styleText}`;
}

/**
 * Generates an image buffer from Pollinations API.
 */
async function generateImage({ prompt, style = 'serbest', ratio = 'kare', seed = null }) {
  const chosenRatio = ASPECT_RATIOS[ratio] || ASPECT_RATIOS.kare;
  const imageSeed = seed || Math.floor(Math.random() * 10000000);

  // 1. Türkçe istemi İngilizceye çevir (böylece oda yerine gerçek manzara çizer!)
  const finalPrompt = await enhanceImagePrompt(prompt, style);

  // 2. Pollinations URL'i oluştur (ücretsiz endpoint)
  const encodedPrompt = encodeURIComponent(finalPrompt);
  const imageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${chosenRatio.width}&height=${chosenRatio.height}&seed=${imageSeed}&nologo=true`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35000);

    const response = await fetch(imageUrl, {
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (response.status === 402) {
      return {
        success: false,
        error: 'Ücretsiz görsel motoru çok hızlı istek atıldığı için soğuma moduna girdi. Lütfen 30 saniye bekleyip tekrar dene!',
      };
    }

    if (!response.ok) {
      throw new Error(`Görsel servisi HTTP ${response.status} hatası verdi.`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    return {
      success: true,
      buffer,
      imageUrl,
      seed: imageSeed,
      enhancedPrompt: finalPrompt,
      ratio: chosenRatio.label,
    };
  } catch (err) {
    logger.error('IMAGE_GEN', `Resim üretilemedi: ${err.message}`);
    return {
      success: false,
      error: err.name === 'AbortError' ? 'Görsel üretimi zaman aşımına uğradı.' : err.message,
    };
  }
}

/**
 * Detects if a conversational message is an image generation request
 * and cleanly extracts the ENTIRE user prompt.
 */
function extractImageRequest(text) {
  if (!text) return null;
  let clean = text
    .replace(/<@!?\d+>/g, '')
    .replace(/^(?:hey\s+|bot\s+|midnight\s+|vexora\s+)/i, '')
    .trim();

  // 1. Resim çizme niyeti var mı?
  const hasImageIntent = /(?:[çc]iz(?:er\s*misin|sene)?|resm(?:i|ini)?\s*(?:yap|çiz)|resmet|g[öo]rsel(?:i|ini)?\s*(?:üret|çiz|yap))/i.test(clean);
  if (!hasImageIntent) return null;

  // 2. Tetikleyici kalıpları cümleden temizle ve asıl tarifi bırak
  let prompt = clean
    .replace(/\b(?:bana|lütfen|bize)\b/gi, '')
    .replace(/(?:[çc]iz(?:er\s*misin|sene)?|resm(?:i|ini)?\s*(?:yap(?:ar\s*m[ıi]s[ıi]n)?|[çc]iz(?:er\s*misin)?)|resmet|g[öo]rsel(?:i|ini)?\s*(?:[üu]ret|[çc]iz|yap))/gi, '')
    .replace(/^(?:çiz|resim|görsel)\s*:\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return prompt.length > 2 ? prompt : 'güzel bir doğa manzarası ve bulutlar';
}

module.exports = {
  generateImage,
  enhanceImagePrompt,
  extractImageRequest,
  STYLE_PROMPTS,
  ASPECT_RATIOS,
};
