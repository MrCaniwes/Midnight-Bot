const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  ChannelType,
  EmbedBuilder,
} = require('discord.js');
const {
  getTempVoiceSettings,
  saveTempVoiceSettings,
  getActiveTempChannel,
} = require('../db');
const { buildTempVoicePanel } = require('../tempvoice');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ozel-oda')
    .setDescription('🎙️ Geçici Özel Ses Odası (Join to Create) sistemini yönetir.')
    .addSubcommand((sub) =>
      sub
        .setName('otomatik-kur')
        .setDescription('Sistemi tek tıkla otomatik kurar (Kategori ve "Oda Oluştur" kanalı açar).')
    )
    .addSubcommand((sub) =>
      sub
        .setName('ayarla')
        .setDescription('Geçici ses odası ayarlarını manuel olarak yapılandırır.')
        .addChannelOption((opt) =>
          opt
            .setName('olusturucu_kanal')
            .setDescription('Kullanıcıların odaya girmek için tıklayacağı ses kanalı ("Oda Oluştur")')
            .addChannelTypes(ChannelType.GuildVoice)
            .setRequired(true)
        )
        .addChannelOption((opt) =>
          opt
            .setName('kategori')
            .setDescription('Yeni odaların açılacağı kategori')
            .addChannelTypes(ChannelType.GuildCategory)
            .setRequired(false)
        )
        .addStringOption((opt) =>
          opt
            .setName('varsayilan_isim')
            .setDescription('Oda ismi şablonu (Örn: {user} Odası)')
            .setRequired(false)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('varsayilan_limit')
            .setDescription('Varsayılan kişi limiti (0 = limitsiz)')
            .setMinValue(0)
            .setMaxValue(99)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('kapat').setDescription('Geçici ses odası sistemini devre dışı bırakır.')
    )
    .addSubcommand((sub) =>
      sub.setName('panel').setDescription('Mevcut geçici ses odasındayken kontrol panelini tekrar gönderir.')
    )
    .addSubcommand((sub) =>
      sub.setName('bilgi').setDescription('Mevcut geçici ses odası ayarlarını ve durumunu görüntüler.')
    ),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      return interaction.reply({
        content: 'Bu komut yalnızca sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const sub = interaction.options.getSubcommand();
    const guild = interaction.guild;
    const guildId = guild.id;

    // ==========================================
    // 1. PANEL GÖNDERME KOMUTU (Oda içindeyken)
    // ==========================================
    if (sub === 'panel') {
      const voiceChannel = interaction.member?.voice?.channel;
      if (!voiceChannel) {
        return interaction.reply({
          content: '⚠️ Bir geçici ses odasında olmalısınız.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const active = await getActiveTempChannel(voiceChannel.id);
      if (!active) {
        return interaction.reply({
          content: '⚠️ Bulunduğunuz ses kanalı bir geçici ses odası değil.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const panel = buildTempVoicePanel(voiceChannel, interaction.member);
      await voiceChannel.send(panel);

      return interaction.reply({
        content: '✅ Kontrol paneli kanal sohbetine tekrar gönderildi.',
        flags: MessageFlags.Ephemeral,
      });
    }

    // Yetki kontrolü (Yönetici veya Kanalları Yönet)
    if (
      !interaction.member.permissions.has(PermissionFlagsBits.ManageChannels) &&
      !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      return interaction.reply({
        content: '❌ Bu ayarları değiştirmek için `Kanalları Yönet` yetkisine sahip olmalısınız.',
        flags: MessageFlags.Ephemeral,
      });
    }

    // ==========================================
    // 2. OTOMATİK KURULUM
    // ==========================================
    if (sub === 'otomatik-kur') {
      await interaction.deferReply();

      try {
        // 1. Kategori oluştur
        const category = await guild.channels.create({
          name: '🎙️・GEÇİCİ SES ODALARI',
          type: ChannelType.GuildCategory,
          reason: 'Geçici Ses Odası otomatik kurulumu',
        });

        // 2. "➕・Oda Oluştur" ses kanalını oluştur
        const creatorChannel = await guild.channels.create({
          name: '➕・Oda Oluştur',
          type: ChannelType.GuildVoice,
          parent: category.id,
          reason: 'Geçici Ses Odası tetikleyici kanalı',
        });

        // 3. Veritabanına kaydet
        await saveTempVoiceSettings(guildId, {
          enabled: true,
          creatorChannelId: creatorChannel.id,
          categoryId: category.id,
          defaultName: '{user} Odası',
          defaultUserLimit: 0,
          panelEnabled: true,
        });

        const embed = new EmbedBuilder()
          .setColor(0x2ecc71)
          .setTitle('🎉 Geçici Ses Odası Sistemi Başarıyla Kuruldu!')
          .setDescription(
            `Sistem otomatik olarak yapılandırıldı ve aktif edildi.\n\n` +
            `• **Kategori:** <#${category.id}>\n` +
            `• **Oluşturucu Kanal:** <#${creatorChannel.id}>\n` +
            `• **Varsayılan İsim:** \`{user} Odası\`\n\n` +
            `✨ **Nasıl Çalışır?** Üyeler <#${creatorChannel.id}> kanalına tıkladıkları an bot onlara özel ses odası açıp içine taşıyacaktır. Herkes çıktığında oda kendiliğinden silinir!`
          )
          .setTimestamp();

        return interaction.editReply({ embeds: [embed] });
      } catch (err) {
        return interaction.editReply({
          content: `❌ Kurulum sırasında bir hata oluştu: ${err.message}`,
        });
      }
    }

    // ==========================================
    // 3. MANUEL AYARLAMA
    // ==========================================
    if (sub === 'ayarla') {
      const creatorChannel = interaction.options.getChannel('olusturucu_kanal');
      const category = interaction.options.getChannel('kategori');
      const defaultName = interaction.options.getString('varsayilan_isim') || '{user} Odası';
      const defaultLimit = interaction.options.getInteger('varsayilan_limit') ?? 0;

      await saveTempVoiceSettings(guildId, {
        enabled: true,
        creatorChannelId: creatorChannel.id,
        categoryId: category ? category.id : creatorChannel.parentId,
        defaultName,
        defaultUserLimit: defaultLimit,
        panelEnabled: true,
      });

      const embed = new EmbedBuilder()
        .setColor(0x3498db)
        .setTitle('⚙️ Geçici Ses Odası Ayarları Güncellendi')
        .setDescription(
          `• **Durum:** 🟢 Aktif\n` +
          `• **Oluşturucu Kanal:** <#${creatorChannel.id}>\n` +
          `• **Hedef Kategori:** ${category ? `<#${category.id}>` : 'Otomatik (Kanalın Kategorisi)'}\n` +
          `• **Varsayılan İsim:** \`${defaultName}\`\n` +
          `• **Varsayılan Limit:** \`${defaultLimit === 0 ? 'Limitsiz' : defaultLimit}\``
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    // ==========================================
    // 4. SİSTEMİ KAPATMA
    // ==========================================
    if (sub === 'kapat') {
      await saveTempVoiceSettings(guildId, { enabled: false });
      return interaction.reply({
        content: '🔴 **Geçici Ses Odası sistemi bu sunucuda devre dışı bırakıldı.**',
      });
    }

    // ==========================================
    // 5. BİLGİ GÖRÜNTÜLEME
    // ==========================================
    if (sub === 'bilgi') {
      const settings = await getTempVoiceSettings(guildId);
      const isEnabled = settings && settings.enabled;

      const embed = new EmbedBuilder()
        .setColor(isEnabled ? 0x2ecc71 : 0xe74c3c)
        .setTitle('🎙️ Geçici Ses Odası Sistemi Bilgisi')
        .setDescription(
          `• **Durum:** ${isEnabled ? '🟢 Aktif' : '🔴 Devre Dışı'}\n` +
          `• **Oluşturucu Kanal:** ${settings?.creatorChannelId ? `<#${settings.creatorChannelId}>` : '*Ayarlanmadı*'}\n` +
          `• **Kategori:** ${settings?.categoryId ? `<#${settings.categoryId}>` : '*Otomatik*'}\n` +
          `• **Varsayılan İsim:** \`${settings?.defaultName || '{user} Odası'}\`\n` +
          `• **Varsayılan Limit:** \`${settings?.defaultUserLimit ? settings.defaultUserLimit : 'Limitsiz'}\`\n` +
          `• **Kontrol Paneli:** ${settings?.panelEnabled !== false ? '✅ Açık' : '❌ Kapalı'}`
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }
  },
};
