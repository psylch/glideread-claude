'use strict';

const VERSION = require('../package.json').version;

const BANNER_LINES = [
  '  ██████╗ ██╗     ██╗██████╗ ███████╗██████╗ ███████╗ █████╗ ██████╗ ',
  ' ██╔════╝ ██║     ██║██╔══██╗██╔════╝██╔══██╗██╔════╝██╔══██╗██╔══██╗',
  ' ██║  ███╗██║     ██║██║  ██║█████╗  ██████╔╝█████╗  ███████║██║  ██║',
  ' ██║   ██║██║     ██║██║  ██║██╔══╝  ██╔══██╗██╔══╝  ██╔══██║██║  ██║',
  ' ╚██████╔╝███████╗██║██████╔╝███████╗██║  ██║███████╗██║  ██║██████╔╝',
  '  ╚═════╝ ╚══════╝╚═╝╚═════╝ ╚══════╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝╚═════╝',
];

// Warm gradient: coral/orange → amber → gold
const GRADIENT = [
  [255, 111, 97],   // coral
  [255, 137, 82],   // orange
  [255, 163, 67],   // amber
  [255, 183, 59],   // warm yellow
  [255, 200, 55],   // gold
  [250, 210, 70],   // light gold
];

function interpolateColor(colors, t) {
  const idx = t * (colors.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.min(lo + 1, colors.length - 1);
  const frac = idx - lo;
  return [
    Math.round(colors[lo][0] + (colors[hi][0] - colors[lo][0]) * frac),
    Math.round(colors[lo][1] + (colors[hi][1] - colors[lo][1]) * frac),
    Math.round(colors[lo][2] + (colors[hi][2] - colors[lo][2]) * frac),
  ];
}

function colorize(text, r, g, b) {
  return `\x1b[38;2;${r};${g};${b}m${text}\x1b[0m`;
}

/**
 * Print the GlideRead ASCII art banner with gradient colors.
 */
function printBanner() {
  const totalLines = BANNER_LINES.length;

  console.log('');
  for (let i = 0; i < totalLines; i++) {
    const t = totalLines > 1 ? i / (totalLines - 1) : 0;
    const [r, g, b] = interpolateColor(GRADIENT, t);
    process.stdout.write(colorize(BANNER_LINES[i], r, g, b) + '\n');
  }

  // Tagline and version
  const tagline = '  Bionic reading for Claude Code';
  const version = `v${VERSION}`;
  const [tr, tg, tb] = interpolateColor(GRADIENT, 0.5);
  console.log(colorize(`${tagline}  ${version}`, tr, tg, tb));
  console.log('');
}

module.exports = { printBanner };
