const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  EmbedBuilder,
  MessageFlags,
} = require('discord.js');
const { getLevelSettings, getUserLevel } = require('../db');
const { calculateLevel, generateProgressBar } = require('../levels');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  // ignore
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Kendi seviyenizi veya etiketlenen üyenin seviye ve XP durumunu görüntüler.')
    .addUserOption((opt) =>
      opt
        .setName('kullanici')
        .setDescription('Seviyesini görmek istediğiniz kullanıcı (İsteğe bağlı)')
        .setRequired(false)
    ),

  async execute(interaction) {
    const targetUser = interaction.options.getUser('kullanici') || interaction.user;
    const guildId = interaction.guild.id;

    const settings = await getLevelSettings(guildId);
    if (!settings.enabled) {
      return interaction.reply({
        content: '🔒 Bu sunucuda seviye ve XP sistemi şu anda devre dışı bırakılmış.',
        flags: MessageFlags?.Ephemeral || 64,
      });
    }

    const userData = await getUserLevel(guildId, targetUser.id);
    const calc = calculateLevel(userData.xp || 0);
    const progressBar = generateProgressBar(calc.percent, 14);

    const levelEmoji = emojis.levelup || '🏆';
    const xpEmoji = '✨';

    // Find next reward role if any
    let nextRewardText = '—';
    if (Array.isArray(settings.rewards) && settings.rewards.length > 0) {
      const sortedRewards = [...settings.rewards].sort((a, b) => a.level - b.level);
      const nextReward = sortedRewards.find((r) => r.level > calc.level);
      if (nextReward) {
        nextRewardText = `<@&${nextReward.roleId}> *(Seviye ${nextReward.level})*`;
      } else {
        nextRewardText = '🏆 Tüm seviye rollerini açtın!';
      }
    }

    // Modern ContainerBuilder (Components V2)
    if (typeof ContainerBuilder !== 'undefined') {
      try {
        const container = new ContainerBuilder().setAccentColor(0x9333ea); // Violet / Purple

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `### ${levelEmoji} Seviye Kartı: ${targetUser.username}\n` +
            `**Sıralama:** \` #${userData.rank || 1} \` • **Mevcut Seviye:** \` Seviye ${calc.level} \`\n` +
            `**Toplam XP:** \` ${(userData.xp || 0).toLocaleString()} XP \``
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `**${xpEmoji} Seviye İlerlemesi:**\n` +
            `\`${progressBar}\` **%${calc.percent}**\n` +
            `*${calc.currentXp.toLocaleString()} / ${calc.neededXp.toLocaleString()} XP (Kalan: ${(calc.neededXp - calc.currentXp).toLocaleString()} XP)*`
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `📊 **Sunucu Aktivite İstatistikleri**\n` +
            `💬 Toplam Mesaj: \` ${(userData.totalMessages || 0).toLocaleString()} \`\n` +
            `🎙️ Ses Süresi: \` ${userData.voiceMinutes || 0} dakika \`\n` +
            `🎁 Sıradaki Rol Ödülü: ${nextRewardText}`
          )
        );

        return await interaction.reply({
          components: [container],
          flags: MessageFlags?.IsComponentsV2 || (1 << 15),
        });
      } catch (err) {
        console.warn('[Rank Command] ContainerBuilder hatası, fallback Embed:', err.message);
      }
    }

    // Embed Fallback
    const embed = new EmbedBuilder()
      .setColor(0x9333ea)
      .setAuthor({
        name: `${targetUser.username} — Seviye Kartı`,
        iconURL: targetUser.displayAvatarURL({ dynamic: true }),
      })
      .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
      .addFields(
        { name: 'Sıralama', value: `#${userData.rank || 1}`, inline: true },
        { name: 'Seviye', value: `\` ${calc.level} \``, inline: true },
        { name: 'Toplam XP', value: `\` ${(userData.xp || 0).toLocaleString()} \``, inline: true },
        {
          name: 'İlerleme',
          value: `\`${progressBar}\` **%${calc.percent}**\n${calc.currentXp} / ${calc.neededXp} XP`,
          inline: false,
        },
        {
          name: 'İstatistikler',
          value: `💬 Mesaj: \`${userData.totalMessages || 0}\` • 🎙️ Ses: \`${userData.voiceMinutes || 0} dk\`\n🎁 Sıradaki Rol: ${nextRewardText}`,
          inline: false,
        }
      )
      .setFooter({ text: `${interaction.guild.name} • Seviye Sistemi` })
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  },
};
