import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';

const BOT_API_URL = process.env.BOT_API_URL || 'http://bot:4000';
const fallbackStore = globalThis.__economy_store || (globalThis.__economy_store = new Map());

const DEFAULT_JOBS = [
  { id: 'koylu', isim: 'Köylü', aciklama: 'Yeni başladın ama çok çalışkansın. Maaşına %5 bonus sağlar.', fiyat: 1000, bonusYuzdesi: 5, emoji: '🌾' },
  { id: 'torbaci', isim: 'Torbacı', aciklama: 'Sokakların karanlık yüzü... Riski büyük, parası tatlı. Maaşına %8 bonus sağlar.', fiyat: 2000, bonusYuzdesi: 8, emoji: '🕶️' },
  { id: 'garson', isim: 'Garson', aciklama: 'Bahşişlerle geçinmeye başladın. Maaşına %10 bonus sağlar.', fiyat: 3000, bonusYuzdesi: 10, emoji: '☕' },
  { id: 'kurye', isim: 'Kurye', aciklama: 'Paketleri yetiştirirken paranı da katlarsın. Maaşına %15 bonus sağlar.', fiyat: 7500, bonusYuzdesi: 15, emoji: '🛵' },
  { id: 'yazilimci', isim: 'Yazılımcı', aciklama: 'Kod yazmak altın madenidir. Maaşına %25 bonus sağlar.', fiyat: 15000, bonusYuzdesi: 25, emoji: '💻' },
  { id: 'doktor', isim: 'Doktor', aciklama: 'İnsanlara şifa, sana para. Maaşına %40 bonus sağlar.', fiyat: 35000, bonusYuzdesi: 40, emoji: '🩺' },
  { id: 'pilot', isim: 'Pilot', aciklama: 'Gökyüzünde para kazanırsın. Maaşına %60 bonus sağlar.', fiyat: 75000, bonusYuzdesi: 60, emoji: '✈️' },
  { id: 'mimar', isim: 'Mimar', aciklama: 'Şehirleri sen inşa edersin. Maaşına %80 bonus sağlar.', fiyat: 150000, bonusYuzdesi: 80, emoji: '📐' },
  { id: 'ceo', isim: 'CEO', aciklama: 'Dev bir markanın yüzüsün. Maaşına %120 bonus sağlar.', fiyat: 350000, bonusYuzdesi: 120, emoji: '👔' },
  { id: 'sirket_sahibi', isim: 'Şirket Sahibi', aciklama: 'Patron sensin! Paraya para demezsin. Maaşına %200 bonus sağlar.', fiyat: 800000, bonusYuzdesi: 200, emoji: '👑' }
];

const DEFAULT_RINGS = [
  { id: 'gumus_yuzuk', isim: 'Gümüş Yüzük', aciklama: 'Sade bir teklif yüzüğü. Evliyken sana ve eşine +%5 Yüzük Bonusu sağlar.', fiyat: 5000, bonusYuzdesi: 5, emoji: '💍' },
  { id: 'altin_yuzuk', isim: 'Altın Yüzük', aciklama: 'Parlak ve değerli bir yüzük. Evliyken sana ve eşine +%10 Yüzük Bonusu sağlar.', fiyat: 20000, bonusYuzdesi: 10, emoji: '✨' },
  { id: 'zumrut_yuzuk', isim: 'Zümrüt Yüzük', aciklama: 'Büyüleyici yeşil bir mücevher. Evliyken sana ve eşine +%15 Yüzük Bonusu sağlar.', fiyat: 50000, bonusYuzdesi: 15, emoji: '💚' },
  { id: 'yakut_yuzuk', isim: 'Yakut Yüzük', aciklama: 'Kan kırmızısı tutkulu bir yüzük. Evliyken sana ve eşine +%25 Yüzük Bonusu sağlar.', fiyat: 150000, bonusYuzdesi: 25, emoji: '❤️' },
  { id: 'pembe_elmas', isim: 'Pembe Elmas Yüzük', aciklama: 'Milyarderlerin seçimi! Evliyken sana ve eşine tam +%40 Yüzük Bonusu sağlar.', fiyat: 400000, bonusYuzdesi: 40, emoji: '💎' }
];

