const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
} = require('discord.js');
const { getLevelSettings, getLevelLeaderboard } = require('../db');

let emojis = {};
try {
  emojis = require('../emojiler.json');
} catch (e) {
  // ignore
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('liderlik')
    .setDescription('Sunucunun en yüksek seviye ve XP sıralamasını görüntüler.'),

  async execute(interaction) {
    const guildId = interaction.guild.id;

    const settings = await getLevelSettings(guildId);
    if (!settings.enabled) {
      return interaction.reply({
        content: '🔒 Bu sunucuda seviye ve XP sistemi şu anda devre dışı bırakılmış.',
        flags: MessageFlags?.Ephemeral || 64,
      });
    }

    const leaderboard = await getLevelLeaderboard(guildId, 10);
    if (!leaderboard || leaderboard.length === 0) {
      return interaction.reply({
        content: '📊 Henüz hiç kimse XP veya seviye kazanmamış. İlk mesajı yazarak yarışa başla!',
        flags: MessageFlags?.Ephemeral || 64,
      });
    }

    const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

    const rowsText = leaderboard
      .map((entry, idx) => {
        const medal = medals[idx] || `\` #${idx + 1} \``;
        return `${medal} <@${entry.userId}>\n┗ **Seviye ${entry.level}** • \`${entry.xp.toLocaleString()} XP\` • 💬 \`${entry.totalMessages || 0}\` msj • 🎙️ \`${entry.voiceMinutes || 0} dk\``;
      })
      .join('\n\n');

    const webUrl = process.env.APP_URL || 'https://midnight.mrcaniwes.store';
    const leaderboardUrl = `${webUrl}/leaderboard/${guildId}`;

    const linkRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('🌐 Web Liderlik Sıralaması')
        .setStyle(ButtonStyle.Link)
        .setURL(leaderboardUrl)
    );

    // Modern ContainerBuilder (Components V2)
    if (typeof ContainerBuilder !== 'undefined') {
      try {
        const container = new ContainerBuilder().setAccentColor(0xf59e0b); // Amber / Gold

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# 🏆 ${interaction.guild.name} — Seviye Sıralaması\n` +
            `Sunucunun en aktif ilk 10 üyesi aşağıda listelenmiştir:`
          )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(rowsText)
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `*💡 Detaylı istatistikler ve ekonomi sıralaması için aşağıdaki web butonunu kullanabilirsiniz.*`
          )
        );

        container.addActionRowComponents(linkRow);

        return await interaction.reply({
          components: [container],
          flags: MessageFlags?.IsComponentsV2 || (1 << 15),
        });
      } catch (err) {
        console.warn('[Liderlik Command] ContainerBuilder hatası, fallback Embed:', err.message);
      }
    }

    // Embed Fallback
    const embed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle(`🏆 ${interaction.guild.name} — Seviye Sıralaması`)
      .setDescription(rowsText)
      .setFooter({ text: `${interaction.guild.name} • Seviye Sıralaması` })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], components: [linkRow] });
  },
};
