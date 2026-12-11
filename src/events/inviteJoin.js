const { Events } = require('discord.js');
const { handleInviteMemberJoin } = require('../invites');

module.exports = {
  name: Events.GuildMemberAdd,
  once: false,
  async execute(member, client) {
    await handleInviteMemberJoin(member, client);
  },
};