const DEFAULT_INVESTMENTS = [
  { id: 'otomat', isim: 'Kahve Otomatı', aciklama: 'Okul koridoruna koyarsın. Saatte 50 🪙 pasif gelir getirir.', fiyat: 10000, saatlikGelir: 50, riskOrani: 0.05, riskMesaji: 'Kahve otomatını serseriler kırmış ve içindeki bütün bozuklukları çalmışlar!' },
  { id: 'kripto_rig', isim: 'Kripto Madenciliği', aciklama: '7/24 çalışır. Saatte 200 🪙 pasif gelir getirir.', fiyat: 35000, saatlikGelir: 200, riskOrani: 0.20, riskMesaji: 'Kaçak elektrikten dolayı polis baskını yedin! Rüşvet vererek rigleri zor kurtardın ama hasılat gitti.' },
  { id: 'kiralik_daire', isim: 'Kiralık Daire', aciklama: 'Kiracıdan her saat başı düzenli 800 🪙 pasif gelir getirir.', fiyat: 120000, saatlikGelir: 800, riskOrani: 0.10, riskMesaji: 'Kiracı kirayı ödemeden kaçtı, üstelik evi de harabeye çevirmiş. Tadilat masrafları yüzünden kâr edemedin!' },
  { id: 'avm', isim: 'Alışveriş Merkezi', aciklama: 'Şehrin en işlek yeri! Saatte 3.000 🪙 devasa pasif gelir getirir.', fiyat: 400000, saatlikGelir: 3000, riskOrani: 0.05, riskMesaji: 'AVM\'de asılsız yangın alarmı çaldı, bütün gün dükkanlar kepenk kapattı ve hasılat yapılamadı.' },
  { id: 'fabrika', isim: 'Otomotiv Fabrikası', aciklama: 'Dev seri üretim tesisi. Saatte 12.000 🪙 pasif gelir getirir.', fiyat: 1500000, saatlikGelir: 12000, riskOrani: 0.08, riskMesaji: 'Fabrikada işçiler greve gitti ve montaj bantları saatlerce durdu!' },
  { id: 'luks_otel', isim: '5 Yıldızlı Lüks Otel', aciklama: 'Zenginlerin uğrak noktası. Saatte 45.000 🪙 pasif gelir getirir.', fiyat: 5000000, saatlikGelir: 45000, riskOrani: 0.06, riskMesaji: 'Otel mutfağında gıda zehirlenmesi skandalı patlak verdi, müşteri tazminatları kasayı boşalttı!' },
  { id: 'ozel_banka', isim: 'Özel Yatırım Bankası', aciklama: 'Parayı parayla kazanan finans devi. Saatte 150.000 🪙 pasif gelir getirir.', fiyat: 15000000, saatlikGelir: 150000, riskOrani: 0.05, riskMesaji: 'Borsa manipülasyonu iddiasıyla BDDK denetimi geldi, devasa idari ceza kesildi!' },
  { id: 'uzay_sirketi', isim: 'Uzay Madenciliği', aciklama: 'Asteroitlerden değerli maden çıkaran uzay ajansı. Saatte 600.000 🪙 kazandırır.', fiyat: 50000000, saatlikGelir: 600000, riskOrani: 0.04, riskMesaji: 'Maden taşıyan kargo mekiği atmosferde yandı ve değerli göktaşları kül oldu!' }
];

const DEFAULT_CHARMS = [
  { id: 'yonca_tilsimi', isim: 'Dört Yapraklı Yonca', aciklama: '1 saat boyunca kader havuzuna geçici +3 Şans Puanı (+%6 Şans) ekler.', fiyat: 35000, sureSaat: 1, tur: 'sans', puan: 3, emoji: '🍀' },
  { id: 'nazar_boncugu', isim: 'Nazar Boncuğu', aciklama: '24 saat boyunca üzerine atılan tüm kara büyü ve lanetleri tamamen engeller.', fiyat: 60000, sureSaat: 24, tur: 'koruma', emoji: '🧿' },
  { id: 'bereket_tilsimi', isim: 'Bereket Tılsımı', aciklama: '2 saat boyunca !çalış maaşına ve !topla işletme hasılatına ekstra +%25 kazanç sağlar.', fiyat: 85000, sureSaat: 2, tur: 'gelir', bonusYuzde: 25, emoji: '💰' },
  { id: 'yansima_aynasi', isim: 'Yansıma Aynası', aciklama: '12 saat boyunca sana lanet okuyan kişinin büyüsünü doğrudan kendisine geri yansıtır!', fiyat: 100000, sureSaat: 12, tur: 'yansima', emoji: '🪞' }
];

const DEFAULT_GAMES = [
  {
    id: 'yazitura',
    builtIn: true,
    enabled: true,
    isim: 'Yazı Tura',
    emoji: '🪙',
    command: '/yazitura',
    gameType: 'BUILTIN_COINFLIP',
    aciklama: 'Yazı tura atarak paranızı katlamayı deneyin.',
    minBet: 10,
    maxBet: 0,
    winChance: 50,
    multiplier: 2,
    cooldownSeconds: 0,
  },
  {
    id: 'blackjack',
    builtIn: true,
    enabled: true,
    isim: 'Blackjack 21',
    emoji: '🃏',
    command: '/blackjack',
    gameType: 'BUILTIN_BLACKJACK',
    aciklama: 'Krupiyere karşı 21 oynayarak paranızı katlayın.',
    minBet: 10,
    maxBet: 0,
    multiplier: 2,
    blackjackMultiplier: 2.5,
    cooldownSeconds: 0,
  },
  {
    id: 'mayintarlasi',
    builtIn: true,
    enabled: true,
    isim: 'Mayın Tarlası',
    emoji: '💣',
    command: '/mayintarlasi',
    gameType: 'BUILTIN_MINES',
    aciklama: 'Elmasları toplayıp mayınlara basmadan paranızı katlayın.',
    minBet: 10,
    maxBet: 0,
    houseEdge: 0.95,
    minMines: 1,
    maxMines: 14,
    cooldownSeconds: 0,
  },
];

