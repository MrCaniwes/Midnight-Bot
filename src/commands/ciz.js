const {
  SlashCommandBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require('discord.js');
const { generateImage } = require('../imageGen');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ciz')
    .setDescription('Yapay zeka (Flux) ile yüksek çözünürlüklü görsel oluşturur.')
    .addStringOption((option) =>
      option
        .setName('tarif')
        .setDescription('Çizilmesini istediğiniz görseli detaylıca tarif edin')
        .setRequired(true)
        .setMaxLength(500)
    )
    .addStringOption((option) =>
      option
        .setName('stil')
        .setDescription('Görselin sanatsal stili')
        .setRequired(false)
        .addChoices(
          { name: '🎨 Serbest / Doğal (Varsayılan)', value: 'serbest' },
          { name: '🌸 Anime & Manga', value: 'anime' },
          { name: '📸 Gerçekçi / Fotoğraf (8K)', value: 'gercekci' },
          { name: '🌆 Siberpunk & Neon Gece', value: 'siberpunk' },
          { name: '🔮 Epik Fantastik & Büyülü', value: 'fantastik' },
          { name: '🎮 3D Dijital İllüstrasyon', value: 'dijital' }
        )
    )
    .addStringOption((option) =>
      option
        .setName('oran')
        .setDescription('Görsel en-boy oranı')
        .setRequired(false)
        .addChoices(
          { name: '⏹️ 1:1 Kare (Profil & Discord)', value: 'kare' },
          { name: '🖥️ 16:9 Yatay (Manzara / Duvar Kağıdı)', value: 'yatay' },
          { name: '📱 9:16 Dikey (Telefon / Hikaye)', value: 'dikey' }
        )
    ),

  async execute(interaction) {
    const prompt = interaction.options.getString('tarif');
    const style = interaction.options.getString('stil') || 'serbest';
    const ratio = interaction.options.getString('oran') || 'kare';

    // 1. Düşünme mesajı gönder
    await interaction.deferReply();

    // 2. Görseli üret
    const result = await generateImage({
      prompt,
      style,
      ratio,
    });

    if (!result.success || !result.buffer) {
      return interaction.editReply({
        content: `⚠️ **Görsel Üretilemedi:** ${result.error || 'Bilinmeyen bir hata oluştu. Lütfen tekrar deneyin.'}`,
      });
    }

    // 3. Dosyayı Discord Attachment olarak hazırla
    const attachment = new AttachmentBuilder(result.buffer, {
      name: 'midnight-art.jpg',
    });

    const styleLabels = {
      serbest: '🎨 Serbest',
      anime: '🌸 Anime',
      gercekci: '📸 Gerçekçi 8K',
      siberpunk: '🌆 Siberpunk',
      fantastik: '🔮 Fantastik',
      dijital: '🎮 3D Dijital',
    };

    // 4. Şık Embed oluştur
    const embed = new EmbedBuilder()
      .setColor('#6366F1')
      .setAuthor({
        name: 'Midnight AI Sanat Atölyesi • Flux Motoru',
        iconURL: interaction.client.user.displayAvatarURL(),
      })
      .setDescription(
        `> 💬 **Tarif:** *${prompt}*\n\n` +
        `🎨 **Stil:** \`${styleLabels[style] || 'Serbest'}\` • 📐 **Oran:** \`${result.ratio}\` • 🎲 **Tohum:** \`${result.seed}\``
      )
      .setImage('attachment://midnight-art.jpg')
      .setFooter({
        text: `İsteyen: ${interaction.user.tag}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    // 5. Butonlar (İndir)
    const downloadBtn = new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setURL(result.imageUrl)
      .setLabel('Orijinal Çözünürlük İndir')
      .setEmoji('📥');

    const row = new ActionRowBuilder().addComponents(downloadBtn);

    return interaction.editReply({
      embeds: [embed],
      files: [attachment],
      components: [row],
    });
  },
};
