const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sil')
    .setDescription('Kanaldaki mesajları toplu olarak siler (1-100 arası, isteğe bağlı filtreli).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((opt) =>
      opt
        .setName('miktar')
        .setDescription('Silinecek mesaj sayısı (1-100)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)
    )
    .addUserOption((opt) =>
      opt
        .setName('kullanici')
        .setDescription('Yalnızca bu kullanıcının mesajlarını sil (opsiyonel)')
        .setRequired(false)
    )
    .addBooleanOption((opt) =>
      opt
        .setName('botlar')
        .setDescription('Yalnızca botların gönderdiği mesajları sil (opsiyonel)')
        .setRequired(false)
    )
    .addBooleanOption((opt) =>
      opt
        .setName('sabitlemeleri_koru')
        .setDescription('Sabitlenmiş mesajları koru (varsayılan: Evet)')
        .setRequired(false)
    ),

  async execute(interaction) {
    if (!interaction.guild || !interaction.channel) {
      return interaction.reply({
        content: 'Bu komut yalnızca sunucu metin kanallarında kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const memberPerms = interaction.channel.permissionsFor(interaction.member);
    if (!memberPerms?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({
        content: '⛔ Bu kanalda mesaj silmek için **Mesajları Yönet** yetkisine sahip olmalısın.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const botMember = interaction.guild.members.me;
    const botPerms = interaction.channel.permissionsFor(botMember);
    if (!botPerms?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({
        content: '⚠️ Bu kanalda **Mesajları Yönet** yetkim olmadığı için mesajları silemiyorum.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const amount = interaction.options.getInteger('miktar', true);
    const targetUser = interaction.options.getUser('kullanici');
    const botsOnly = interaction.options.getBoolean('botlar') || false;
    const keepPinned = interaction.options.getBoolean('sabitlemeleri_koru') ?? true;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const hasFilter = Boolean(targetUser || botsOnly || keepPinned);
      const fetchLimit = hasFilter ? 100 : amount;
      const fetched = await interaction.channel.messages.fetch({ limit: fetchLimit });

      const now = Date.now();
      let skippedOld = 0;
      const targets = [];

      for (const msg of fetched.values()) {
        if (targets.length >= amount) break;
        if (keepPinned && msg.pinned) continue;
        if (targetUser && msg.author?.id !== targetUser.id) continue;
        if (botsOnly && !msg.author?.bot) continue;

        if (now - msg.createdTimestamp >= FOURTEEN_DAYS_MS) {
          skippedOld += 1;
          continue;
        }

        targets.push(msg);
      }

      if (targets.length === 0) {
        const reason =
          skippedOld > 0
            ? 'Eşleşen mesajların tamamı 14 günden eski olduğu için Discord tarafından toplu silinemiyor.'
            : 'Belirtilen kriterlere uyan silinebilir mesaj bulunamadı.';
        return interaction.editReply({ content: `⚠️ ${reason}` });
      }

      const deleted = await interaction.channel.bulkDelete(targets, true);
      const deletedCount = deleted?.size ?? targets.length;

      const filters = [];
      if (targetUser) filters.push(`Kullanıcı: <@${targetUser.id}>`);
      if (botsOnly) filters.push('Sadece botlar');
      if (keepPinned) filters.push('Sabitlenenler korundu');

      const lines = [
        `> 🗑️ **Silinen Mesaj:** \`${deletedCount}\``,
        `> 📌 **Kanal:** <#${interaction.channel.id}>`,
      ];
      if (filters.length > 0) {
        lines.push(`> 🔎 **Filtre:** ${filters.join(' • ')}`);
      }
      if (skippedOld > 0) {
        lines.push(`> ⏳ **Atlanan (>14 gün):** \`${skippedOld}\``);
      }

      const embed = new EmbedBuilder()
        .setColor(0x10B981)
        .setTitle('✅ Toplu Mesaj Silme Tamamlandı')
        .setDescription(lines.join('\n'))
        .setFooter({
          text: `İşlemi yapan: ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[Sil Komutu Hatası]:', err);
      return interaction.editReply({
        content: '❌ Mesajlar silinirken bir hata oluştu. Bot yetkilerini kontrol edip tekrar deneyin.',
      });
    }
  },
};
