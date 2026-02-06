'use strict';

/**
 * Detect terminal color support level.
 * @param {object} [env] - Environment variables (defaults to process.env)
 * @returns {1 | 2 | 3} Color level: 3=truecolor, 2=256color, 1=basic
 */
function detectColorLevel(env) {
  if (env === undefined) {
    env = process.env;
  }

  const colorterm = (env.COLORTERM || '').toLowerCase();
  if (colorterm === 'truecolor' || colorterm === '24bit') {
    return 3;
  }

  const term = (env.TERM || '').toLowerCase();
  if (term.includes('256color')) {
    return 2;
  }

  return 1;
}

module.exports = { detectColorLevel };
