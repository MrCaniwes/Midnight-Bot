const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  EmbedBuilder,
} = require('discord.js');
const { getUserLevel, setUserLevelOrXp, addUserXp } = require('../db');
const { calculateLevel } = require('../levels');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('seviye-yonet')
    .setDescription('Yetkili: Kullanıcıların seviye ve XP değerlerini yönetir.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('ekle')
        .setDescription('Kullanıcıya XP ekler.')
        .addUserOption((o) => o.setName('kullanici').setDescription('Hedef kullanıcı').setRequired(true))
        .addIntegerOption((o) => o.setName('xp').setDescription('Eklenecek XP miktarı').setMinValue(1).setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('cikar')
        .setDescription('Kullanıcıdan XP çıkarır.')
        .addUserOption((o) => o.setName('kullanici').setDescription('Hedef kullanıcı').setRequired(true))
        .addIntegerOption((o) => o.setName('xp').setDescription('Çıkarılacak XP miktarı').setMinValue(1).setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('ayarla')
        .setDescription('Kullanıcının seviyesini doğrudan belirler.')
        .addUserOption((o) => o.setName('kullanici').setDescription('Hedef kullanıcı').setRequired(true))
        .addIntegerOption((o) => o.setName('seviye').setDescription('Yeni seviye').setMinValue(0).setMaxValue(200).setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('sifirla')
        .setDescription('Kullanıcının seviye ve XP verilerini sıfırlar.')
        .addUserOption((o) => o.setName('kullanici').setDescription('Hedef kullanıcı').setRequired(true))
    ),

  async execute(interaction) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: '❌ Bu komutu kullanabilmek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.',
        flags: MessageFlags?.Ephemeral || 64,
      });
    }

    const sub = interaction.options.getSubcommand();
    const targetUser = interaction.options.getUser('kullanici');
    const guildId = interaction.guild.id;

    const current = await getUserLevel(guildId, targetUser.id);
    let newXp = current.xp || 0;
    let newLevel = current.level || 0;
    let desc = '';

    if (sub === 'ekle') {
      const amount = interaction.options.getInteger('xp');
      newXp += amount;
      const calc = calculateLevel(newXp);
      newLevel = calc.level;
      await setUserLevelOrXp(guildId, targetUser.id, { level: newLevel, xp: newXp });
      desc = `✅ <@${targetUser.id}> kullanıcısına **+${amount.toLocaleString()} XP** eklendi!\n**Yeni Durum:** Seviye \`${newLevel}\` • Toplam \`${newXp.toLocaleString()} XP\``;
    } else if (sub === 'cikar') {
      const amount = interaction.options.getInteger('xp');
      newXp = Math.max(0, newXp - amount);
      const calc = calculateLevel(newXp);
      newLevel = calc.level;
      await setUserLevelOrXp(guildId, targetUser.id, { level: newLevel, xp: newXp });
      desc = `🔻 <@${targetUser.id}> kullanıcısından **-${amount.toLocaleString()} XP** çıkarıldı!\n**Yeni Durum:** Seviye \`${newLevel}\` • Toplam \`${newXp.toLocaleString()} XP\``;
    } else if (sub === 'ayarla') {
      const targetLvl = interaction.options.getInteger('seviye');
      newLevel = targetLvl;
      // Formula inverse approximate base xp
      let needed = 0;
      for (let i = 0; i < targetLvl; i++) {
        needed += 5 * (i * i) + 50 * i + 100;
      }
      newXp = needed;
      await setUserLevelOrXp(guildId, targetUser.id, { level: newLevel, xp: newXp });
      desc = `🎯 <@${targetUser.id}> kullanıcısının seviyesi doğrudan **${newLevel}** olarak ayarlandı! (Taban XP: \`${newXp.toLocaleString()}\`)`;
    } else if (sub === 'sifirla') {
      await setUserLevelOrXp(guildId, targetUser.id, { level: 0, xp: 0 });
      desc = `🔄 <@${targetUser.id}> kullanıcısının seviye ve XP verileri tamamen sıfırlandı.`;
    }

    if (typeof ContainerBuilder !== 'undefined') {
      try {
        const container = new ContainerBuilder().setAccentColor(0x22c55e); // Green
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`### ⚙️ Seviye Yönetim İşlemi\n${desc}`)
        );
        return await interaction.reply({
          components: [container],
          flags: MessageFlags?.IsComponentsV2 || (1 << 15),
        });
      } catch (e) {
        // Fallback
      }
    }

    return interaction.reply({ content: desc });
  },
};
