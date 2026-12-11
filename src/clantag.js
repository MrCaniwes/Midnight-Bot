const Discord = require('discord.js');
const {
  EmbedBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = Discord;
const { getClanTagSettings } = require('./db');

/**
 * Kullanıcının klan/isim tagını kontrol edip rol ataması ve log bildirimini yönetir.
 * @param {import('discord.js').GuildMember} member
 * @param {import('discord.js').Client} client
 * @param {import('discord.js').User|null} forcedUser
 */
async function checkClanTag(member, client, forcedUser = null) {
  if (!member || !member.guild) return;
  const guild = member.guild;
  const user = forcedUser || member.user;
  if (!user || user.bot) return;

  try {
    const settings = await getClanTagSettings(guild.id);
    if (!settings || !settings.enabled || !settings.roleId) return;

    // Hedef rolü bul
    let targetRole = guild.roles.cache.get(settings.roleId);
    if (!targetRole) {
      try {
        targetRole = await guild.roles.fetch(settings.roleId);
      } catch {}
    }
    if (!targetRole) return;

    // Botun rol verme yetkisi var mı?
    const botMember = guild.members.me || (await guild.members.fetchMe().catch(() => null));
    if (!botMember || !botMember.permissions.has('ManageRoles')) return;
    if (targetRole.position >= botMember.roles.highest.position) return;

    // 1. Klan Etiketi (Guild Identity / Primary Guild Tag)
    let hasClanTag = false;
    if (settings.checkClanTag) {
      hasClanTag =
        user.primaryGuild?.identityGuildId === guild.id &&
        Boolean(user.primaryGuild?.identityEnabled);
    }

    // 2. İsim / Sembol Tagı (Metin bazlı tag)
    let hasNameTag = false;
    if (settings.checkNameTag && settings.tagText) {
      const tag = settings.tagText.trim();
      if (tag) {
        hasNameTag =
          Boolean(member.displayName && member.displayName.includes(tag)) ||
          Boolean(user.username && user.username.includes(tag)) ||
          Boolean(user.globalName && user.globalName.includes(tag));
      }
    }

    const hasTag = hasClanTag || hasNameTag;
    const hasRole = member.roles.cache.has(targetRole.id);

    // LOG KANALI
    let logChannel = null;
    if (settings.logChannelId) {
      logChannel = guild.channels.cache.get(settings.logChannelId) ||
        (await guild.channels.fetch(settings.logChannelId).catch(() => null));
    }

    const avatarUrl = user.displayAvatarURL ? user.displayAvatarURL({ dynamic: true, size: 256 }) : null;

    // DURUM 1: Tag var ama rolü yok -> Rol Ver ve Logla
    if (hasTag && !hasRole) {
      await member.roles.add(targetRole).catch((err) => {
        console.warn(`⚠️ [Klan Tag] Rol verme hatası (${user.username}):`, err.message);
      });
      console.log(`✅ [Klan Tag] ${user.username} etiketi aldı ve @${targetRole.name} rolü eklendi (${guild.name}).`);

      if (logChannel && logChannel.isTextBased()) {
        const title = settings.addMessageTitle || '🎗️ Sunucu Etiketi Alındı!';
        let desc = settings.addMessageDesc || '<kullanıcı> sunucu etiketimizi profiline eklediği için yetkilendirildi.';
        desc = desc
          .replace(/<kullanıcı>/gi, `<@${user.id}>`)
          .replace(/{kullanıcı}/gi, `<@${user.id}>`)
          .replace(/{kullanıcıadı}/gi, user.username)
          .replace(/{sunucuadı}/gi, guild.name);

        const colorInt = 0x2ECC71; // Yeşil

        let sent = false;
        if (settings.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined') {
          try {
            const container = new ContainerBuilder().setAccentColor(colorInt);
            container.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `### ${title}\n\n${desc}\n\n• **Kullanıcı:** <@${user.id}> (\`${user.id}\`)\n• **Verilen Rol:** <@&${targetRole.id}>`
              )
            );
            container.addSeparatorComponents(
              new SeparatorBuilder({ divider: false, spacing: SeparatorSpacingSize?.Small ?? 1 })
            );
            container.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`Kullanıcı ID: ${user.id}`)
            );

            await logChannel.send({
              components: [container],
              flags: MessageFlags?.IsComponentsV2 ?? 32768,
              allowedMentions: { parse: [] },
            });
            sent = true;
          } catch (e) {
            sent = false;
          }
        }

        if (!sent) {
          const embed = new EmbedBuilder()
            .setColor(colorInt)
            .setAuthor({ name: title || '🎗️ Sunucu Etiketi' })
            .setDescription(desc)
            .setThumbnail(avatarUrl)
            .addFields({ name: 'Verilen Rol', value: `<@&${targetRole.id}>` })
            .setFooter({ text: `Kullanıcı ID: ${user.id}` })
            .setTimestamp(new Date(Date.now() - 10800000));

          await logChannel.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => {});
        }
      }
    }
    // DURUM 2: Tag yok ama rolü var -> Rolü Al ve Logla
    else if (!hasTag && hasRole) {
      await member.roles.remove(targetRole).catch((err) => {
        console.warn(`⚠️ [Klan Tag] Rol alma hatası (${user.username}):`, err.message);
      });
      console.log(`✅ [Klan Tag] ${user.username} etiketini çıkardı, @${targetRole.name} rolü alındı (${guild.name}).`);

      if (logChannel && logChannel.isTextBased()) {
        const title = settings.removeMessageTitle || '🎗️ Sunucu Etiketi Çıkarıldı';
        let desc = settings.removeMessageDesc || '<kullanıcı> sunucu etiketini profilinden çıkardığı için yetkileri alındı.';
        desc = desc
          .replace(/<kullanıcı>/gi, `<@${user.id}>`)
          .replace(/{kullanıcı}/gi, `<@${user.id}>`)
          .replace(/{kullanıcıadı}/gi, user.username)
          .replace(/{sunucuadı}/gi, guild.name);

        const colorInt = 0xE74C3C; // Kırmızı

        let sent = false;
        if (settings.messageType === 'CONTAINER' && typeof ContainerBuilder !== 'undefined') {
          try {
            const container = new ContainerBuilder().setAccentColor(colorInt);
            container.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `### ${title}\n\n${desc}\n\n• **Kullanıcı:** <@${user.id}> (\`${user.id}\`)\n• **Alınan Rol:** <@&${targetRole.id}>`
              )
            );
            container.addSeparatorComponents(
              new SeparatorBuilder({ divider: false, spacing: SeparatorSpacingSize?.Small ?? 1 })
            );
            container.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`Kullanıcı ID: ${user.id}`)
            );

            await logChannel.send({
              components: [container],
              flags: MessageFlags?.IsComponentsV2 ?? 32768,
              allowedMentions: { parse: [] },
            });
            sent = true;
          } catch (e) {
            sent = false;
          }
        }

        if (!sent) {
          const embed = new EmbedBuilder()
            .setColor(colorInt)
            .setAuthor({ name: title || '🎗️ Sunucu Etiketi' })
            .setDescription(desc)
            .setThumbnail(avatarUrl)
            .addFields({ name: 'Alınan Rol', value: `<@&${targetRole.id}>` })
            .setFooter({ text: `Kullanıcı ID: ${user.id}` })
            .setTimestamp(new Date(Date.now() - 10800000));

          await logChannel.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => {});
        }
      }
    }
  } catch (err) {
    console.error(`[checkClanTag Hatası] (${member.id}):`, err);
  }
}

module.exports = {
  checkClanTag,
};
