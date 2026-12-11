const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const {
  getWarningSettings,
  addUserWarning,
  getUserWarnings,
} = require('./db');

const ACTION_LABELS = {
  TIMEOUT: 'Zaman Aşımı (Timeout)',
  JAIL: 'Jail Rolü',
  KICK: 'Sunucudan Atma (Kick)',
  BAN: 'Kalıcı Yasaklama (Ban)',
};

async function issueWarning({ client, guild, targetMember, moderatorUser, reason }) {
  if (!guild || !targetMember) {
    throw new Error('Geçersiz sunucu veya hedef üye.');
  }

  const settings = await getWarningSettings(guild.id);
  const cleanReason = String(reason || 'Sebep belirtilmedi').trim().slice(0, 500);

  const targetUser = targetMember.user || targetMember;
  const warning = await addUserWarning(guild.id, {
    userId: targetUser.id,
    username: targetUser.username || targetUser.tag || '',
    moderatorId: moderatorUser?.id || client?.user?.id || 'system',
    moderatorName: moderatorUser?.username || moderatorUser?.tag || 'Yetkili',
    reason: cleanReason,
  });

  const allWarnings = await getUserWarnings(guild.id, targetUser.id);
  const activeCount = allWarnings.length;

  let appliedAction = null;
  const matchingRule = Array.isArray(settings.rules)
    ? settings.rules.find((r) => Number(r.threshold) === activeCount)
    : null;

  if (matchingRule && targetMember.id) {
    const me = guild.members?.me || (await guild.members?.fetchMe?.().catch(() => null));
    const action = String(matchingRule.action || '').toUpperCase();
    const durationMin = Math.max(1, Number(matchingRule.durationMinutes) || 60);

    try {
      if (action === 'TIMEOUT' && typeof targetMember.timeout === 'function') {
        if (targetMember.moderatable !== false) {
          await targetMember.timeout(
            Math.min(durationMin, 40320) * 60 * 1000,
            `Otomatik Uyarı Kuralı (${activeCount} uyarı): ${cleanReason}`
          );
          appliedAction = `${ACTION_LABELS.TIMEOUT} (${durationMin} dk)`;
        }
      } else if (action === 'JAIL' && settings.jailRoleId && targetMember.roles?.add) {
        const jailRole = guild.roles?.cache?.get(settings.jailRoleId);
        if (
          jailRole &&
          me?.permissions?.has(PermissionsBitField.Flags.ManageRoles) &&
          jailRole.position < me.roles.highest.position
        ) {
          await targetMember.roles.add(
            jailRole.id,
            `Otomatik Uyarı Kuralı (${activeCount} uyarı)`
          );
          appliedAction = ACTION_LABELS.JAIL;
        }
      } else if (action === 'KICK' && typeof targetMember.kick === 'function') {
        if (targetMember.kickable !== false) {
          await targetMember.kick(`Otomatik Uyarı Kuralı (${activeCount} uyarı): ${cleanReason}`);
          appliedAction = ACTION_LABELS.KICK;
        }
      } else if (action === 'BAN' && typeof targetMember.ban === 'function') {
        if (targetMember.bannable !== false) {
          await targetMember.ban({
            reason: `Otomatik Uyarı Kuralı (${activeCount} uyarı): ${cleanReason}`,
          });
          appliedAction = ACTION_LABELS.BAN;
        }
      }
    } catch (punishErr) {
      console.warn('[WARNINGS] Otomatik ceza uygulanamadı:', punishErr.message);
    }
  }

  let dmSent = false;
  if (settings.dmNotify && typeof targetUser.send === 'function') {
    const dmEmbed = new EmbedBuilder()
      .setColor('#F59E0B')
      .setTitle(`⚠️ ${guild.name} — Uyarı Aldınız`)
      .addFields(
        { name: 'Sebep', value: cleanReason },
        { name: 'Aktif Uyarı Sayısı', value: `${activeCount}`, inline: true },
        ...(appliedAction ? [{ name: 'Uygulanan Yaptırım', value: appliedAction, inline: true }] : [])
      )
      .setFooter({ text: `Kayıt ID: ${warning.id}` })
      .setTimestamp();

    await targetUser.send({ embeds: [dmEmbed] }).then(() => {
      dmSent = true;
    }).catch(() => {});
  }

  if (settings.logChannelId && guild.channels) {
    const logChannel =
      guild.channels.cache?.get(settings.logChannelId) ||
      (await guild.channels.fetch?.(settings.logChannelId).catch(() => null));
    if (logChannel && logChannel.guildId === guild.id && logChannel.isTextBased?.()) {
      const logEmbed = new EmbedBuilder()
        .setColor(appliedAction ? '#EF4444' : '#F59E0B')
        .setTitle('⚠️ Üye Uyarıldı (Sicil İşlendi)')
        .addFields(
          { name: 'Kullanıcı', value: `<@${targetUser.id}> (\`${targetUser.id}\`)`, inline: true },
          {
            name: 'Yetkili',
            value: moderatorUser ? `<@${moderatorUser.id}>` : 'Web Panel',
            inline: true,
          },
          { name: 'Toplam Uyarı', value: `${activeCount}`, inline: true },
          { name: 'Sebep', value: cleanReason },
          ...(appliedAction
            ? [{ name: '⚖️ Otomatik Yaptırım', value: appliedAction }]
            : [])
        )
        .setFooter({ text: `Uyarı ID: ${warning.id}` })
        .setTimestamp();

      await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
    }
  }

  return {
    warning,
    activeCount,
    appliedAction,
    dmSent,
  };
}

module.exports = {
  ACTION_LABELS,
  issueWarning,
};
