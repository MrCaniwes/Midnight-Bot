const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');
const {
  listGuildAssets,
  createGuildSticker,
  deleteGuildSticker,
  memberHasManageExpressions,
} = require('../guildAssets');

const defaultPerm =
  PermissionFlagsBits?.ManageGuildExpressions ??
  PermissionFlagsBits?.ManageEmojisAndStickers;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sticker')
    .setDescription('Sunucu stickerlarını (çıkartmalarını) ekleyin, silin veya listeleyin.')
    .setDefaultMemberPermissions(defaultPerm)
    .addSubcommand((sub) =>
      sub
        .setName('ekle')
        .setDescription('Dosya veya URL ile sunucuya yeni sticker ekler (PNG/APNG, maks 512 KB).')
        .addStringOption((opt) =>
          opt
            .setName('isim')
            .setDescription('Sticker adı (2-30 karakter)')
            .setRequired(true)
            .setMinLength(2)
            .setMaxLength(30)
        )
        .addStringOption((opt) =>
          opt
            .setName('etiket')
            .setDescription('İlgili emoji veya anahtar kelime (örn: 🔥 veya smile)')
            .setRequired(true)
            .setMaxLength(30)
        )
        .addAttachmentOption((opt) =>
          opt
            .setName('dosya')
            .setDescription('Yüklenecek görsel (PNG/APNG, maks 512 KB)')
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
            .setName('aciklama')
            .setDescription('Sticker açıklaması (opsiyonel)')
            .setRequired(false)
            .setMaxLength(100)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('sil')
        .setDescription('Sunucudan mevcut bir stickerı siler.')
        .addStringOption((opt) =>
          opt
            .setName('sticker')
            .setDescription('Silinecek sticker ID veya tam adı')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('liste')
        .setDescription('Sunucudaki mevcut stickerları ve slot kullanımını gösterir.')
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
      const { stickers, limits } = await listGuildAssets(interaction.guild);

      const listLines = stickers
        .slice(0, 25)
        .map((s) => `• **${s.name}** (${s.tags || '-'}) — \`${s.id}\``)
        .join('\n');

      const embed = new EmbedBuilder()
        .setColor('#18181B')
        .setTitle(`🏷️ ${interaction.guild.name} — Sticker Listesi`)
        .setDescription(
          stickers.length > 0
            ? listLines
            : 'Bu sunucuda henüz özel sticker bulunmuyor.'
        )
        .addFields({ name: 'Sticker Slotu', value: `${stickers.length} / ${limits.sticker}`, inline: true })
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
      const isim = interaction.options.getString('isim', true);
      const etiket = interaction.options.getString('etiket', true);
      const dosya = interaction.options.getAttachment('dosya');
      const url = interaction.options.getString('url') || '';
      const aciklama = interaction.options.getString('aciklama') || '';

      if (!dosya && !url) {
        return interaction.reply({
          content: '⚠️ Sticker için bir `dosya` yüklemeli veya görsel `url` adresi girmelisin.',
          flags: MessageFlags.Ephemeral,
        });
      }

      await interaction.deferReply();

      const res = await createGuildSticker(interaction.guild, {
        name: isim,
        tags: etiket,
        description: aciklama,
        url: dosya?.url || url,
        reason: `Yetkili: ${interaction.user.tag} (/sticker ekle)`,
      });

      if (!res.ok) {
        return interaction.editReply({ content: `❌ ${res.error}` });
      }

      const embed = new EmbedBuilder()
        .setColor('#10B981')
        .setTitle('✅ Sticker Başarıyla Eklendi!')
        .setThumbnail(res.sticker.url)
        .setDescription(
          `**Adı:** ${res.sticker.name}\n` +
            `**İlgili Etiket:** ${res.sticker.tags}\n` +
            `**ID:** \`${res.sticker.id}\``
        )
        .setFooter({ text: `Ekleyen: ${interaction.user.username}` })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    if (sub === 'sil') {
      const query = interaction.options.getString('sticker', true).trim();
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const fetched = await interaction.guild.stickers.fetch().catch(() => interaction.guild.stickers.cache);
      const target =
        fetched.get(query) ||
        fetched.find((s) => s.name?.toLowerCase() === query.toLowerCase());

      if (!target) {
        return interaction.editReply({
          content: '⚠️ Belirtilen sticker bu sunucuda bulunamadı.',
        });
      }

      const deletedName = target.name;
      const res = await deleteGuildSticker(interaction.guild, target.id);
      if (!res.ok) {
        return interaction.editReply({ content: `❌ ${res.error}` });
      }

      return interaction.editReply({
        content: `🗑️ **${deletedName}** stickerı sunucudan silindi.`,
      });
    }
  },
};
