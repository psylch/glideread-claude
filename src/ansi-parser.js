'use strict';

// CSI sequences: ESC [ (optional intermediates ?>=!) <params> <final byte>
// Covers: standard CSI, private modes (\x1b[?25h), DEC (\x1b[>c), etc.
// Final byte: 0x40-0x7E (letters, ~, @, etc.)
const CSI_RE = /\x1b\[[?!>=]*[0-9;]*[\x40-\x7e]/g;
// OSC sequences: ESC ] <content> (BEL or ST)
const OSC_RE = /\x1b\].*?(\x07|\x1b\\)/g;
// DCS/PM/APC sequences: ESC P/^/_ ... ST
const DCS_RE = /\x1b[P^_].*?(\x1b\\|\x07)/g;
// Simple two-byte escapes: ESC + single char (e.g., ESC =, ESC >, ESC M)
const ESC2_RE = /\x1b[()#][A-Za-z0-9]/g;
const ESC1_RE = /\x1b[=><MNOcDEHZ78]/g;

// Combined pattern matches any ANSI escape sequence
const ANSI_RE = new RegExp(
  [CSI_RE.source, OSC_RE.source, DCS_RE.source, ESC2_RE.source, ESC1_RE.source].join('|'),
  'g'
);

/**
 * Parse an ANSI-encoded string into an array of segments.
 * Each segment is { type: 'text' | 'escape', content: string }.
 */
function parseAnsi(input) {
  if (typeof input !== 'string') {
    return [];
  }
  if (input.length === 0) {
    return [];
  }

  const segments = [];
  let lastIndex = 0;

  // Reset the regex state
  ANSI_RE.lastIndex = 0;

  let match;
  while ((match = ANSI_RE.exec(input)) !== null) {
    // Text before this escape sequence
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: input.slice(lastIndex, match.index),
      });
    }

    // The escape sequence itself
    segments.push({
      type: 'escape',
      content: match[0],
    });

    lastIndex = match.index + match[0].length;
  }

  // Trailing text after last escape
  if (lastIndex < input.length) {
    segments.push({
      type: 'text',
      content: input.slice(lastIndex),
    });
  }

  return segments;
}

module.exports = { parseAnsi };
