const { handleReactionRoleToggle } = require('../reactionroles');

module.exports = {
  name: 'messageReactionAdd',
  once: false,
  async execute(reaction, user) {
    await handleReactionRoleToggle(reaction, user, true);
  },
};
