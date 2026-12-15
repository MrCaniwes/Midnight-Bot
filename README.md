<div align="center">

<img src="web/public/logo.svg" alt="Midnight Bot Logo" width="76" height="76" />

# Midnight Bot

**Yeni Nesil Discord Yönetim, Yapay Zeka, Ekonomi & Müzik Botu + Modern Web Paneli**

[![Node.js](https://img.shields.io/badge/Node.js-20+-18181b?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14-18181b?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Discord.js](https://img.shields.io/badge/Discord.js-v14-18181b?style=for-the-badge&logo=discord&logoColor=white)](https://discord.js.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-18181b?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-18181b?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Destek Sunucusu](https://img.shields.io/badge/Destek%20Sunucusu-Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/jgD83WChw)

<br />

![Midnight Bot Ana Sayfa](docs/screenshots/landing.png)

</div>

---

## Nedir?

**Midnight Bot**; Discord sunucularınızı karmaşık komutlarla değil, tek bir **Carbon Dark** temalı modern web panelinden yönetmenizi sağlayan tam kapsamlı, açık kaynaklı bir Discord bot ve dashboard altyapısıdır.

Yapay zeka destekli sunucu mimarından (AI Server Builder), BDFD tarzı script destekli sunucuya özel slash komut ve değişken veritabanından, sunucu yedekleme ve şablon marketplace'inden, çift modlu Captcha (PNG + Cloudflare Turnstile) güvenliğine, özelleştirilebilir bahis oyunlu ekonomiden canlı yayın bildirimlerine (Kick, Twitch, YouTube, TikTok) ve gerçek zamanlı Web Music Player'a kadar **23'ten fazla modülü** tek bir çatı altında sunar.

---

## Öne Çıkan Özellikler

### Yönetim & Topluluk
- **Genel Bakış, Analytics & Canlı İstatistikler:** Sunucu özeti, günlük mesaj/üye büyüme grafikleri, bot yetki kontrolü, modül entegrasyon durumu ve tamamen mobil uyumlu (responsive) panel.
- **Sunucuya Özel Bot Profili:** Discord Per-Guild Member Profile ile her sunucu için ayrı bot adı ve avatarı (canlı önizlemeli).
- **Emoji & Sticker Yöneticisi:** Web panelinden veya `/emoji`, `/sticker` slash komutlarıyla sunucuya özel emoji ve sticker yükleme, arama ve yönetme.
- **Otorol & Kayıt Sistemi:** Yeni üyelere otomatik rol, cinsiyet/yaş tabanlı kayıt ve karşılama akışı.
- **Buton Rol, Emoji Rol (Reaction Roles) & Klan Tag Sistemi:** Tek tıkla buton veya emoji tepkisiyle rol alma/bırakma panelleri ve kullanıcı adına göre otomatik klan rolü.
- **Davet Takip (Invite Tracker):** Sahte hesap filtreli davet sayacı ve liderlik tablosu.
- **Doğum Günü & Özel Gün Takvimi:** `/dogumgunu` komutu ve web paneliyle otomatik kutlama duyurusu, 24 saatlik doğum günü rolü ve hediye coin.

### Güvenlik & Moderasyon
- **Captcha Doğrulama Sistemi (Çift Modlu):** Yeni üyeler için kanal/DM üzerinden görsel (PNG) kod doğrulaması veya web üzerinden Discord OAuth2 + **Cloudflare Turnstile** ("Ben robot değilim") doğrulaması (`/verify/[guildId]`), otomatik rol atama ve süreli bildirim temizleme.
- **Anti-Raid & Koruma:** Kanal/rol silme koruması, spam ve toplu giriş engelleme.
- **Uyarı & Sicil Sistemi + Toplu Silme:** `/uyar`, `/sicil` ile eşik bazlı otomatik ceza kademeleri (Timeout/Jail) ve `/sil` ile filtreli toplu mesaj silme (1–100).
- **Güvenlik & Mod-Log:** Mesaj silme/düzenleme, rol, kanal, yasaklama ve ses hareketlerini detaylı loglama.
- **Destek (Ticket) Sistemi:** Çoklu kategori, özel karşılama mesajı ve transcript destekli talep sistemi.

### Sohbet, Medya & Otomasyon
- **Özel Slash Komutlar, Olay Tetikleyicileri & BDFD Script Motoru:** Sunucuya özel `/komut`, mesaj öneki (`!abone @üye`) veya Üye Katıldı/Ayrıldı olayları tanımlama; güvenli **BDFD benzeri (`$title[...]`, `$random[...]`, `$if[...]`, `$giveRole[...]`, `$thumbnail[$authorAvatar/$targetAvatar]`)** script editörü ve izole sunucu/kullanıcı **Değişken Veritabanı** (`$getUserVar`, `$addUserVar`, `$topUserVar`, `$getServerVar`).
- **Sadece Medya Kanalları:** Belirli kanallarda yalnızca resim, yalnızca video veya resim+video paylaşımına izin verme, otomatik thread ve tepki ekleme.
- **Özel Ses Odaları (Join-to-Create):** Tek tıkla geçici ses odası oluşturma ve oda yönetimi.
- **Zamanlanmış Mesajlar & Oto Cevaplayıcı:** Periyodik duyurular, mesaj havuzu rotasyonu ve anahtar kelime tepkileri.
- **Canlı Yayın & Video Bildirimleri:** Kick, Twitch, YouTube ve **TikTok** kanalları için yayın/video kapak görselli (thumbnail) otomatik duyurular.

### Ekonomi, Seviye & Eğlence
- **Dinamik Ekonomi & Mağaza:** Özelleştirilebilir meslekler, evlilik yüzükleri, yatırımlar, rol marketi ve büyülü tılsımlar.
- **Özel Bahis Oyunları:** Yazı Tura, Blackjack, Mayın Tarlası düzenleyici + panelden sınırsız özel bahis oyunu (`/bahis`) ekleme.
- **Çekiliş (Giveaway) Sistemi:** `/cekilis` komutu ve web paneli üzerinden zamanlı çekilişler, yeniden çekim (reroll) ve bitirme.
- **Sohbet Oyunları (Kelime Oyunu & BOM):** TDK sözlük doğrulamalı Kelime Türetme Oyunu, özelleştirilebilir kat/rakam kurallı BOM Sayma Oyunu, otomatik Components V2 başlangıç kuralları duyurusu ve `/oyun` yönetimi.
- **Seviye & XP + Canlı Liderlik Tablosu:** Ses ve mesaj XP sistemi, rol ödülleri ve herkese açık paylaşılabilir liderlik sayfası.
- **Canlı Web Music Player:** Tarayıcıdan şarkı arama, kuyruk yönetimi ve anlık oynatıcı kontrolü.

### Yapay Zeka & Mimari
- **AI Sunucu Mimarı:** Prompt ile sıfırdan sunucu tasarlama, mevcut sunucuyu çekip AI ile düzenleme, `.json` şablon yükleme, detaylı rol/kanal izin editörü ve **bot modüllerini (Otorol, Mod-Log, Koruma, Oyunlar vb.) prompt ile açıp kapatıp kanal/rolleri otomatik eşleştirme**.
- **Sunucu Yedekleri (Backups):** Canlı sunucunun rol, kategori, kanal ve izin yapısını tek tıkla yedekleme (sunucu başı 15 yedek), `.json` olarak dışa aktarma ve tek tıkla editörde açıp geri yükleme.
- **Şablon Marketplace & Paylaşım:** Topluluğun paylaştığı sunucu tasarımlarını keşfetme, kategori/arama/sıralama filtreleri, beğeni, önizleme, `MN-XXXXXX` paylaşım kodu ile yükleme ve kendi şablonlarını yayınlama.

---

## Ekran Görüntüleri

### Genel Bakış & Modül Ekosistemi
![Genel Bakış](docs/screenshots/overview.jpg)

### AI Sunucu Mimarı
![AI Sunucu Mimarı](docs/screenshots/ai-builder.png)

### Ekonomi, Mağaza & Bahis Oyunları
![Ekonomi ve Mağaza](docs/screenshots/economy.jpg)

### Sunucuya Özel Bot Profili
![Bot Profili](docs/screenshots/bot-profile.png)

### Web Captcha Doğrulama (Cloudflare Turnstile)
![Web Captcha Doğrulama](docs/screenshots/captcha-verify.png)

---

## Hızlı Kurulum (Docker Compose)

Proje `db` (PostgreSQL 16), `bot` (Discord.js v14 + Express API) ve `web` (Next.js 14) olmak üzere 3 konteyner olarak çalışır.

### 1. Repoyu Klonlayın
```bash
git clone https://github.com/MrCaniwes/Midnight-Bot.git
cd Midnight-Bot
```

### 2. Ortam Değişkenlerini Ayarlayın
`.env.example` dosyasını `.env` olarak kopyalayın ve kendi bilgilerinizle doldurun:

```bash
cp .env.example .env
```

| Değişken | Açıklama |
| :--- | :--- |
| `DISCORD_TOKEN` | Discord Developer Portal'dan alınan Bot Token |
| `DISCORD_CLIENT_ID` | Discord Application Client ID |
| `DISCORD_CLIENT_SECRET` | Discord OAuth2 Client Secret |
| `NEXT_PUBLIC_APP_URL` | Panelin yayınlanacağı adres (örn. `https://panel.domain.com`) |
| `DB_PASSWORD` | PostgreSQL veritabanı için güçlü şifre |
| `BOT_API_SECRET` | Web paneli ile bot iç API'si arasındaki gizli anahtar (`x-api-key`) |
| `SESSION_SECRET` | Oturum çerezlerini imzalamak için 32+ karakter rastgele anahtar |
| `AI_BASE_URL` | OpenAI uyumlu AI endpoint adresi (opsiyonel) |
| `AI_API_KEY` | AI sağlayıcısı API anahtarı (opsiyonel) |
| `TURNSTILE_SITE_KEY` | Web Captcha doğrulaması için Cloudflare Turnstile Site Key (opsiyonel) |
| `TURNSTILE_SECRET_KEY` | Web Captcha doğrulaması için Cloudflare Turnstile Secret Key (opsiyonel) |

> **Discord OAuth2 Ayarı:** Discord Developer Portal → OAuth2 → Redirects bölümüne `${NEXT_PUBLIC_APP_URL}/api/auth/callback` adresini eklemeyi unutmayın.

### 3. Servisleri Başlatın
```bash
docker compose up -d --build
```

> `docker-compose.yml` varsayılan olarak **Traefik** reverse proxy (`proxy-network`) ile çalışacak şekilde yapılandırılmıştır ve `db`, `bot`, `web` portlarını dış dünyaya kapatır. Yerel test için `web` servisine `ports: - "3000:3000"` ekleyebilirsiniz.

---

## Güvenlik Mimarisi

- **Ağ İzolasyonu:** PostgreSQL (`5432`) ve Bot API (`4000`) dış ağa kapalıdır; yalnızca Docker iç ağından erişilir.
- **İç API Kimlik Doğrulaması:** Web paneli ile bot arasındaki tüm istekler `BOT_API_SECRET` (`x-api-key`) başlığı ile doğrulanır.
- **İmzalı Oturumlar:** Kullanıcı oturumları `HMAC-SHA256` ile imzalanmış `httpOnly` çerezlerde saklanır.
- **Sunucu Yetki Doğrulaması:** Dashboard ve API rotaları, kullanıcının ilgili sunucuda `Yönetici` veya `Sunucuyu Yönet` yetkisine sahip olduğunu doğrular.
- **Güvenli Script Sandbox & Yüksek Ölçek Performansı:** BDFD script motoru `eval`/VM olmadan adım, uzunluk, rol yetkisi ve `https://` sınırlarıyla çalışır; PostgreSQL katmanı havuz zaman aşımları, `hotCache` TTL önbellek ve toplu günlük istatistik yazımıyla yüksek trafikte kilitlenmeyi önler.

---

## Katkıda Bulunma

Hata bildirimleri, yeni modül fikirleri ve Pull Request'ler her zaman memnuniyetle karşılanır.

<div align="center">
  <sub>Midnight Bot — <a href="https://github.com/MrCaniwes">MrCaniwes</a> tarafından geliştirilmiştir.</sub>
</div>
