const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionsBitField,
  MessageFlags,
} = require('discord.js');
const {
  getMiniGameSettings,
  resetWordGame,
  resetBomGame,
} = require('../db');
const {
  trUpper,
  isValidTurkishWordFormat,
  trLower,
  pickRandomTurkishLetter,
  sendWordGameAnnouncement,
  sendBomGameAnnouncement,
} = require('../minigames');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('oyun')
    .setDescription('Kelime Oyunu ve BOM Oyunu durumunu görüntüleyin veya sıfırlayın.')
    .addSubcommand((sub) =>
      sub
        .setName('durum')
        .setDescription('Sunucudaki Kelime Oyunu ve BOM Oyunu istatistiklerini gösterir.')
    )
    .addSubcommand((sub) =>
      sub
        .setName('sifirla')
        .setDescription('Kelime veya BOM oyununu sıfırlar (Yetkili).')
        .addStringOption((opt) =>
          opt
            .setName('oyun')
            .setDescription('Sıfırlanacak oyun')
            .setRequired(true)
            .addChoices(
              { name: 'Kelime Oyunu', value: 'kelime' },
              { name: 'BOM Oyunu', value: 'bom' },
              { name: 'Hepsi', value: 'hepsi' }
            )
        )
        .addStringOption((opt) =>
          opt
            .setName('baslangic_kelimesi')
            .setDescription('Kelime Oyunu için opsiyonel başlangıç kelimesi')
            .setRequired(false)
        )
    ),

  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({
        content: 'Bu komut sadece sunucularda kullanılabilir.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'durum') {
      const settings = await getMiniGameSettings(guildId);

      const wordUsedCount = Array.isArray(settings.wordUsedWords)
        ? settings.wordUsedWords.length
        : 0;

      const embed = new EmbedBuilder()
        .setColor('#18181B')
        .setTitle(`🎮 ${interaction.guild.name} — Sohbet Oyunları`)
        .addFields(
          {
            name: `📝 Kelime Oyunu (${settings.wordEnabled ? 'Aktif' : 'Kapalı'})`,
            value:
              `• **Kanal:** ${settings.wordChannelId ? `<#${settings.wordChannelId}>` : 'Seçilmedi'}\n` +
              `• **Son Kelime:** \`${settings.wordCurrentWord || 'Henüz yok'}\`\n` +
              `• **Beklenen Harf:** \`${settings.wordCurrentLetter ? trUpper(settings.wordCurrentLetter) : 'Serbest'}\`\n` +
              `• **Seri / Rekor:** ${settings.wordStreak || 0} / ${settings.wordHighScore || 0}\n` +
              `• **Kullanılan Kelime:** ${wordUsedCount}`,
            inline: true,
          },
          {
            name: `💣 BOM Oyunu (${settings.bomEnabled ? 'Aktif' : 'Kapalı'})`,
            value:
              `• **Kanal:** ${settings.bomChannelId ? `<#${settings.bomChannelId}>` : 'Seçilmedi'}\n` +
              `• **Mevcut Sayı:** \`${settings.bomCurrentNumber || 0}\`\n` +
              `• **BOM Katı:** \`${settings.bomNumber || 5}\`${settings.bomIncludeDigit ? ' (+rakam içerenler)' : ''}\n` +
              `• **Rekor:** ${settings.bomHighScore || 0}`,
            inline: true,
          }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'sifirla') {
      const member = interaction.member;
      const hasPerm =
        member?.permissions?.has(PermissionsBitField.Flags.ManageChannels) ||
        member?.permissions?.has(PermissionsBitField.Flags.ManageGuild) ||
        member?.permissions?.has(PermissionsBitField.Flags.Administrator);

      if (!hasPerm) {
        return interaction.reply({
          content: '⛔ Bu komutu kullanmak için **Kanalları Yönet** veya **Sunucuyu Yönet** yetkisine sahip olmalısın.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const gameType = interaction.options.getString('oyun', true);
      const startWordInput = interaction.options.getString('baslangic_kelimesi') || '';
      const normalizedStart = trLower(startWordInput.trim());

      if (
        startWordInput &&
        (gameType === 'kelime' || gameType === 'hepsi') &&
        (!isValidTurkishWordFormat(normalizedStart) || normalizedStart.endsWith('ğ'))
      ) {
        return interaction.reply({
          content: '⚠️ Başlangıç kelimesi yalnızca Türkçe harflerden oluşan, en az 2 harfli ve **Ğ** ile bitmeyen tek bir kelime olmalıdır.',
          flags: MessageFlags.Ephemeral,
        });
      }

      let chosenLetter = '';
      if (gameType === 'kelime' || gameType === 'hepsi') {
        chosenLetter = normalizedStart ? '' : pickRandomTurkishLetter();
        const updatedWord = await resetWordGame(guildId, normalizedStart, chosenLetter);
        if (updatedWord.wordEnabled && updatedWord.wordChannelId) {
          await sendWordGameAnnouncement(interaction.client, guildId, updatedWord);
        }
      }
      if (gameType === 'bom' || gameType === 'hepsi') {
        const updatedBom = await resetBomGame(guildId);
        if (updatedBom.bomEnabled && updatedBom.bomChannelId) {
          await sendBomGameAnnouncement(interaction.client, guildId, updatedBom);
        }
      }

      const labelMap = {
        kelime: normalizedStart
          ? `📝 **Kelime Oyunu** sıfırlandı ve başlangıç kelimesi **${normalizedStart}** olarak ayarlandı!`
          : `📝 **Kelime Oyunu** sıfırlandı! Yeni ilk harf: **${trUpper(chosenLetter)}**`,
        bom: '💣 **BOM Oyunu** sıfırlandı! Sayaç **1** ile yeniden başlayabilir.',
        hepsi: '🎮 **Kelime Oyunu** ve **BOM Oyunu** sıfırlandı ve kanallara yeni başlangıç duyurusu gönderildi!',
      };

      return interaction.reply({
        content: labelMap[gameType],
      });
    }
  },
};
