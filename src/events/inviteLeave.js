const { Events } = require('discord.js');
const { handleInviteMemberLeave } = require('../invites');

module.exports = {
  name: Events.GuildMemberRemove,
  once: false,
  async execute(member, client) {
    await handleInviteMemberLeave(member, client);
  },
};
