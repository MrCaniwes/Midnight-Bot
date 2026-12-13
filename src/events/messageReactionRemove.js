const { handleReactionRoleToggle } = require('../reactionroles');

module.exports = {
  name: 'messageReactionRemove',
  once: false,
  async execute(reaction, user) {
    await handleReactionRoleToggle(reaction, user, false);
  },
};
