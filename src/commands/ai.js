const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
  EmbedBuilder,
} = require('discord.js');
const { generateAiReply, AI_ASSISTANT_GLOBALLY_DISABLED } = require('../ai');
const { getAiSettings } = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ai')
    .setDescription('Midnight AI yapay zekasına soru sorun veya sohbet edin.')
    .addStringOption((option) =>
      option
        .setName('soru')
        .setDescription('Yapay zekaya sormak istediğiniz soru veya mesaj')
        .setRequired(true)
        .setMaxLength(600)
    ),

  async execute(interaction) {
    if (AI_ASSISTANT_GLOBALLY_DISABLED) {
      return interaction.reply({
        content: '🔒 Yapay Zeka (AI Asistan) modülü sistem genelinde devre dışı bırakılmıştır.',
        ephemeral: true,
      });
    }

    const guildId = interaction.guild?.id;
    if (!guildId) {
      return interaction.reply({
        content: '❌ Bu komut yalnızca sunucularda kullanılabilir.',
        ephemeral: true,
      });
    }

    const settings = await getAiSettings(guildId);
    if (!settings || settings.enabled === false) {
      return interaction.reply({
        content: '🔒 Bu sunucuda Midnight AI sistemi yönetici tarafından devre dışı bırakılmış.',
        ephemeral: true,
      });
    }

    const question = interaction.options.getString('soru');

    // Düşünüyor...
    await interaction.deferReply();

    const result = await generateAiReply({
      guildId,
      prompt: question,
      user: interaction.user,
      member: interaction.member,
      guildOwnerId: interaction.guild?.ownerId,
      botUsername: interaction.client.user.username,
      botDisplayName: interaction.guild?.members?.me?.displayName || interaction.client.user.displayName,
    });

    if (!result.success) {
      return interaction.editReply({
        content: `⚠️ **Yapay Zeka Hatası:** ${result.error || 'Bilinmeyen bir hata oluştu.'}`,
      });
    }

    // AI Tool / Eylem çağrısı mı? (Rol verme, susturma, banlama vb.)
    if (result.toolCalls && result.toolCalls.length > 0) {
      const { executeAiToolCall } = require('../aiActions');
      const msgs = [];
      for (const call of result.toolCalls) {
        const actionRes = await executeAiToolCall(call, interaction);
        if (actionRes && actionRes.message) {
          msgs.push(actionRes.message);
        }
      }
      return interaction.editReply({
        content: msgs.join('\n') || 'İşlem tamamlandı.',
      });
    }

    const answer = result.text;

    // Discord Components V2 Container veya şık Markdown formatında yanıt
    if (typeof ContainerBuilder !== 'undefined') {
      try {
        const container = new ContainerBuilder()
          .setAccentColor('#6366F1')
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`> 💬 **${interaction.user.username}:** *${question.substring(0, 150)}${question.length > 150 ? '...' : ''}*`)
          )
          .addSeparatorComponents(
            new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize?.Small ?? 1 })
          )
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(answer)
          )
          .addSeparatorComponents(
            new SeparatorBuilder({ divider: false, spacing: SeparatorSpacingSize?.Small ?? 1 })
          )
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`-# 🤖 Midnight AI • ${result.model || 'Gemini Flash'}`)
          );

        return interaction.editReply({
          components: [container],
          flags: MessageFlags?.IsComponentsV2 ?? 32768,
        });
      } catch {}
    }

    // Fallback: Embed
    const embed = new EmbedBuilder()
      .setColor('#6366F1')
      .setAuthor({
        name: `Midnight AI (${result.model || 'Gemini Flash'})`,
        iconURL: interaction.client.user.displayAvatarURL(),
      })
      .setDescription(`> 💬 **Soru:** *${question}*\n\n${answer}`)
      .setFooter({
        text: `İsteyen: ${interaction.user.tag}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};
