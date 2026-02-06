'use strict';

const { renderWord } = require('./renderer');

// CJK Unicode ranges (same as bionic.js)
const CJK = '\\u4e00-\\u9fff\\u3400-\\u4dbf\\u3040-\\u309f\\u30a0-\\u30ff\\uac00-\\ud7af\\uf900-\\ufaff';
const CJK_TEST = /[\u4e00-\u9fff\u3400-\u4dbf\u3000-\u303f\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/u;
const TOKEN_RE = new RegExp(`[${CJK}]|[^${CJK}\\s\\p{P}\\p{S}]+|[\\s\\p{P}\\p{S}]+`, 'gu');
const WORD_TEST = /[\p{L}\p{N}]/u;

/**
 * Calculate how many characters to bold for a given word length.
 * Exact port from extension/utils/bionic.js.
 *
 * Light:  ~30% of the classic values
 * Medium: classic bionic reading
 * Heavy:  ~50%+ of word
 */
function getBoldCount(wordLength, intensity = 'medium') {
  if (wordLength <= 0) return 0;

  if (intensity === 'light') {
    if (wordLength <= 3) return 1;
    if (wordLength <= 6) return 1;
    if (wordLength <= 9) return 2;
    return Math.ceil(wordLength * 0.25);
  }

  if (intensity === 'medium') {
    if (wordLength === 1) return 1;
    if (wordLength <= 3) return 1;
    if (wordLength <= 5) return 2;
    if (wordLength <= 8) return 3;
    return Math.ceil(wordLength * 0.4);
  }

  // heavy
  if (wordLength === 1) return 1;
  if (wordLength <= 3) return 2;
  if (wordLength <= 5) return 3;
  return Math.ceil(wordLength * 0.55);
}

/**
 * Transform plain text into ANSI-formatted GlideRead output.
 *
 * Tokenizes using the same CJK-aware regex as bionic.js, then:
 * - Latin word tokens: bold first N chars + styled rest (depends on style)
 * - CJK tokens: pass through unchanged
 * - Whitespace/punctuation: pass through unchanged
 *
 * @param {string} text - Input text
 * @param {object} opts
 * @param {string} opts.intensity - 'light' | 'medium' | 'heavy'
 * @param {number} opts.colorLevel - 0 (no color), 1 (basic), 2 (256), 3 (truecolor)
 * @param {string} opts.style - 'bold-dim' | 'bold' | 'gradient' | 'two-tone' | 'underline' | 'off'
 * @returns {string} ANSI-formatted string
 */
function transformText(text, { intensity = 'medium', colorLevel = 1, style = 'bold-dim' } = {}) {
  if (!text) return text;

  // "off" style: no processing at all
  if (style === 'off') return text;

  const tokens = text.match(TOKEN_RE);
  if (!tokens) return text;

  return tokens
    .map((token) => {
      // Only process word tokens (letters/numbers)
      if (!WORD_TEST.test(token)) {
        return token;
      }

      // Skip CJK characters — bionic reading only helps with Latin/alphabetic scripts
      if (CJK_TEST.test(token)) {
        return token;
      }

      // Skip short words (≤3 chars) — "a", "I", "is", "the", "for" don't benefit
      if (token.length <= 3) {
        return token;
      }

      const boldLen = getBoldCount(token.length, intensity);
      const boldPart = token.slice(0, boldLen);
      const rest = token.slice(boldLen);

      return renderWord(boldPart, rest, style);
    })
    .join('');
}

module.exports = { getBoldCount, transformText };
