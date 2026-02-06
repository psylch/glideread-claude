'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { renderBold, renderGradient, resetStyle, renderWord, STYLES } = require('../src/renderer');

const ESC = '\x1b';

describe('renderBold', () => {
  it('wraps text in bold ANSI codes', () => {
    const result = renderBold('hello');
    assert.equal(result, `${ESC}[1mhello${ESC}[22m`);
  });

  it('handles empty string', () => {
    const result = renderBold('');
    assert.equal(result, `${ESC}[1m${ESC}[22m`);
  });
});

describe('renderGradient', () => {
  it('uses dim attribute for all levels (theme-respecting)', () => {
    for (const level of [1, 2, 3]) {
      const result = renderGradient('hello', level);
      assert.equal(result, `${ESC}[2mhello${ESC}[22m`, `level ${level} should use dim`);
    }
  });

  it('handles empty string', () => {
    assert.equal(renderGradient('', 3), '');
    assert.equal(renderGradient('', 2), '');
    assert.equal(renderGradient('', 1), '');
  });

  it('handles single character', () => {
    const result = renderGradient('x', 3);
    assert.equal(result, `${ESC}[2mx${ESC}[22m`);
  });
});

describe('resetStyle', () => {
  it('returns full ANSI reset', () => {
    assert.equal(resetStyle(), `${ESC}[0m`);
  });
});

describe('STYLES', () => {
  it('exports all 6 style names', () => {
    assert.deepStrictEqual(STYLES, ['bold-dim', 'bold', 'gradient', 'two-tone', 'underline', 'off']);
  });
});

describe('renderWord', () => {
  describe('bold-dim style (default)', () => {
    it('renders bold + dim rest + reset', () => {
      const result = renderWord('He', 'llo', 'bold-dim');
      assert.equal(result, `${ESC}[1mHe${ESC}[22m${ESC}[2mllo${ESC}[22m${ESC}[0m`);
    });

    it('handles empty rest', () => {
      const result = renderWord('Hi', '', 'bold-dim');
      assert.equal(result, `${ESC}[1mHi${ESC}[22m${ESC}[0m`);
    });
  });

  describe('bold style', () => {
    it('renders bold part only, rest unchanged', () => {
      const result = renderWord('He', 'llo', 'bold');
      assert.equal(result, `${ESC}[1mHe${ESC}[22mllo${ESC}[0m`);
    });

    it('handles empty rest', () => {
      const result = renderWord('Hi', '', 'bold');
      assert.equal(result, `${ESC}[1mHi${ESC}[22m${ESC}[0m`);
    });
  });

  describe('gradient style', () => {
    it('renders bold + per-char truecolor gradient', () => {
      const result = renderWord('He', 'llo', 'gradient');
      // Should have bold "He", then 3 truecolor chars, fg reset, and final reset
      assert.ok(result.startsWith(`${ESC}[1mHe${ESC}[22m`), 'starts with bold');
      assert.ok(result.includes(`${ESC}[38;2;`), 'has truecolor sequences');
      assert.ok(result.includes(`${ESC}[39m`), 'resets foreground');
      assert.ok(result.endsWith(`${ESC}[0m`), 'ends with reset');
    });

    it('uses opacity gradient from 0.9 to 0.65', () => {
      // Single rest char: opacity should be 0.9 (t=0)
      const result = renderWord('H', 'x', 'gradient');
      const v = Math.round(255 * 0.9); // 230
      assert.ok(result.includes(`${ESC}[38;2;${v};${v};${v}mx`), `single char should use v=${v}`);
    });

    it('handles multi-char gradient endpoints', () => {
      // Two rest chars: first=0.9, last=0.65
      const result = renderWord('H', 'ab', 'gradient');
      const v0 = Math.round(255 * 0.9);  // 230
      const v1 = Math.round(255 * 0.65); // 166
      assert.ok(result.includes(`${ESC}[38;2;${v0};${v0};${v0}ma`), 'first char at 0.9');
      assert.ok(result.includes(`${ESC}[38;2;${v1};${v1};${v1}mb`), 'last char at 0.65');
    });

    it('handles empty rest', () => {
      const result = renderWord('Hi', '', 'gradient');
      assert.ok(!result.includes(`${ESC}[38;2;`), 'no gradient for empty rest');
    });
  });

  describe('two-tone style', () => {
    it('renders bold + first half normal + second half dim', () => {
      const result = renderWord('He', 'llo', 'two-tone');
      // rest "llo" → first half "ll" (ceil(3/2)=2), second half "o"
      assert.ok(result.includes(`${ESC}[1mHe${ESC}[22m`), 'bold part');
      assert.ok(result.includes('ll'), 'first half normal');
      assert.ok(result.includes(`${ESC}[2mo${ESC}[22m`), 'second half dim');
    });

    it('handles even-length rest', () => {
      const result = renderWord('He', 'lloo', 'two-tone');
      // rest "lloo" → first half "ll" (ceil(4/2)=2), second half "oo"
      assert.ok(result.includes('ll'), 'first half');
      assert.ok(result.includes(`${ESC}[2moo${ESC}[22m`), 'second half dim');
    });

    it('handles single char rest', () => {
      const result = renderWord('Hel', 'o', 'two-tone');
      // rest "o" → first half "o" (ceil(1/2)=1), second half ""
      assert.ok(result.includes('o'), 'single char in first half');
      // No dim section for empty second half
    });

    it('handles empty rest', () => {
      const result = renderWord('Hi', '', 'two-tone');
      assert.equal(result, `${ESC}[1mHi${ESC}[22m${ESC}[0m`);
    });
  });

  describe('underline style', () => {
    it('renders bold+underline for emphasis, rest normal', () => {
      const result = renderWord('He', 'llo', 'underline');
      assert.ok(result.includes(`${ESC}[1;4mHe${ESC}[22;24m`), 'bold+underline then unbold+no-underline');
      assert.ok(result.includes('llo'), 'rest present');
      assert.ok(result.endsWith(`${ESC}[0m`), 'ends with reset');
    });

    it('handles empty rest', () => {
      const result = renderWord('Hi', '', 'underline');
      assert.equal(result, `${ESC}[1;4mHi${ESC}[22;24m${ESC}[0m`);
    });
  });

  describe('off style', () => {
    it('returns text unchanged (passthrough)', () => {
      assert.equal(renderWord('He', 'llo', 'off'), 'Hello');
    });

    it('handles empty rest', () => {
      assert.equal(renderWord('Hi', '', 'off'), 'Hi');
    });
  });
});
