const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');
const {
  listGuildAssets,
  createGuildEmoji,
  deleteGuildEmoji,
  memberHasManageExpressions,
  parseCustomEmojiCode,
} = require('../guildAssets');

const defaultPerm =
  PermissionFlagsBits?.ManageGuildExpressions ??
  PermissionFlagsBits?.ManageEmojisAndStickers;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('emoji')
    .setDescription('Sunucu emojilerini ekleyin, silin veya listeleyin.')
    .setDefaultMemberPermissions(defaultPerm)
    .addSubcommand((sub) =>
      sub
        .setName('ekle')
        .setDescription('Dosya, görsel URL veya başka sunucu emojisinden yeni emoji ekler.')
        .addStringOption((opt) =>
          opt
            .setName('isim')
            .setDescription('Emoji adı (emoji_kodu kullanılıyorsa opsiyonel)')
            .setRequired(false)
            .setMinLength(2)
            .setMaxLength(32)
        )
        .addAttachmentOption((opt) =>
          opt
            .setName('dosya')
            .setDescription('Yüklenecek görsel dosyası (PNG, JPG, GIF, WEBP, maks 256 KB)')
            .setRequired(false)
        )
        .addStringOption((opt) =>
          opt
            .setName('url')
            .setDescription('Görsel HTTPS URL adresi')
            .setRequired(false)
        )
        .addStringOption((opt) =>
          opt
            .setName('emoji_kodu')
            .setDescription('Çalınacak emoji (örn: <:ad:id> veya başka sunucudan emoji yapıştır)')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('sil')
        .setDescription('Sunucudan mevcut bir emojiyi siler.')
        .addStringOption((opt) =>
          opt
            .setName('emoji')
            .setDescription('Silinecek emoji, emoji ID veya tam adı')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('liste')
        .setDescription('Sunucudaki mevcut emojileri ve slot kullanımını gösterir.')
    ),

  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === 'liste') {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const { emojis, limits } = await listGuildAssets(interaction.guild);
      const staticCount = emojis.filter((e) => !e.animated).length;
      const animatedCount = emojis.filter((e) => e.animated).length;

      const preview = emojis
        .slice(0, 35)
        .map((e) => `${e.code} \`:${e.name}:\``)
        .join('  ');

      const embed = new EmbedBuilder()
        .setColor('#18181B')
        .setTitle(`😄 ${interaction.guild.name} — Emoji Listesi`)
        .setDescription(
          emojis.length > 0
            ? `${preview}${emojis.length > 35 ? `\n\n*...ve ${emojis.length - 35} emoji daha*` : ''}`
            : 'Bu sunucuda henüz özel emoji bulunmuyor.'
        )
        .addFields(
          { name: 'Statik Slot', value: `${staticCount} / ${limits.staticEmoji}`, inline: true },
          { name: 'Hareketli (GIF) Slot', value: `${animatedCount} / ${limits.animatedEmoji}`, inline: true }
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    if (!memberHasManageExpressions(interaction.member)) {
      return interaction.reply({
        content: '⛔ Bu komutu kullanmak için **İfadeleri Yönet** yetkisine sahip olmalısın.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'ekle') {
      const isim = interaction.options.getString('isim') || '';
      const dosya = interaction.options.getAttachment('dosya');
      const url = interaction.options.getString('url') || '';
      const emojiCode = interaction.options.getString('emoji_kodu') || '';

      if (!dosya && !url && !emojiCode) {
        return interaction.reply({
          content: '⚠️ En az bir kaynak belirtmelisin: `dosya`, `url` veya `emoji_kodu`.',
          flags: MessageFlags.Ephemeral,
        });
      }

      await interaction.deferReply();

      const res = await createGuildEmoji(interaction.guild, {
        name: isim,
        url: dosya?.url || url,
        emojiCode,
        reason: `Yetkili: ${interaction.user.tag} (/emoji ekle)`,
      });

      if (!res.ok) {
        return interaction.editReply({ content: `❌ ${res.error}` });
      }

      const embed = new EmbedBuilder()
        .setColor('#10B981')
        .setTitle('✅ Emoji Başarıyla Eklendi!')
        .setThumbnail(res.emoji.url)
        .setDescription(
          `**Emoji:** ${res.emoji.code}\n` +
            `**Adı:** \`:${res.emoji.name}:\`\n` +
            `**Kullanım Kodu:** \`${res.emoji.code}\`\n` +
            `**Tür:** ${res.emoji.animated ? 'Hareketli (GIF)' : 'Statik'}`
        )
        .setFooter({ text: `Ekleyen: ${interaction.user.username}` })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    if (sub === 'sil') {
      const query = interaction.options.getString('emoji', true).trim();
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const parsed = parseCustomEmojiCode(query);
      const fetched = await interaction.guild.emojis.fetch().catch(() => interaction.guild.emojis.cache);
      const target =
        (parsed?.id && fetched.get(parsed.id)) ||
        fetched.get(query) ||
        fetched.find((e) => e.name?.toLowerCase() === query.replace(/^:|:$/g, '').toLowerCase());

      if (!target) {
        return interaction.editReply({
          content: '⚠️ Belirtilen emoji bu sunucuda bulunamadı.',
        });
      }

      const deletedName = target.name;
      const res = await deleteGuildEmoji(interaction.guild, target.id);
      if (!res.ok) {
        return interaction.editReply({ content: `❌ ${res.error}` });
      }

      return interaction.editReply({
        content: `🗑️ **\`:${deletedName}:\`** emojisi sunucudan silindi.`,
      });
    }
  },
};
