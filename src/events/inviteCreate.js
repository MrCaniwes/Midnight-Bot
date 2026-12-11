const { Events } = require('discord.js');
const { handleInviteCreate } = require('../invites');

module.exports = {
  name: Events.InviteCreate,
  once: false,
  async execute(invite) {
    handleInviteCreate(invite);
  },
};
