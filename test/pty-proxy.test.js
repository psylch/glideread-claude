'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { processChunk } = require('../src/pty-proxy');
const { createClassifier } = require('../src/classifier');

const ESC = '\x1b';

// Prose needs to be ≥40 chars to be processed
const PROSE = 'This is a long enough piece of English prose that should definitely be processed by the transformer.';

describe('processChunk', () => {
  it('transforms long English prose', () => {
    const classifier = createClassifier();
    const result = processChunk(PROSE, classifier, {
      intensity: 'medium',
      colorLevel: 1,
    });
    assert.ok(result.includes(`${ESC}[1m`), 'should have bold');
    assert.ok(result.includes(`${ESC}[0m`), 'should have reset');
  });

  it('skips short text (UI elements)', () => {
    const classifier = createClassifier();
    const result = processChunk('hello world', classifier, {
      intensity: 'medium',
      colorLevel: 1,
    });
    // Short text should pass through unchanged
    assert.equal(result, 'hello world');
  });

  it('passes through code blocks unchanged', () => {
    const classifier = createClassifier();
    const input = `${ESC}[48;5;236mconst x = 42;${ESC}[0m`;
    const result = processChunk(input, classifier, {
      intensity: 'medium',
      colorLevel: 3,
    });
    assert.ok(result.includes('const x = 42;'));
  });

  it('passes through CJK text unchanged', () => {
    const classifier = createClassifier();
    const result = processChunk('这是中文', classifier, {
      intensity: 'medium',
      colorLevel: 3,
    });
    assert.equal(result, '这是中文');
  });

  it('skips text with foreground colors (UI elements)', () => {
    const classifier = createClassifier();
    const input = `${ESC}[32mSuccess: all tests passed${ESC}[39m`;
    const result = processChunk(input, classifier, {
      intensity: 'medium',
      colorLevel: 1,
    });
    // Colored text should NOT be transformed
    assert.ok(!result.includes(`${ESC}[1m`), 'colored UI text should not get bold');
    assert.ok(result.includes('Success'));
  });

  it('handles empty input', () => {
    const classifier = createClassifier();
    const result = processChunk('', classifier, {
      intensity: 'medium',
      colorLevel: 1,
    });
    assert.equal(result, '');
  });

  it('preserves whitespace and punctuation', () => {
    const classifier = createClassifier();
    const result = processChunk('  ---  ', classifier, {
      intensity: 'medium',
      colorLevel: 1,
    });
    assert.equal(result, '  ---  ');
  });

  it('maintains classifier state across calls', () => {
    const classifier = createClassifier();
    // Enter code block
    processChunk(`${ESC}[48;5;236mfunction foo() {`, classifier, {
      intensity: 'medium',
      colorLevel: 1,
    });

    // Still in code block
    const r2 = processChunk('  return 42;', classifier, {
      intensity: 'medium',
      colorLevel: 1,
    });
    assert.equal(r2, '  return 42;');

    // Exit code block — long text after should be transformed
    const r3 = processChunk(
      `}${ESC}[0m now back to english text that is long enough to be classified as prose content for sure.`,
      classifier,
      { intensity: 'medium', colorLevel: 1 }
    );
    assert.ok(r3.includes(`${ESC}[1m`), 'prose after code block should be transformed');
  });
});
