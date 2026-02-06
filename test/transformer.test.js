'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

// Mock renderer module before requiring transformer
const rendererPath = require.resolve('../src/renderer');

// We create a mock renderer so tests don't depend on the real renderer
// being built by another agent. The mock records calls and returns
// identifiable ANSI-like strings.
const mockRenderer = {
  renderBold: (text) => `\x1b[1m${text}\x1b[22m`,
  renderGradient: (text, _colorLevel) => `\x1b[2m${text}\x1b[22m`,
  resetStyle: () => '\x1b[0m',
  renderWord: (boldPart, restPart, style) => {
    if (style === 'off') return boldPart + restPart;
    // For mock: just use bold-dim-like output so existing tests work
    let result = `\x1b[1m${boldPart}\x1b[22m`;
    if (restPart) {
      result += `\x1b[2m${restPart}\x1b[22m`;
    }
    result += '\x1b[0m';
    return result;
  },
  STYLES: ['bold-dim', 'bold', 'gradient', 'two-tone', 'underline', 'off'],
};

// Install mock into require cache
require.cache[rendererPath] = {
  id: rendererPath,
  filename: rendererPath,
  loaded: true,
  exports: mockRenderer,
};

const { getBoldCount, transformText } = require('../src/transformer');

describe('getBoldCount', () => {
  it('returns 0 for length <= 0', () => {
    assert.equal(getBoldCount(0), 0);
    assert.equal(getBoldCount(-1), 0);
  });

  describe('light intensity', () => {
    it('returns 1 for short words (1-6)', () => {
      assert.equal(getBoldCount(1, 'light'), 1);
      assert.equal(getBoldCount(2, 'light'), 1);
      assert.equal(getBoldCount(3, 'light'), 1);
      assert.equal(getBoldCount(4, 'light'), 1);
      assert.equal(getBoldCount(5, 'light'), 1);
      assert.equal(getBoldCount(6, 'light'), 1);
    });

    it('returns 2 for medium words (7-9)', () => {
      assert.equal(getBoldCount(7, 'light'), 2);
      assert.equal(getBoldCount(9, 'light'), 2);
    });

    it('returns ceil(len * 0.25) for long words', () => {
      assert.equal(getBoldCount(10, 'light'), 3); // ceil(2.5)
      assert.equal(getBoldCount(12, 'light'), 3); // ceil(3)
      assert.equal(getBoldCount(15, 'light'), 4); // ceil(3.75)
    });
  });

  describe('medium intensity (default)', () => {
    it('returns 1 for words of length 1-3', () => {
      assert.equal(getBoldCount(1), 1);
      assert.equal(getBoldCount(2), 1);
      assert.equal(getBoldCount(3), 1);
    });

    it('returns 2 for words of length 4-5', () => {
      assert.equal(getBoldCount(4), 2);
      assert.equal(getBoldCount(5), 2);
    });

    it('returns 3 for words of length 6-8', () => {
      assert.equal(getBoldCount(6), 3);
      assert.equal(getBoldCount(7), 3);
      assert.equal(getBoldCount(8), 3);
    });

    it('returns ceil(len * 0.4) for long words', () => {
      assert.equal(getBoldCount(9), 4);  // ceil(3.6)
      assert.equal(getBoldCount(10), 4); // ceil(4)
      assert.equal(getBoldCount(12), 5); // ceil(4.8)
    });
  });

  describe('heavy intensity', () => {
    it('returns 1 for single char', () => {
      assert.equal(getBoldCount(1, 'heavy'), 1);
    });

    it('returns 2 for words of length 2-3', () => {
      assert.equal(getBoldCount(2, 'heavy'), 2);
      assert.equal(getBoldCount(3, 'heavy'), 2);
    });

    it('returns 3 for words of length 4-5', () => {
      assert.equal(getBoldCount(4, 'heavy'), 3);
      assert.equal(getBoldCount(5, 'heavy'), 3);
    });

    it('returns ceil(len * 0.55) for long words', () => {
      assert.equal(getBoldCount(6, 'heavy'), 4);  // ceil(3.3)
      assert.equal(getBoldCount(10, 'heavy'), 6); // ceil(5.5)
    });
  });

  it('matches exact values from original bionic.js', () => {
    // Cross-check a selection of values against bionic.js source
    const cases = [
      // [wordLength, intensity, expected]
      [1, 'light', 1], [3, 'light', 1], [6, 'light', 1], [9, 'light', 2], [10, 'light', 3],
      [1, 'medium', 1], [3, 'medium', 1], [5, 'medium', 2], [8, 'medium', 3], [10, 'medium', 4],
      [1, 'heavy', 1], [3, 'heavy', 2], [5, 'heavy', 3], [6, 'heavy', 4], [10, 'heavy', 6],
    ];
    for (const [len, intensity, expected] of cases) {
      assert.equal(
        getBoldCount(len, intensity),
        expected,
        `getBoldCount(${len}, '${intensity}') should be ${expected}`
      );
    }
  });
});

