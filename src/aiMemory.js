const logger = require('./logger');
const { getUserAiMemory, saveUserAiMemory } = require('./db');

// Sentiment ve niyet belirleme regex desenleri (0 Token harcar, anında çalışır)
const FLIRT_PATTERN = /\b(seviyorum|aşığım|asigim|sevgilim|evlenelim|evlen|canım|canim|aşkım|askim|tatlısın|tatlisin|güzelim|guzelim|bebeğim|bebegim|birtanem|prensesim|yakışıklım|yavrum|düştüm|düstüm|kalbim|öpüyorum|opuyorum)\b/i;
const TOXIC_PATTERN = /\b(oç|oc|orospu|piç|pic|amk|aq|sikik|yarrak|yarak|yavşak|yavsak|salak|mal|aptal|gerizekalı|gerizekali|defol|köpek|kopek|ananı|anani|bacını|bacini|sikerim|sikeyim)\b/i;
const FRIENDLY_PATTERN = /\b(kanka|kankam|bro|reis|hocam|kral|babuş|haha|hahaha|eyvallah|adamsın|adamsin|helal|cansın|cansin)\b/i;
const APOLOGY_PATTERN = /\b(özür|ozur|kusura bakma|affet|şaka yaptım|saka yaptim|pardon|barışalım|barisalim)\b/i;

const RELATIONSHIP_CONFIGS = {
  patron: {
    label: '👑 Patron & Yaratıcı',
    notes: 'Patronun/yaratıcın. İki samimi kankasınız, kasmadan "iyidir reis", "hoşgeldin kral" gibi doğal ve abartısız konuş.',
  },
  flirt: {
    label: '💖 Flörtöz & Cilveli',
    notes: 'Sana yürüyen biri. Tiyatrocu gibi yapışmadan, hafif tiye alarak ve hazırcevap şekilde takıl ("yavaş gel ciğerimi söktün", "ne bu hız").',
  },
  toxic: {
    label: '⚡ Toksik / Düşman',
    notes: 'Kaba veya küfürlü konuşan biri. Asla altta kalma, sokak ağzıyla ve laf sokarak sertçe haddini bildir.',
  },
  kanka: {
    label: '🤝 Kanka & Geyikçi',
    notes: 'Samimi bir Discord arkadaşı. Rahat, kafa dengi ve doğal bir dille konuş.',
  },
  neutral: {
    label: '👤 Normal Üye',
    notes: 'Standart bir üye. Samimi, net ve kasmayan bir dille cevap ver.',
  },
};

/**
 * Kullanıcının bot yaratıcısı veya patron olup olmadığını kontrol eder.
 */
function isUserPatron(user, guildOwnerId = null) {
  if (!user) return false;
  const username = (user.username || '').toLowerCase();
  const displayName = (user.displayName || '').toLowerCase();
  const tag = (user.tag || '').toLowerCase();

  // MrCaniwes / Caniwes yaratıcı ismi kontrolü
  if (
    username.includes('caniwes') ||
    displayName.includes('caniwes') ||
    tag.includes('caniwes')
  ) {
    return true;
  }

  return false;
}

/**
 * Kullanıcıya özel, tamamen izole edilmiş AI hafıza prompt parçasını üretir.
 * Yalnızca bu kullanıcının ID'sine ait veriyi çeker ve 15-20 token tutar.
 */
async function buildUserAiPromptSnippet(guildId, user, guildOwnerId = null) {
  if (!guildId || !user || !user.id) return '';

  const isPatron = isUserPatron(user, guildOwnerId);
  const username = user.displayName || user.username || 'Kullanıcı';

  let mem = null;
  try {
    mem = await getUserAiMemory(guildId, user.id);
  } catch (err) {
    logger.warn('AI_MEMORY', `Hafıza okuma hatası (${user.id}): ${err.message}`);
  }

  let relationship = mem?.relationship || (isPatron ? 'patron' : 'neutral');
  let personalityNotes = mem?.personalityNotes || RELATIONSHIP_CONFIGS[relationship]?.notes || '';

  // Eğer patron ise daima patron rolü ve notu korunsun
  if (isPatron) {
    relationship = 'patron';
    personalityNotes = RELATIONSHIP_CONFIGS.patron.notes;
  }

  const roleInfo = RELATIONSHIP_CONFIGS[relationship] || RELATIONSHIP_CONFIGS.neutral;

  // Ultra-kompakt ve kullanıcı ID'sine kesin kilitli hafıza bağlamı
  return `[ŞU ANKİ MUHATAP KİMLİĞİ - YALNIZCA BU KİŞİYE ÖZEL]
ID: ${user.id} (@${username})
İlişki: ${roleInfo.label}
Hafıza Notu: ${personalityNotes}
(DİKKAT: Bu bilgiler ve tavır YALNIZCA bu kullanıcı için geçerlidir. Diğer kullanıcılardan tamamen bağımsızdır.)`;
}

/**
 * Kullanıcı mesajına ve tavrına göre hafızayı asenkron olarak günceller.
 * 0ms bekleme yapar, botun cevabını ASLA geciktirmez.
 */
async function recordUserAiInteraction(guildId, user, userPrompt, botReply, guildOwnerId = null) {
  if (!guildId || !user || !user.id) return;

  const isPatron = isUserPatron(user, guildOwnerId);
  const username = user.displayName || user.username || user.tag || '';
  const cleanPrompt = (userPrompt || '').trim();

  try {
    let existing = await getUserAiMemory(guildId, user.id);
    let currentRel = existing?.relationship || (isPatron ? 'patron' : 'neutral');
    let currentNotes = existing?.personalityNotes || '';

    // Patron ise ilişki asla değişmez
    if (isPatron) {
      currentRel = 'patron';
      currentNotes = RELATIONSHIP_CONFIGS.patron.notes;
    } else {
      // Tavır analizi (Kullanıcının yazdığı mesaja göre)
      if (APOLOGY_PATTERN.test(cleanPrompt) && currentRel === 'toxic') {
        currentRel = 'neutral';
        currentNotes = 'Özür diledi, arayı yumuşatmaya çalışıyor. Biraz sakinleş.';
      } else if (TOXIC_PATTERN.test(cleanPrompt)) {
        currentRel = 'toxic';
        currentNotes = RELATIONSHIP_CONFIGS.toxic.notes;
      } else if (FLIRT_PATTERN.test(cleanPrompt)) {
        currentRel = 'flirt';
        currentNotes = RELATIONSHIP_CONFIGS.flirt.notes;
      } else if (FRIENDLY_PATTERN.test(cleanPrompt) && currentRel !== 'flirt') {
        currentRel = 'kanka';
        currentNotes = RELATIONSHIP_CONFIGS.kanka.notes;
      } else if (!currentNotes) {
        currentNotes = RELATIONSHIP_CONFIGS[currentRel]?.notes || RELATIONSHIP_CONFIGS.neutral.notes;
      }
    }

    const snippet = cleanPrompt.length > 80 ? cleanPrompt.substring(0, 80) + '...' : cleanPrompt;

    await saveUserAiMemory(guildId, user.id, {
      username,
      relationship: currentRel,
      personalityNotes: currentNotes,
      lastMessageSnippet: snippet,
      interactionCount: (existing?.interactionCount || 0) + 1,
    });
  } catch (err) {
    logger.warn('AI_MEMORY', `Hafıza güncellenirken hata (${user.id}): ${err.message}`);
  }
}

module.exports = {
  buildUserAiPromptSnippet,
  recordUserAiInteraction,
  RELATIONSHIP_CONFIGS,
  isUserPatron,
};
