const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  ChannelType,
  EmbedBuilder,
} = require('discord.js');
const {
  getMediaChannels,
  saveMediaChannel,
  deleteMediaChannel,
} = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('medya-kanali')
    .setDescription('📸 Sadece resim veya video atılabilen medya kanallarını yönetir.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addSubcommand((sub) =>
      sub
        .setName('ekle')
        .setDescription('Bir metin kanalını sadece medya kanalı olarak ayarlar.')
        .addChannelOption((opt) =>
          opt
            .setName('kanal')
            .setDescription('Medya kanalı yapılacak metin kanalı')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('tur')
            .setDescription('Hangi medya türlerine izin verilsin?')
            .addChoices(
              { name: '🖼️ + 🎬 Resim ve Video (Her İkisi)', value: 'ALL_MEDIA' },
              { name: '🖼️ Sadece Resim / Fotoğraf', value: 'IMAGE_ONLY' },
              { name: '🎬 Sadece Video / Klip', value: 'VIDEO_ONLY' }
            )
            .setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt
            .setName('linkler')
            .setDescription('YouTube, TikTok, Tenor vb. medya linklerine izin verilsin mi? (Varsayılan: Evet)')
            .setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt
            .setName('oto_thread')
            .setDescription('Paylaşılan medyanın altına otomatik tartışma alt başlığı (Thread) açılsın mı?')
            .setRequired(false)
        )
        .addStringOption((opt) =>
          opt
            .setName('tepkiler')
            .setDescription('Medyaya otomatik eklenecek tepki emojileri (Örn: 👍,❤️,🔥)')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('kaldir')
        .setDescription('Bir kanaldaki medya kısıtlamasını kaldırır.')
        .addChannelOption((opt) =>
          opt
            .setName('kanal')
            .setDescription('Kısıtlaması kaldırılacak kanal')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('liste')
        .setDescription('Sunucudaki tüm aktif medya kanallarını listeler.')
    ),

  async execute(interaction, client) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    // ==========================================
    // 1. EKLE / AYARLA
    // ==========================================
    if (sub === 'ekle') {
      const channel = interaction.options.getChannel('kanal', true);
      const allowedType = interaction.options.getString('tur') || 'ALL_MEDIA';
      const allowLinks = interaction.options.getBoolean('linkler') ?? true;
      const autoThread = interaction.options.getBoolean('oto_thread') ?? false;
      const autoReactions = interaction.options.getString('tepkiler') || '👍,❤️';

      await saveMediaChannel(guildId, {
        channelId: channel.id,
        allowedType,
        allowLinks,
        deleteWarningSeconds: 5,
        autoThread,
        autoReactions,
      });

      const typeLabels = {
        ALL_MEDIA: '🖼️ + 🎬 Resim & Video',
        IMAGE_ONLY: '🖼️ Sadece Resim / Fotoğraf',
        VIDEO_ONLY: '🎬 Sadece Video / Klip',
      };

      const embed = new EmbedBuilder()
        .setTitle('📸 Medya Kanalı Başarıyla Ayarlandı!')
        .setColor('#10B981')
        .setDescription(
          `**Kanal:** <#${channel.id}>\n` +
          `**İzin Verilen Tür:** \`${typeLabels[allowedType]}\`\n` +
          `**Medya Linkleri:** ${allowLinks ? '✅ Açık' : '❌ Kapalı'}\n` +
          `**Otomatik Yorum Başlığı (Thread):** ${autoThread ? '✅ Açık' : '❌ Kapalı'}\n` +
          `**Otomatik Tepkiler:** ${autoReactions || 'Yok'}\n\n` +
          `*Artık bu kanalda kurallara uymayan düz metin mesajları otomatik silinecektir.*`
        )
        .setFooter({ text: `${interaction.guild.name} • Medya Kanalı Sistemi` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    // ==========================================
    // 2. KALDIR
    // ==========================================
    if (sub === 'kaldir') {
      const channel = interaction.options.getChannel('kanal', true);
      const deleted = await deleteMediaChannel(guildId, channel.id);

      if (!deleted) {
        return interaction.reply({
          content: `⚠️ <#${channel.id}> zaten bir medya kanalı olarak ayarlı değildi.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      return interaction.reply({
        content: `✅ <#${channel.id}> kanalının medya kısıtlaması kaldırıldı. Artık serbestçe sohbet edilebilir.`,
      });
    }

    // ==========================================
    // 3. LİSTE
    // ==========================================
    if (sub === 'liste') {
      const list = await getMediaChannels(guildId);

      if (list.length === 0) {
        return interaction.reply({
          content: 'ℹ️ Bu sunucuda ayarlanmış herhangi bir medya kanalı bulunmuyor. `/medya-kanali ekle` ile kanal ekleyebilirsiniz.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const typeLabels = {
        ALL_MEDIA: 'Resim & Video',
        IMAGE_ONLY: 'Sadece Resim',
        VIDEO_ONLY: 'Sadece Video',
      };

      const fields = list.map((item, idx) => ({
        name: `#${idx + 1} • <#${item.channelId}>`,
        value:
          `• **İzin:** \`${typeLabels[item.allowedType] || item.allowedType}\`\n` +
          `• **Linkler:** ${item.allowLinks ? 'Açık' : 'Kapalı'} | **Thread:** ${item.autoThread ? 'Açık' : 'Kapalı'}\n` +
          `• **Tepkiler:** ${item.autoReactions || 'Yok'}`,
        inline: false,
      }));

      const embed = new EmbedBuilder()
        .setTitle(`📸 ${interaction.guild.name} • Medya Kanalları`)
        .setColor('#5865F2')
        .addFields(fields)
        .setFooter({ text: `Toplam ${list.length} medya kanalı aktif` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }
  },
};