describe('transformText', () => {
  it('returns empty/falsy values unchanged', () => {
    assert.equal(transformText(''), '');
    assert.equal(transformText(null), null);
    assert.equal(transformText(undefined), undefined);
  });

  it('transforms a simple English word', () => {
    const result = transformText('Hello', { intensity: 'medium', colorLevel: 1 });
    // "Hello" (5 chars) → boldCount=2 → bold "He" + gradient "llo"
    assert.ok(result.includes('\x1b[1m'), 'should contain bold ANSI');
    assert.ok(result.includes('He'), 'bold part should contain "He"');
    assert.ok(result.includes('llo'), 'gradient part should contain "llo"');
    assert.ok(result.includes('\x1b[0m'), 'should end with reset');
  });

  it('skips short words (≤3 chars)', () => {
    // Short words should pass through unchanged
    assert.equal(transformText('I', { intensity: 'medium', colorLevel: 1 }), 'I');
    assert.equal(transformText('is', { intensity: 'medium', colorLevel: 1 }), 'is');
    assert.equal(transformText('the', { intensity: 'medium', colorLevel: 1 }), 'the');
  });

  it('preserves whitespace and punctuation', () => {
    const result = transformText('Hello, world!', { intensity: 'medium', colorLevel: 1 });
    assert.ok(result.includes(', '), 'comma+space preserved');
    assert.ok(result.includes('!'), 'exclamation preserved');
  });

  it('passes CJK text through unchanged', () => {
    const result = transformText('你好世界', { intensity: 'medium', colorLevel: 1 });
    // CJK chars should pass through with no ANSI codes
    assert.equal(result, '你好世界');
  });

  it('handles mixed CJK and English', () => {
    const result = transformText('Hello 你好 World', { intensity: 'medium', colorLevel: 1 });
    // "Hello" and "World" get transformed, "你好" passes through, spaces preserved
    assert.ok(result.includes('\x1b[1m'), 'English words get bold');
    assert.ok(result.includes('你好'), 'CJK preserved');
    assert.ok(result.includes(' '), 'spaces preserved');
  });

  it('handles Japanese hiragana/katakana as CJK', () => {
    const result = transformText('こんにちは カタカナ', { intensity: 'medium', colorLevel: 1 });
    // All CJK, should have no ANSI sequences
    assert.ok(!result.includes('\x1b[1m'), 'no bold for CJK');
  });

  it('processes multiple words independently', () => {
    const result = transformText('The quick brown fox', { intensity: 'medium', colorLevel: 1 });
    // "The" (3 chars) is skipped, "quick" "brown" "fox" — "fox" is 3 chars, skipped
    // Only "quick" and "brown" get transformed → 2 resets
    const resetCount = (result.match(/\x1b\[0m/g) || []).length;
    assert.equal(resetCount, 2, 'only words >3 chars get transformed');
  });

  it('uses default options when none provided', () => {
    const result = transformText('Hello');
    assert.ok(result.includes('\x1b[1m'), 'default intensity produces bold');
    assert.ok(result.includes('\x1b[0m'), 'default produces reset');
  });

  it('respects intensity parameter', () => {
    // "Reading" (7 chars): light=2, medium=3, heavy=ceil(3.85)=4
    const light = transformText('Reading', { intensity: 'light', colorLevel: 1 });
    const heavy = transformText('Reading', { intensity: 'heavy', colorLevel: 1 });

    // Light: bold "Re", gradient "ading"
    assert.ok(light.includes('\x1b[1mRe\x1b[22m'));
    assert.ok(light.includes('ading'));

    // Heavy: bold "Read", gradient "ing"
    assert.ok(heavy.includes('\x1b[1mRead\x1b[22m'));
    assert.ok(heavy.includes('ing'));
  });

  it('handles numbers in text', () => {
    const result = transformText('test123', { intensity: 'medium', colorLevel: 1 });
    // "test123" is 7 chars → boldCount=3 → bold "tes" + gradient "t123"
    assert.ok(result.includes('\x1b[1m'), 'numbers in words get processed');
  });

  it('preserves multi-space gaps', () => {
    const result = transformText('Hello   World', { intensity: 'medium', colorLevel: 1 });
    assert.ok(result.includes('   '), 'multi-space preserved');
  });

  it('handles newlines', () => {
    const result = transformText('Hello\nWorld', { intensity: 'medium', colorLevel: 1 });
    assert.ok(result.includes('\n'), 'newline preserved');
  });

  describe('style option', () => {
    it('defaults to bold-dim style', () => {
      const result = transformText('Hello', { intensity: 'medium', colorLevel: 1 });
      // Bold-dim produces bold + dim rest (mock renderWord output)
      assert.ok(result.includes('\x1b[1m'), 'has bold');
      assert.ok(result.includes('\x1b[0m'), 'has reset');
    });

    it('off style returns text unchanged', () => {
      const result = transformText('Hello World', { intensity: 'medium', colorLevel: 1, style: 'off' });
      assert.equal(result, 'Hello World', 'off style should passthrough');
      assert.ok(!result.includes('\x1b'), 'no ANSI codes for off style');
    });

    it('off style preserves falsy values', () => {
      assert.equal(transformText('', { style: 'off' }), '');
      assert.equal(transformText(null, { style: 'off' }), null);
    });

    it('passes style through to renderWord', () => {
      // With mock, all non-off styles produce the same output
      // Just verify transformText accepts the style param without error
      for (const style of ['bold-dim', 'bold', 'gradient', 'two-tone', 'underline']) {
        const result = transformText('Hello', { intensity: 'medium', colorLevel: 1, style });
        assert.ok(result.includes('\x1b[1m'), `style "${style}" produces bold`);
      }
    });
  });
});