function mergeDefaultGames(rawGames) {
  const list = Array.isArray(rawGames) ? rawGames : [];
  const builtIns = DEFAULT_GAMES.map((def) => {
    const saved = list.find((g) => g && g.id === def.id);
    return saved ? { ...def, ...saved, builtIn: true } : { ...def };
  });
  const customGames = list.filter(
    (g) => g && g.builtIn === false && !DEFAULT_GAMES.some((d) => d.id === g.id)
  );
  return [...builtIns, ...customGames];
}

const defaultSettings = (guildId) => ({
  id: guildId,
  enabled: true,
  currencyName: 'Midnight Coin',
  currencyEmoji: '🪙',
  startBalance: 1000,
  dailyAmount: 1000,
  dailyCooldownHours: 24,
  workCooldownMinutes: 10,
  workMin: 250,
  workMax: 750,
  maxGambleBet: 100000,
  jobs: DEFAULT_JOBS,
  rings: DEFAULT_RINGS,
  investments: DEFAULT_INVESTMENTS,
  roles: [],
  charms: DEFAULT_CHARMS,
  games: DEFAULT_GAMES.map((g) => ({ ...g })),
});

export async function GET(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' }, { status: 401 });
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  // 1. Bot API'den çek
  try {
    const botRes = await fetch(`${BOT_API_URL}/api/economy?guildId=${guildId}`, {
      headers: botApiHeaders(), cache: 'no-store',
    });
    if (botRes.ok) {
      const botData = await botRes.json();
      if (botData.settings) {
        fallbackStore.set(guildId, botData.settings);
        return NextResponse.json({
          settings: botData.settings,
          leaderboard: botData.leaderboard || [],
        });
      }
    }
  } catch (botErr) {
    console.warn('[Web API] Bota ulaşılamadı (economy), veritabanı kontrol ediliyor:', botErr.message);
  }

  // 2. Prisma / Fallback Store
  try {
    let settings = null;
    try {
      settings = await prisma.economySettings.findUnique({ where: { id: guildId } });
    } catch (e) {}

    if (!settings && fallbackStore.has(guildId)) {
      settings = fallbackStore.get(guildId);
    }

    if (!settings) {
      settings = defaultSettings(guildId);
    } else {
      settings = { ...defaultSettings(guildId), ...settings, games: mergeDefaultGames(settings.games) };
    }

    return NextResponse.json({ settings, leaderboard: [] });
  } catch (err) {
    return NextResponse.json({ settings: defaultSettings(guildId), leaderboard: [] });
  }
}

export async function POST(request, { params }) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim. Lütfen Discord ile giriş yapın.' }, { status: 401 });
  }

  const guildId = params.id;
  if (!guildId) {
    return NextResponse.json({ error: 'guildId eksik' }, { status: 400 });
  }

  try {
    const body = await request.json();
    const current = (await prisma.economySettings.findUnique({ where: { id: guildId } }).catch(() => null)) || defaultSettings(guildId);

    const settings = {
      ...current,
      ...body,
      id: guildId,
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
      currencyName: body.currencyName || 'Midnight Coin',
      currencyEmoji: body.currencyEmoji || '🪙',
      startBalance: Number(body.startBalance) || 1000,
      dailyAmount: Number(body.dailyAmount) || 1000,
      dailyCooldownHours: Number(body.dailyCooldownHours) || 24,
      workCooldownMinutes: Number(body.workCooldownMinutes) || 10,
      workMin: Number(body.workMin) || 250,
      workMax: Number(body.workMax) || 750,
      maxGambleBet: Number(body.maxGambleBet) || 100000,
      jobs: Array.isArray(body.jobs) ? body.jobs : current.jobs,
      rings: Array.isArray(body.rings) ? body.rings : current.rings,
      investments: Array.isArray(body.investments) ? body.investments : current.investments,
      roles: Array.isArray(body.roles) ? body.roles : current.roles,
      charms: Array.isArray(body.charms) ? body.charms : current.charms,
      games: Array.isArray(body.games) ? mergeDefaultGames(body.games) : mergeDefaultGames(current.games),
    };

    // 1. Prisma Kaydet
    try {
      await prisma.economySettings.upsert({
        where: { id: guildId },
        update: settings,
        create: settings,
      });
    } catch (prismaErr) {
      console.warn('[Web API] Prisma Economy kaydı başarısız, belleğe yazılıyor:', prismaErr.message);
    }

    fallbackStore.set(guildId, settings);

    // 2. Bot API Bildir
    let botNotified = false;
    try {
      const botRes = await fetch(`${BOT_API_URL}/api/economy`, {
        method: 'POST',
        headers: botApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ guildId, settings }),
      });
      if (botRes.ok) botNotified = true;
    } catch (e) {
      console.warn('[Web API] Bot API economy senkronizasyon hatası:', e.message);
    }

    return NextResponse.json({
      success: true,
      botNotified,
      settings,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
