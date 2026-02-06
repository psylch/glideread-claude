'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parseAnsi } = require('../src/ansi-parser');

describe('parseAnsi', () => {
  it('returns empty array for empty string', () => {
    assert.deepStrictEqual(parseAnsi(''), []);
  });

  it('returns empty array for non-string input', () => {
    assert.deepStrictEqual(parseAnsi(null), []);
    assert.deepStrictEqual(parseAnsi(undefined), []);
    assert.deepStrictEqual(parseAnsi(42), []);
  });

  it('parses pure text with no escapes', () => {
    const result = parseAnsi('hello world');
    assert.deepStrictEqual(result, [
      { type: 'text', content: 'hello world' },
    ]);
  });

  it('parses a single CSI escape sequence', () => {
    const result = parseAnsi('\x1b[31m');
    assert.deepStrictEqual(result, [
      { type: 'escape', content: '\x1b[31m' },
    ]);
  });

  it('parses text surrounded by escapes', () => {
    const result = parseAnsi('\x1b[1mhello\x1b[0m');
    assert.deepStrictEqual(result, [
      { type: 'escape', content: '\x1b[1m' },
      { type: 'text', content: 'hello' },
      { type: 'escape', content: '\x1b[0m' },
    ]);
  });

  it('parses mixed ANSI and text', () => {
    const input = 'before\x1b[32mgreen\x1b[0m after';
    const result = parseAnsi(input);
    assert.deepStrictEqual(result, [
      { type: 'text', content: 'before' },
      { type: 'escape', content: '\x1b[32m' },
      { type: 'text', content: 'green' },
      { type: 'escape', content: '\x1b[0m' },
      { type: 'text', content: ' after' },
    ]);
  });

  it('parses multiple consecutive escapes', () => {
    const input = '\x1b[1m\x1b[31m\x1b[42m';
    const result = parseAnsi(input);
    assert.deepStrictEqual(result, [
      { type: 'escape', content: '\x1b[1m' },
      { type: 'escape', content: '\x1b[31m' },
      { type: 'escape', content: '\x1b[42m' },
    ]);
  });

  it('handles CSI sequences with multiple parameters', () => {
    const input = '\x1b[38;5;196m';
    const result = parseAnsi(input);
    assert.deepStrictEqual(result, [
      { type: 'escape', content: '\x1b[38;5;196m' },
    ]);
  });

  it('handles cursor movement sequences', () => {
    const input = '\x1b[2Jhello\x1b[10;20H';
    const result = parseAnsi(input);
    assert.deepStrictEqual(result, [
      { type: 'escape', content: '\x1b[2J' },
      { type: 'text', content: 'hello' },
      { type: 'escape', content: '\x1b[10;20H' },
    ]);
  });

  it('handles OSC sequences with BEL terminator', () => {
    const input = '\x1b]0;window title\x07some text';
    const result = parseAnsi(input);
    assert.deepStrictEqual(result, [
      { type: 'escape', content: '\x1b]0;window title\x07' },
      { type: 'text', content: 'some text' },
    ]);
  });

  it('handles OSC sequences with ST terminator', () => {
    const input = '\x1b]0;title\x1b\\text';
    const result = parseAnsi(input);
    assert.deepStrictEqual(result, [
      { type: 'escape', content: '\x1b]0;title\x1b\\' },
      { type: 'text', content: 'text' },
    ]);
  });

  it('can be called multiple times (regex state resets)', () => {
    const input = '\x1b[31mred\x1b[0m';
    const r1 = parseAnsi(input);
    const r2 = parseAnsi(input);
    assert.deepStrictEqual(r1, r2);
  });
});
