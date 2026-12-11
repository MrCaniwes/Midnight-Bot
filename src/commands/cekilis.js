const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
} = require('discord.js');
const { getGiveaways } = require('../db');
const {
  parseDurationMs,
  createAndPostGiveaway,
  endGiveaway,
  rerollGiveaway,
} = require('../giveaways');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cekilis')
    .setDescription('Sunucuda şartlı ve süreli çekilişler başlatın ve yönetin.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('baslat')
        .setDescription('Yeni bir çekiliş başlatır.')
        .addStringOption((opt) =>
          opt
            .setName('odul')
            .setDescription('Çekiliş ödülü (Örn: Nitro Classic, 50.000 Coin)')
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('sure')
            .setDescription('Süre (Örn: 15m, 2h, 1d veya dakika)')
            .setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('kazanan')
            .setDescription('Kazanan kişi sayısı (Varsayılan: 1)')
            .setMinValue(1)
            .setMaxValue(20)
        )
        .addChannelOption((opt) =>
          opt
            .setName('kanal')
            .setDescription('Çekilişin gönderileceği kanal (Boşsa mevcut kanal)')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        )
        .addRoleOption((opt) =>
          opt
            .setName('gerekli_rol')
            .setDescription('Katılmak için sahip olunması gereken rol (Opsiyonel)')
        )
        .addIntegerOption((opt) =>
          opt
            .setName('min_seviye')
            .setDescription('Katılım için minimum seviye şartı (Opsiyonel)')
            .setMinValue(0)
            .setMaxValue(500)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('ucret')
            .setDescription('Katılım ücreti - ekonomi cüzdanından düşer (Opsiyonel)')
            .setMinValue(0)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('bitir')
        .setDescription('Aktif bir çekilişi vaktinden önce sonuçlandırır.')
        .addStringOption((opt) =>
          opt
            .setName('id')
            .setDescription('Çekiliş ID (Çekiliş kartının altında yazar)')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('reroll')
        .setDescription('Bitmiş bir çekiliş için yeni kazanan(lar) seçer.')
        .addStringOption((opt) =>
          opt
            .setName('id')
            .setDescription('Çekiliş ID (Çekiliş kartının altında yazar)')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('liste')
        .setDescription('Sunucudaki son ve aktif çekilişleri listeler.')
    ),

  async execute(interaction) {
    const guildId = interaction.guildId;
    const sub = interaction.options.getSubcommand();

    if (sub === 'baslat') {
      const prize = interaction.options.getString('odul');
      const sureRaw = interaction.options.getString('sure');
      const winnerCount = interaction.options.getInteger('kazanan') || 1;
      const targetChannel =
        interaction.options.getChannel('kanal') || interaction.channel;
      const requiredRole = interaction.options.getRole('gerekli_rol');
      const minLevel = interaction.options.getInteger('min_seviye') || 0;
      const entryCost = interaction.options.getInteger('ucret') || 0;

      const durationMs = parseDurationMs(sureRaw);
      if (!durationMs) {
        return interaction.reply({
          content:
            '❌ Geçersiz süre formatı! Örnekler: `15m`, `2h`, `3d` veya `30` (dakika).',
          flags: MessageFlags.Ephemeral,
        });
      }

      try {
        const created = await createAndPostGiveaway(interaction.client, {
          guildId,
          channelId: targetChannel.id,
          prize,
          winnerCount,
          durationMs,
          hostUserId: interaction.user.id,
          requiredRoleId: requiredRole?.id || null,
          minLevel,
          entryCost,
        });

        return interaction.reply({
          content: `✅ **${created.prize}** çekilişi <#${targetChannel.id}> kanalında başlatıldı! (ID: \`${created.id}\`)`,
          flags: MessageFlags.Ephemeral,
        });
      } catch (err) {
        return interaction.reply({
          content: `❌ Çekiliş başlatılamadı: ${err.message}`,
          flags: MessageFlags.Ephemeral,
        });
      }
    }

    if (sub === 'bitir') {
      const id = interaction.options.getString('id').trim();
      const res = await endGiveaway(interaction.client, id);
      if (!res.success) {
        return interaction.reply({
          content: `❌ ${res.error}`,
          flags: MessageFlags.Ephemeral,
        });
      }
      return interaction.reply({
        content: `✅ Çekiliş (\`${id}\`) sonuçlandırıldı!`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'reroll') {
      const id = interaction.options.getString('id').trim();
      const res = await rerollGiveaway(interaction.client, id);
      if (!res.success) {
        return interaction.reply({
          content: `❌ ${res.error}`,
          flags: MessageFlags.Ephemeral,
        });
      }
      return interaction.reply({
        content: `🔁 Reroll tamamlandı! Yeni kazananlar: ${res.winners.map((w) => `<@${w}>`).join(', ')}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'liste') {
      const list = await getGiveaways(guildId);
      const container = new ContainerBuilder().setAccentColor(0x5865f2);
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### 🎉 Sunucu Çekilişleri (${list.length})`
        )
      );
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

      if (list.length === 0) {
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            '*Henüz hiç çekiliş başlatılmamış.*'
          )
        );
      } else {
        const lines = list.slice(0, 10).map((g) => {
          const badge = g.status === 'ACTIVE' ? '🟢 Aktif' : '⚪ Bitti';
          const endUnix = Math.floor(new Date(g.endAt).getTime() / 1000);
          return `• ${badge} **${g.prize}** — <#${g.channelId}> • Katılım: \`${(g.entries || []).length}\` • <t:${endUnix}:R>\n  ID: \`${g.id}\``;
        });
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(lines.join('\n'))
        );
      }

      return interaction.reply({
        components: [container],
        flags: MessageFlags?.IsComponentsV2 || 1 << 15,
      });
    }
  },
};
