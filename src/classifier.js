'use strict';

// Background color set: 48;5;N (256-color) or 48;2;R;G;B (truecolor) or 40-47 (standard)
const BG_SET_RE = /\x1b\[(4[0-7]|48;[25];[\d;]+)m/;
// Background reset: 49m or full reset 0m
const BG_RESET_RE = /\x1b\[(0|49)m/;
// Foreground color set: 30-37, 38;5;N, 38;2;R;G;B, 90-97
const FG_SET_RE = /\x1b\[(3[0-7]|9[0-7]|38;[25];[\d;]+)m/;
// Foreground reset: 39m
const FG_RESET_RE = /\x1b\[(39)m/;

// CJK Unicode ranges
const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/;

// URL patterns
const URL_RE = /^https?:\/\//;
const PATH_RE = /(?:^|[\s])(?:\/usr\/|\.\/|\.\.\/|\/[a-z])/;

// Pure whitespace or punctuation-only (no letters or digits)
const SKIP_CONTENT_RE = /^[\s\p{P}\p{S}]*$/u;

// Hash-like strings (git hashes, UUIDs, etc.)
const HASH_RE = /^[0-9a-f]{6,}$/i;
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}/i;

// Short text threshold — only process text that looks like prose
// Claude Code's UI elements are usually short fragments
const MIN_PROSE_LENGTH = 40;

/**
 * Check if text contains CJK characters.
 */
function isCJK(text) {
  return CJK_RE.test(text);
}

/**
 * Check if text looks like a URL or filesystem path.
 */
function isURL(text) {
  const trimmed = text.trim();
  return URL_RE.test(trimmed) || PATH_RE.test(trimmed);
}

/**
 * Check if text is pure whitespace or punctuation only.
 */
function isSkipContent(text) {
  return SKIP_CONTENT_RE.test(text);
}

/**
 * Check if text looks like a hash or technical string.
 */
function isTechnical(text) {
  const trimmed = text.trim();
  return HASH_RE.test(trimmed) || UUID_RE.test(trimmed);
}

/**
 * Check if text is too short to be prose worth processing.
 * Short UI labels, single words, status text etc. don't benefit from bionic.
 */
function isTooShort(text) {
  return text.trim().length < MIN_PROSE_LENGTH;
}

/**
 * Create a stateful classifier that tracks ANSI styling state.
 * Only classifies as 'natural' when text is:
 * - Not in a code block (background color set)
 * - Not styled with custom foreground colors (UI elements)
 * - Long enough to be prose (≥40 chars)
 * - Not CJK, URLs, paths, hashes, etc.
 */
function createClassifier() {
  let inCodeBlock = false;
  let hasCustomFg = false;

  return {
    classify(segments) {
      return segments.map((seg) => {
        if (seg.type === 'escape') {
          // Track background color state (code blocks)
          if (BG_RESET_RE.test(seg.content)) {
            inCodeBlock = false;
          } else if (BG_SET_RE.test(seg.content)) {
            inCodeBlock = true;
          }
          // Track foreground color state (UI elements have custom colors)
          if (FG_RESET_RE.test(seg.content)) {
            hasCustomFg = false;
          } else if (FG_SET_RE.test(seg.content)) {
            hasCustomFg = true;
          }
          // Full reset clears both
          if (/\x1b\[0m/.test(seg.content)) {
            // Don't reset inCodeBlock on \x1b[0m if we were tracking it
            // But do reset foreground
            hasCustomFg = false;
          }
          return seg;
        }

        // Text segment — classify it
        const text = seg.content;
        let classification;

        if (inCodeBlock) {
          classification = 'code';
        } else if (hasCustomFg) {
          // Text with custom foreground color = UI element, skip
          classification = 'skip';
        } else if (
          isSkipContent(text) ||
          isCJK(text) ||
          isURL(text) ||
          isTechnical(text) ||
          isTooShort(text)
        ) {
          classification = 'skip';
        } else {
          classification = 'natural';
        }

        return { ...seg, classification };
      });
    },

    reset() {
      inCodeBlock = false;
      hasCustomFg = false;
    },
  };
}

module.exports = { createClassifier };
