const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  EmbedBuilder,
} = require('discord.js');
const {
  getInviteSettings,
  saveInviteSettings,
  getUserInviteStats,
  updateUserInviteStats,
  resetGuildInvites,
  getInviteLeaderboard,
} = require('../db');
const { checkInviteRewards } = require('../invites');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('davet')
    .setDescription('✉️ Davet takip ve istatistik sistemini yönetir.')
    .addSubcommand((sub) =>
      sub
        .setName('istatistik')
        .setDescription('Bir kullanıcının davet istatistiklerini görüntüler.')
        .addUserOption((opt) =>
          opt
            .setName('kullanici')
            .setDescription('İstatistikleri görüntülenecek kullanıcı (Boş bırakılırsa kendiniz)')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('liderlik')
        .setDescription('Sunucuda en çok davet yapan üyelerin sıralamasını gösterir.')
    )
    .addSubcommand((sub) =>
      sub
        .setName('oduller')
        .setDescription('Sunucuda belirlenen davet rol ödüllerini listeler.')
    )
    .addSubcommand((sub) =>
      sub
        .setName('ekle')
        .setDescription('Bir kullanıcıya bonus davet ekler (Yetkili).')
        .addUserOption((opt) =>
          opt
            .setName('kullanici')
            .setDescription('Bonus davet verilecek kullanıcı')
            .setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('miktar')
            .setDescription('Eklenecek davet sayısı')
            .setMinValue(1)
            .setMaxValue(1000)
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('cikar')
        .setDescription('Bir kullanıcının davet sayısını azaltır (Yetkili).')
        .addUserOption((opt) =>
          opt
            .setName('kullanici')
            .setDescription('Daveti azaltılacak kullanıcı')
            .setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('miktar')
            .setDescription('Çıkarılacak davet sayısı')
            .setMinValue(1)
            .setMaxValue(1000)
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('sifirla')
        .setDescription('Bir kullanıcının veya tüm sunucunun davetlerini sıfırlar (Yönetici).')
        .addUserOption((opt) =>
          opt
            .setName('kullanici')
            .setDescription('Sıfırlanacak kullanıcı (Seçilmezse tüm sunucu sıfırlanır)')
            .setRequired(false)
        )
    ),

  async execute(interaction, client) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    // ==========================================
    // 1. İSTATİSTİK
    // ==========================================
    if (sub === 'istatistik') {
      const targetUser = interaction.options.getUser('kullanici') || interaction.user;
      const stats = await getUserInviteStats(guildId, targetUser.id);
      const settings = await getInviteSettings(guildId);

      const regular = stats.regular || 0;
      const fake = stats.fake || 0;
      const left = stats.left || 0;
      const bonus = stats.bonus || 0;
      const total = stats.total ?? Math.max(0, regular + bonus - left - fake);

      // Sonraki ödül hesabı
      let nextRewardText = 'Tanımlı ödül bulunmuyor.';
      if (Array.isArray(settings.rewards) && settings.rewards.length > 0) {
        const sortedRewards = [...settings.rewards].sort((a, b) => (a.count || 0) - (b.count || 0));
        const nextReward = sortedRewards.find((r) => (r.count || 0) > total);
        if (nextReward) {
          const remaining = (nextReward.count || 0) - total;
          nextRewardText = `<@&${nextReward.roleId}> rolü için **${remaining}** davet kaldı!`;
        } else {
          nextRewardText = '🏆 Tüm davet ödüllerine ulaştınız!';
        }
      }

      const embed = new EmbedBuilder()
        .setTitle(`✉️ ${targetUser.username} • Davet İstatistikleri`)
        .setColor('#5865F2')
        .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
        .setDescription(
          `**Toplam Geçerli Davet:** \`${total}\`\n` +
          `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
          `✅ **Normal Katılım:** \`${regular}\`\n` +
          `⚠️ **Sahte / Şüpheli:** \`${fake}\`\n` +
          `📤 **Ayrılan:** \`${left}\`\n` +
          `🎁 **Bonus Davet:** \`${bonus}\`\n` +
          `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
          `🎯 **Sonraki Hedef:** ${nextRewardText}`
        )
        .setFooter({
          text: `${interaction.guild.name} • Davet Takip Sistemi`,
          iconURL: interaction.guild.iconURL({ dynamic: true }),
        })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    // ==========================================
    // 2. LİDERLİK TABLOSU
    // ==========================================
    if (sub === 'liderlik') {
      const topList = await getInviteLeaderboard(guildId, 10);

      if (topList.length === 0) {
        return interaction.reply({
          content: 'ℹ️ Henüz sunucuda kaydedilmiş geçerli bir davet istatistiği bulunmuyor.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
      const lines = topList.map((item, index) => {
        const medal = medals[index] || `${index + 1}.`;
        const total = item.total || 0;
        const reg = item.regular || 0;
        const lft = item.left || 0;
        const bns = item.bonus || 0;
        return `${medal} <@${item.userId}> — **${total}** Davet *(+${reg} / -${lft} / 🎁${bns})*`;
      });

      const embed = new EmbedBuilder()
        .setTitle(`🏆 ${interaction.guild.name} • Davet Liderlik Tablosu`)
        .setColor('#F1C40F')
        .setDescription(lines.join('\n\n'))
        .setFooter({
          text: 'Net Davet = Normal + Bonus - Ayrılan - Sahte',
          iconURL: interaction.guild.iconURL({ dynamic: true }),
        })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    // ==========================================
    // 3. ROL ÖDÜLLERİ LİSTESİ
    // ==========================================
    if (sub === 'oduller') {
      const settings = await getInviteSettings(guildId);
      const rewards = settings.rewards || [];

      if (rewards.length === 0) {
        return interaction.reply({
          content: 'ℹ️ Bu sunucuda henüz tanımlanmış bir davet rol ödülü bulunmuyor. Yönetim paneli üzerinden ödül ekleyebilirsiniz.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const sorted = [...rewards].sort((a, b) => (a.count || 0) - (b.count || 0));
      const list = sorted.map((r) => `🎁 **${r.count} Davet:** <@&${r.roleId}> (${r.roleName || 'Rol'})`);

      const embed = new EmbedBuilder()
        .setTitle(`🎁 ${interaction.guild.name} • Davet Rol Ödülleri`)
        .setColor('#8B5CF6')
        .setDescription(list.join('\n\n'))
        .setFooter({
          text: 'Belirlenen davet sayısına ulaştığınızda rolünüz otomatik tanımlanır.',
        })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    // ==========================================
    // 4. BONUS DAVET EKLE (YETKİLİ)
    // ==========================================
    if (sub === 'ekle') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          content: '❌ Bu komutu kullanabilmek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const target = interaction.options.getUser('kullanici', true);
      const amount = interaction.options.getInteger('miktar', true);

      const updated = await updateUserInviteStats(guildId, target.id, { bonusChange: amount });

      // Ödül kontrolü
      const settings = await getInviteSettings(guildId);
      if (Array.isArray(settings.rewards)) {
        await checkInviteRewards(interaction.guild, target.id, updated.total, settings.rewards);
      }

      return interaction.reply({
        content: `✅ <@${target.id}> kullanıcısına **+${amount}** bonus davet eklendi! Yeni Toplam Daveti: **${updated.total}**`,
      });
    }

    // ==========================================
    // 5. BONUS DAVET ÇIKAR (YETKİLİ)
    // ==========================================
    if (sub === 'cikar') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          content: '❌ Bu komutu kullanabilmek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const target = interaction.options.getUser('kullanici', true);
      const amount = interaction.options.getInteger('miktar', true);

      const updated = await updateUserInviteStats(guildId, target.id, { bonusChange: -amount });

      return interaction.reply({
        content: `✅ <@${target.id}> kullanıcısından **-${amount}** davet çıkarıldı. Yeni Toplam Daveti: **${updated.total}**`,
      });
    }

    // ==========================================
    // 6. DAVETLERİ SIFIRLA (YÖNETİCİ)
    // ==========================================
    if (sub === 'sifirla') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({
          content: '❌ Bu komutu kullanabilmek için **Yönetici (Administrator)** yetkisine sahip olmalısınız.',
          flags: MessageFlags.Ephemeral,
        });
      }

      const target = interaction.options.getUser('kullanici');
      if (target) {
        await resetGuildInvites(guildId, target.id);
        return interaction.reply({
          content: `🧹 <@${target.id}> kullanıcısının tüm davet verileri başarıyla sıfırlandı.`,
        });
      } else {
        await resetGuildInvites(guildId, null);
        return interaction.reply({
          content: `🧹 Sunucudaki **tüm üyelerin** davet geçmişi ve istatistikleri başarıyla sıfırlandı.`,
        });
      }
    }
  },
};
