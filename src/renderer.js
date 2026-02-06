'use strict';

const ESC = '\x1b';

/** Valid style names. */
const STYLES = ['bold-dim', 'bold', 'gradient', 'two-tone', 'underline', 'off'];

/**
 * Wrap text in ANSI bold.
 */
function renderBold(text) {
  return `${ESC}[1m${text}${ESC}[22m`;
}

/**
 * Render the non-bold part with dim (theme-respecting).
 * Used by 'bold-dim' style (the original/default behavior).
 *
 * @param {string} text
 * @param {number} colorLevel
 * @returns {string}
 */
function renderGradient(text, colorLevel) {
  if (text.length === 0) return '';
  return `${ESC}[2m${text}${ESC}[22m`;
}

/**
 * Full ANSI reset.
 * @returns {string}
 */
function resetStyle() {
  return `${ESC}[0m`;
}

/**
 * Render a complete word (bold part + rest part) using the given style.
 *
 * Styles:
 *   bold-dim  — bold first letters + dim rest (default, theme-respecting)
 *   bold      — bold first letters, rest unchanged
 *   gradient  — bold first letters + truecolor per-char gray gradient (0.9→0.65)
 *   two-tone  — bold first letters, first half of rest normal, second half dim
 *   underline — bold+underline first letters, rest normal
 *   off       — no processing (passthrough)
 *
 * @param {string} boldPart - Characters to emphasize
 * @param {string} restPart - Remaining characters
 * @param {string} style    - Style name
 * @returns {string}
 */
function renderWord(boldPart, restPart, style) {
  if (style === 'off') {
    return boldPart + restPart;
  }

  if (style === 'bold') {
    return renderBold(boldPart) + restPart + resetStyle();
  }

  if (style === 'underline') {
    // Bold + underline for emphasis part, then remove both
    return `${ESC}[1;4m${boldPart}${ESC}[22;24m` + restPart + resetStyle();
  }

  if (style === 'gradient') {
    // Per-character truecolor gray gradient: opacity 0.9 → 0.65
    let result = renderBold(boldPart);
    if (restPart.length > 0) {
      for (let i = 0; i < restPart.length; i++) {
        const t = restPart.length === 1 ? 0 : i / (restPart.length - 1);
        const opacity = 0.9 - t * 0.25; // 0.9 → 0.65
        const v = Math.round(255 * opacity);
        result += `${ESC}[38;2;${v};${v};${v}m${restPart[i]}`;
      }
      result += `${ESC}[39m`;
    }
    result += resetStyle();
    return result;
  }

  if (style === 'two-tone') {
    let result = renderBold(boldPart);
    if (restPart.length > 0) {
      const half = Math.ceil(restPart.length / 2);
      const firstHalf = restPart.slice(0, half);
      const secondHalf = restPart.slice(half);
      result += firstHalf;
      if (secondHalf.length > 0) {
        result += `${ESC}[2m${secondHalf}${ESC}[22m`;
      }
    }
    result += resetStyle();
    return result;
  }

  // Default: bold-dim
  let result = renderBold(boldPart);
  if (restPart) {
    result += renderGradient(restPart);
  }
  result += resetStyle();
  return result;
}

module.exports = { renderBold, renderGradient, resetStyle, renderWord, STYLES };
