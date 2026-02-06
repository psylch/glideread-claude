#!/usr/bin/env node
'use strict';

const { detectColorLevel } = require('../src/terminal-detect');
const { startProxy } = require('../src/pty-proxy');
const { STYLES } = require('../src/renderer');
const { printBanner } = require('../src/banner');

const VERSION = require('../package.json').version;

function printHelp() {
  printBanner();
  const help = `
Usage:
  glideread-claude [options] [-- claude-args...]

Usage:
  glideread-claude [options] [-- claude-args...]

Options:
  --intensity <light|medium|heavy>  Bold intensity (default: medium)
  --style <name>                   Rendering style (default: bold-dim)
                                   Styles: ${STYLES.join(', ')}
  --color-level <1|2|3>            Force color level (default: auto-detect)
  --off                            Passthrough mode, no processing
  -v, --version                    Show version
  -h, --help                       Show this help

Examples:
  glideread-claude                          # Start Claude Code with GlideRead
  glideread-claude --intensity light        # Lighter bold formatting
  glideread-claude --style gradient         # Truecolor gradient style
  glideread-claude -- -p "explain this"     # Pass args to claude
  glideread-claude --off                    # Passthrough (debug)
`.trim();
  console.log(help);
}

// Parse our own args (before --), everything after -- goes to claude
function parseArgs(argv) {
  const opts = {
    intensity: 'medium',
    style: 'bold-dim',
    colorLevel: null, // null = auto-detect
    off: false,
    claudeArgs: [],
  };

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];

    if (arg === '--') {
      opts.claudeArgs = argv.slice(i + 1);
      break;
    }

    if (arg === '-h' || arg === '--help') {
      printHelp();
      process.exit(0);
    }

    if (arg === '-v' || arg === '--version') {
      console.log(VERSION);
      process.exit(0);
    }

    if (arg === '--off') {
      opts.off = true;
      i++;
      continue;
    }

    if (arg === '--intensity') {
      const val = argv[i + 1];
      if (!['light', 'medium', 'heavy'].includes(val)) {
        console.error(`Error: --intensity must be light, medium, or heavy (got "${val}")`);
        process.exit(1);
      }
      opts.intensity = val;
      i += 2;
      continue;
    }

    if (arg === '--style') {
      const val = argv[i + 1];
      if (!STYLES.includes(val)) {
        console.error(`Error: --style must be one of: ${STYLES.join(', ')} (got "${val}")`);
        process.exit(1);
      }
      opts.style = val;
      i += 2;
      continue;
    }

    if (arg === '--color-level') {
      const val = parseInt(argv[i + 1], 10);
      if (![1, 2, 3].includes(val)) {
        console.error(`Error: --color-level must be 1, 2, or 3 (got "${argv[i + 1]}")`);
        process.exit(1);
      }
      opts.colorLevel = val;
      i += 2;
      continue;
    }

    // Unknown arg — treat as claude arg
    opts.claudeArgs.push(arg);
    i++;
  }

  return opts;
}

// Main
const args = parseArgs(process.argv.slice(2));
const colorLevel = args.colorLevel || detectColorLevel();

startProxy({
  args: args.claudeArgs,
  intensity: args.intensity,
  style: args.style,
  colorLevel: colorLevel,
  off: args.off,
});
