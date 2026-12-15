const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('yardim')
    .setDescription('Midnight Bot komutlarını, modüllerini ve sistemlerini görüntüler.')
    .addStringOption((option) =>
      option
        .setName('kategori')
        .setDescription('Doğrudan görüntülemek istediğiniz komut kategorisi')
        .setRequired(false)
        .addChoices(
          { name: '🎵 Müzik & Canlı Çalar', value: 'music' },
          { name: '💰 Ekonomi & Şans Oyunları', value: 'economy' },
          { name: '🏆 Seviye & Sıralama', value: 'levels' },
          { name: '🛡️ Yönetim & Destek', value: 'moderation' },
          { name: '🌐 Web Paneli & Sistemler', value: 'web' },
        )
    ),

  async execute(interaction) {
    const webUrl = process.env.APP_URL || 'https://midnight.mrcaniwes.store';
    const playerUrl = `${webUrl}/player`;
    const dashboardUrl = `${webUrl}/dashboard`;

    const initialCategory = interaction.options.getString('kategori') || 'home';

    const buildContainer = (category) => {
      let accentColor = 0x5865F2; // Default Blurple
      if (category === 'music') accentColor = 0xa855f7; // Purple
      else if (category === 'economy') accentColor = 0xf1c40f; // Gold
      else if (category === 'levels') accentColor = 0x8b5cf6; // Violet
      else if (category === 'moderation') accentColor = 0x3b82f6; // Blue
      else if (category === 'web') accentColor = 0xf97316; // Orange

      const container = new ContainerBuilder().setAccentColor(accentColor);

      if (category === 'music') {
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# 🎵 Müzik & Canlı Çalar Komutları\n` +
            `*Ses odalarında ultra yüksek kaliteli müzik dinlemek ve sırayı yönetmek için hazır komutlar:*`
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        const musicContent = [
          `### 🎧 Oynatma & Akış Kontrolleri`,
          `• </oynat:0> \`url:\` — YouTube bağlantısı veya şarkı ismi aratarak çalar.`,
          `• </ara:0> \`sarki:\` — YouTube'da arama yapar ve ilk 5 sonuç arasından seçtirir.`,
          `• </duraklat:0> — Çalmakta olan parçayı anlık duraklatır.`,
          `• </devam:0> — Duraklatılmış olan şarkıyı sürdürür.`,
          `• </skip:0> — Çalan parçayı atlayarak sıradaki şarkıya geçer.`,
          `• </durdur:0> — Oynatmayı tamamen sonlandırır ve ses odasından ayrılır.`,
          ``,
          `### 📋 Sıra & Ses Ayarları`,
          `• </kuyruk:0> — Şu an çalan ve sırada bekleyen şarkıların listesini gösterir.`,
          `• </now-playing:0> — Şarkının kalan süresini, ilerleme çubuğunu ve detaylarını sunar.`,
          `• </ses:0> \`seviye:\` — Botun ses seviyesini ayarlar *(%1 - %150)*.`,
          `• </karistir:0> — Çalma sırasındaki tüm parçaları rastgele sıraya dizer.`,
          `• </dongu:0> \`mod:\` — Tek şarkı, tüm sıra veya kapalı döngü modunu seçer.`,
          `• </kaldir:0> \`sira:\` — Kuyruktan belirttiğiniz indeksteki parçayı siler.`,
          `• </temizle:0> — Çalma sırasındaki tüm bekleyen şarkıları temizler.`,
        ].join('\n');

        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(musicContent));
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `💡 **Web Player:** Şarkı sözlerini hece hece canlı karaoke olarak takip etmek için [Canlı Çalar](${playerUrl}) arayüzünü kullanabilirsiniz!`
          )
        );

      } else if (category === 'economy') {
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# 💰 Ekonomi & Kumar Oyunları\n` +
            `*Sunucu içi para kazanma, kumar oyunları, meslekler ve evlilik sistemleri:*`
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        const economyContent = [
          `### 💼 Finans & Çalışma`,
          `• </bakiye:0> \`[kullanici]\` — Cüzdan, banka, meslek ve evlilik varlık raporu.`,
          `• </calis:0> — Mesleğinize göre mesaiye kalarak maaş kazandırır.`,
          `• </gunluk:0> — Günlük nakit maaşınızı ve bonus ödülünüzü toplar.`,
          `• </topla:0> — Sunucunun en zengin ilk 10 üyesini listeler.`,
          `• </transfer:0> \`kullanici: miktar:\` — Başka bir kullanıcıya güvenli para aktarır.`,
          `• </magaza:0> — Sunucu pazarındaki rolleri ve evlilik yüzüklerini listeler.`,
          ``,
          `### 🎲 Şans, Bahis & Sohbet Oyunları`,
          `• </blackjack:0> \`bahis:\` — Krupiyeye karşı klasik 21 (Blackjack) kart oyunu.`,
          `• </mayintarlasi:0> \`bahis:\` — 5x5 mayın tarlasında adımları seçerek parayı katlama.`,
          `• </yazitura:0> \`bahis: secim:\` — Yazı veya tura atarak paranızı 2'ye katlama.`,
          `• </bahis:0> — Panelden eklenen özel bahis oyunlarını oynar.`,
          `• </oyun durum:0> & </oyun sifirla:0> — Kanal tabanlı **Kelime Oyunu (TDK)** ve **BOM** oyunu durumu/sıfırlama.`,
          ``,
          `### 🎉 Çekiliş, Doğum Günü & Sosyal`,
          `• </cekilis:0> — Zamanlı çekiliş başlatma, bitirme ve yeniden çekim (reroll).`,
          `• </dogumgunu:0> — Doğum günü kaydetme, yaklaşan kutlamaları ve üyeleri görüntüleme.`,
          `• </evlen:0> \`kullanici:\` — Başka bir üyeye evlenme teklifi eder *(Yüzükler gelir bonusu sağlar)*.`,
          `• </bosan:0> — Mevcut evliliği resmi olarak sonlandırır.`,
        ].join('\n');

        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(economyContent));
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `*Para kazanmak için \`/calis\` ve \`/gunluk\`, harcamak için \`/magaza\` komutlarını kullanabilirsiniz.*`
          )
        );

      } else if (category === 'levels') {
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# 🏆 Seviye & Sıralama (Leveling) Komutları\n` +
            `*Sohbet ve ses aktivitesiyle XP kazanma, seviye kartları ve rol ödülleri:*`
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        const levelContent = [
          `### 🎖️ Üye Komutları`,
          `• </rank:0> \`[kullanici]\` — Kendi veya belirtilen üyenin seviye kartını, XP ilerlemesini ve istatistiklerini gösterir.`,
          `• </liderlik:0> — Sunucunun en yüksek seviye ve XP'ye sahip ilk 10 üyesini listeler.`,
          ``,
          `### ⚙️ Yönetici Komutları`,
          `• </seviye-yonet ekle:0> \`kullanici: xp:\` — Kullanıcıya belirtilen miktarda XP ekler.`,
          `• </seviye-yonet cikar:0> \`kullanici: xp:\` — Kullanıcıdan belirtilen miktarda XP düşürür.`,
          `• </seviye-yonet ayarla:0> \`kullanici: seviye:\` — Kullanıcının seviyesini doğrudan belirler.`,
          `• </seviye-yonet sifirla:0> \`kullanici:\` — Kullanıcının tüm seviye ve XP verilerini sıfırlar.`,
        ].join('\n');

        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(levelContent));
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `💡 **Rol Ödülleri:** Belirli seviyelere ulaşıldığında otomatik verilecek rolleri [Yönetim Paneli](${dashboardUrl}) üzerinden ayarlayabilirsiniz.`
          )
        );

      } else if (category === 'moderation') {
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# 🛡️ Yönetim, Güvenlik & Destek\n` +
            `*Sunucunuzu profesyonelce yönetmeniz ve korumanız için gelişmiş araçlar:*`
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        const modContent = [
          `### 🛡️ Moderasyon, Uyarı & Temizlik`,
          `• </sil:0> \`miktar: [kullanici] [botlar]\` — Kanaldaki mesajları filtreli olarak toplu siler (1–100).`,
          `• </uyar:0> \`kullanici: sebep:\` — Üyeye uyarı verir ve eşik aşımında otomatik ceza uygular.`,
          `• </sicil:0> \`kullanici:\` — Üyenin aktif uyarı geçmişini ve sicil kaydını görüntüler.`,
          ``,
          `### 🎫 Destek, Roller & Kanal Araçları`,
          `• </ticket panel-gonder:0> \`kanal:\` — Belirtilen kanala butonlu bilet açma paneli kurar.`,
          `• </ticket kapat:0> — Bulunulan bilet kanalını transkript alarak arşivleyip kapatır.`,
          `• </butonrol:0> — Üyelerin tek tıkla rol alıp bırakabileceği interaktif panel kurar.`,
          `• </medyakanali:0> — Sadece resim/video kabul eden medya kanallarını yönetir.`,
          `• </ozeloda:0> — Join-to-Create geçici ses odasını yönetir.`,
          `• </davet:0> — Üyelerin davet istatistiklerini ve liderliğini gösterir.`,
          ``,
          `### 🌐 Dashboard Üzerinden Yönetilen Sistemler`,
          `• **Bot Profil Yönetimi:** Sunucunuza özel bot takma adı (nickname) ve avatar ayarlama.`,
          `• **Otorol, Kayıt & Klan Tag:** Yeni üyelere otomatik rol, kayıt akışı ve tag ödülü.`,
          `• **Anti-Raid, Mod-Log & Zamanlanmış Mesajlar:** Sunucu koruması, denetim kayıtları ve periyodik duyurular.`,
        ].join('\n');

        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(modContent));
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `*Gelişmiş ayarları [Yönetim Paneli](${dashboardUrl}) üzerinden kolayca yapılandırabilirsiniz.*`
          )
        );

      } else if (category === 'web') {
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# 🌐 Web Paneli, Canlı Çalar & Spicy Lyrics\n` +
            `*Midnight Bot sadece Discord'dan değil, modern web tarayıcınızdan da canlı yönetilir!*`
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        const webContent = [
          `### 🎧 Canlı Web Player (Tarayıcı Çaları)`,
          `• Bulunduğunuz ses odasına otomatik bağlanır, çalan şarkıyı canlı gösterir.`,
          `• Şarkı arama, sıra yönetimi, tıkla-sar (click-to-seek) ve hassas ses ayarı.`,
          `• **🌶️ Spicy Lyrics & Senkronize Sözler:** Apple Music tarzı dev puntolu ve hece hece parıldayan canlı karaoke şarkı sözleri.`,
          `• **🎯 Tek Tıkla Klip İntrosu Eşitleme:** YouTube müzik videolarındaki konuşma veya intro gecikmelerini tek tıkla anında sıfırlama.`,
          ``,
          `### ⚙️ Yönetim Paneli (Web Dashboard)`,
          `• **AI Sunucu Mimarı, Yedekler & Şablon Marketplace:** Prompt ile sunucu kurma, anlık yedek alma ve \`MN-XXXXXX\` koduyla şablon paylaşma.`,
          `• **Sohbet Oyunları, Çekiliş & Canlı Yayın:** Kelime/BOM oyunları, çekiliş yönetimi ve Kick/Twitch/YouTube yayın bildirimleri.`,
          `• **Moderasyon & Topluluk:** Uyarı/Sicil kademeleri, Doğum Günü takvimi, Otorol, Kayıt, Mod-Log ve Ekonomi mağazası.`,
        ].join('\n');

        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(webContent));
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `🔗 **Hızlı Bağlantılar:** [Canlı Çalar'ı Aç](${playerUrl}) • [Yönetim Paneline Git](${dashboardUrl})`
          )
        );

      } else {
        // HOME / GENEL BAKIŞ
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# 🌙 Midnight Bot • Yardım & Kılavuz\n` +
            `Merhaba **${interaction.user.username}**! Ben **Midnight Bot**, sunucunuz için hepsi bir arada müzik, ekonomi, eğlence ve yönetim asistanıyım.\n\n` +
            `Aşağıdaki açılır menüden modül kategorilerini seçerek tüm komutları inceleyebilirsiniz.`
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        const overviewText = [
          `### 📂 Modül Kategorileri`,
          `• 🎵 **Müzik & Canlı Çalar** — *13 adet slash komutu, kuyruk, ses ve döngü yönetimi*`,
          `• 💰 **Ekonomi & Kumar Oyunları** — *Meslekler, blackjack, mayın tarlası, evlilik ve mağaza*`,
          `• 🏆 **Seviye & Sıralama** — *XP kazanımı, rank kartı, liderlik tablosu ve rol ödülleri*`,
          `• 🛡️ **Yönetim, Güvenlik & Destek** — *Ticket sistemi, butonlu roller ve koruma modülleri*`,
          `• 🌐 **Web Paneli & Canlı Sözler** — *Web Player, Spicy Lyrics ve sunucu otomasyonu*`,
        ].join('\n');

        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(overviewText));
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `⚡ **Hızlı Komutlar:** \`/ai\` • \`/ciz\` • \`/sil\` • \`/oyun\` • \`/uyar\` • \`/dogumgunu\` • \`/cekilis\` • \`/oynat\` • \`/rank\` • \`/bakiye\``
          )
        );
      }

      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

      // SELECT MENU (İçerik Kategori Değiştirici)
      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('help_category_select')
        .setPlaceholder('Görüntülemek istediğiniz kategoriyi seçin...')
        .addOptions(
          new StringSelectMenuOptionBuilder()
            .setLabel('Genel Bakış')
            .setDescription('Bot tanıtımı ve genel rehber')
            .setValue('home')
            .setEmoji('🏠')
            .setDefault(category === 'home'),
          new StringSelectMenuOptionBuilder()
            .setLabel('Müzik & Canlı Çalar')
            .setDescription('Oynatma, kuyruk, döngü ve ses komutları')
            .setValue('music')
            .setEmoji('🎵')
            .setDefault(category === 'music'),
          new StringSelectMenuOptionBuilder()
            .setLabel('Ekonomi & Şans Oyunları')
            .setDescription('Bakiye, meslekler, blackjack ve oyunlar')
            .setValue('economy')
            .setEmoji('💰')
            .setDefault(category === 'economy'),
          new StringSelectMenuOptionBuilder()
            .setLabel('Seviye & Sıralama')
            .setDescription('Rank kartı, liderlik tablosu ve XP yönetimi')
            .setValue('levels')
            .setEmoji('🏆')
            .setDefault(category === 'levels'),
          new StringSelectMenuOptionBuilder()
            .setLabel('Yönetim, Güvenlik & Destek')
            .setDescription('Ticket sistemi, buton roller ve sistemler')
            .setValue('moderation')
            .setEmoji('🛡️')
            .setDefault(category === 'moderation'),
          new StringSelectMenuOptionBuilder()
            .setLabel('Web Paneli & Canlı Sözler')
            .setDescription('Web Player, Spicy Lyrics ve Dashboard')
            .setValue('web')
            .setEmoji('🌐')
            .setDefault(category === 'web')
        );

      const menuRow = new ActionRowBuilder().addComponents(selectMenu);
      container.addActionRowComponents(menuRow);

      // BUTTONS ROW (Hızlı Dış Bağlantılar)
      const buttonsRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel('Canlı Çalar')
          .setStyle(ButtonStyle.Link)
          .setURL(playerUrl)
          .setEmoji('🎧'),
        new ButtonBuilder()
          .setLabel('Yönetim Paneli')
          .setStyle(ButtonStyle.Link)
          .setURL(dashboardUrl)
          .setEmoji('⚙️'),
        new ButtonBuilder()
          .setLabel('Botu Davet Et')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://discord.com/oauth2/authorize?client_id=${interaction.client.user.id}&permissions=8&scope=bot%20applications.commands`)
          .setEmoji('📩'),
        new ButtonBuilder()
          .setLabel('Destek Sunucusu')
          .setStyle(ButtonStyle.Link)
          .setURL('https://discord.gg/jgD83WChw')
          .setEmoji('💬')
      );

      container.addActionRowComponents(buttonsRow);

      return container;
    };

    const initialContainer = buildContainer(initialCategory);
    const reply = await interaction.reply({
      components: [initialContainer],
      flags: MessageFlags?.IsComponentsV2 || (1 << 15),
      fetchReply: true,
    });

    // İnteraktif Kategori Değiştirme Kolektörü (3 Dakika aktif)
    const collector = reply.createMessageComponentCollector({
      filter: (i) => i.isStringSelectMenu() && i.customId === 'help_category_select',
      time: 180_000,
    });

    collector.on('collect', async (i) => {
      if (i.user.id !== interaction.user.id) {
        return i.reply({
          content: '❌ Bu menüyü yalnızca komutu kullanan kişi değiştirebilir.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const selectedValue = i.values[0];
      const updatedContainer = buildContainer(selectedValue);
      await i.update({
        components: [updatedContainer],
        flags: MessageFlags?.IsComponentsV2 || (1 << 15),
      });
    });

    collector.on('end', async () => {
      try {
        const expiredContainer = buildContainer('home');
        // Kapanışta menüyü devre dışı bırak
        const disabledMenu = new StringSelectMenuBuilder()
          .setCustomId('help_category_disabled')
          .setPlaceholder('Menü süresi doldu (/yardim yazarak yenileyin)')
          .setDisabled(true)
          .addOptions({ label: 'Süre Doldu', value: 'expired' });

        const disabledRow = new ActionRowBuilder().addComponents(disabledMenu);

        await interaction.editReply({
          components: [disabledRow],
        });
      } catch {}
    });
  },
};
