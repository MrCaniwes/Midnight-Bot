const { Events } = require('discord.js');
const { handleInviteDelete } = require('../invites');

module.exports = {
  name: Events.InviteDelete,
  once: false,
  async execute(invite) {
    handleInviteDelete(invite);
  },
};
