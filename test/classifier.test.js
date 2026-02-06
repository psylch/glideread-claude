'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createClassifier } = require('../src/classifier');
const { parseAnsi } = require('../src/ansi-parser');

// Helper: make a string ≥40 chars so it passes the prose length check
const LONG = ' — this is a long enough sentence to pass the prose check easily.';

describe('createClassifier', () => {
  it('classifies long plain text as natural', () => {
    const classifier = createClassifier();
    const segments = parseAnsi('This is a long enough piece of text that should be classified as natural prose.');
    const result = classifier.classify(segments);
    assert.strictEqual(result[0].classification, 'natural');
  });

  it('skips short text (< 40 chars) as not prose', () => {
    const classifier = createClassifier();
    const segments = parseAnsi('hello world');
    const result = classifier.classify(segments);
    assert.strictEqual(result[0].classification, 'skip');
  });

  it('skips CJK text', () => {
    const classifier = createClassifier();
    const cjk = parseAnsi('你好世界');
    const cjkResult = classifier.classify(cjk);
    assert.strictEqual(cjkResult[0].classification, 'skip');
  });

  it('skips Japanese hiragana and katakana', () => {
    const classifier = createClassifier();
    assert.strictEqual(classifier.classify(parseAnsi('こんにちは'))[0].classification, 'skip');
    assert.strictEqual(classifier.classify(parseAnsi('カタカナ'))[0].classification, 'skip');
  });

  it('skips Korean text', () => {
    const classifier = createClassifier();
    assert.strictEqual(classifier.classify(parseAnsi('안녕하세요'))[0].classification, 'skip');
  });

  it('skips URLs', () => {
    const classifier = createClassifier();
    assert.strictEqual(classifier.classify(parseAnsi('https://example.com/path'))[0].classification, 'skip');
  });

  it('skips filesystem paths', () => {
    const classifier = createClassifier();
    for (const p of ['/usr/bin/node', './src/index.js', '../package.json']) {
      assert.strictEqual(
        classifier.classify(parseAnsi(p))[0].classification, 'skip',
        `expected skip for: ${p}`
      );
    }
  });

  it('skips pure whitespace', () => {
    const classifier = createClassifier();
    assert.strictEqual(classifier.classify(parseAnsi('   \t  \n'))[0].classification, 'skip');
  });

  it('skips punctuation-only text', () => {
    const classifier = createClassifier();
    assert.strictEqual(classifier.classify(parseAnsi('---'))[0].classification, 'skip');
  });

  it('skips hash-like strings', () => {
    const classifier = createClassifier();
    assert.strictEqual(classifier.classify(parseAnsi('7b5a689c6dc840b0'))[0].classification, 'skip');
    assert.strictEqual(
      classifier.classify(parseAnsi('7b5a689c-6dc8-40b0-ab1b-a238ec01fc89'))[0].classification,
      'skip'
    );
  });

  it('detects code blocks via background color (256-color)', () => {
    const classifier = createClassifier();
    const input = `\x1b[48;5;236mcode here\x1b[0m ${LONG}`;
    const result = classifier.classify(parseAnsi(input));
    const textSegs = result.filter(s => s.type === 'text');
    assert.strictEqual(textSegs[0].classification, 'code');
    assert.strictEqual(textSegs[1].classification, 'natural');
  });

  it('detects code blocks via standard background color (40-47)', () => {
    const classifier = createClassifier();
    const input = `\x1b[42mgreen bg\x1b[49m ${LONG}`;
    const result = classifier.classify(parseAnsi(input));
    const textSegs = result.filter(s => s.type === 'text');
    assert.strictEqual(textSegs[0].classification, 'code');
    assert.strictEqual(textSegs[1].classification, 'natural');
  });

  it('detects code blocks via truecolor background', () => {
    const classifier = createClassifier();
    const input = `\x1b[48;2;30;30;30mcode\x1b[0m ${LONG}`;
    const result = classifier.classify(parseAnsi(input));
    const textSegs = result.filter(s => s.type === 'text');
    assert.strictEqual(textSegs[0].classification, 'code');
    assert.strictEqual(textSegs[1].classification, 'natural');
  });

  it('skips text with custom foreground color (UI elements)', () => {
    const classifier = createClassifier();
    // Red foreground = UI element like "Tips" or "Recent activity"
    const input = `\x1b[31mTips for getting started\x1b[39m ${LONG}`;
    const result = classifier.classify(parseAnsi(input));
    const textSegs = result.filter(s => s.type === 'text');
    assert.strictEqual(textSegs[0].classification, 'skip');  // colored UI text
    assert.strictEqual(textSegs[1].classification, 'natural'); // after fg reset
  });

  it('skips text with 256-color foreground', () => {
    const classifier = createClassifier();
    const input = '\x1b[38;5;208mwarning text\x1b[39m';
    const result = classifier.classify(parseAnsi(input));
    const textSegs = result.filter(s => s.type === 'text');
    assert.strictEqual(textSegs[0].classification, 'skip');
  });

  it('maintains state across classify calls', () => {
    const classifier = createClassifier();
    classifier.classify(parseAnsi('\x1b[48;5;236m'));
    const result = classifier.classify(parseAnsi('still in code block'));
    assert.strictEqual(result[0].classification, 'code');
  });

  it('reset() clears all state', () => {
    const classifier = createClassifier();
    classifier.classify(parseAnsi('\x1b[48;5;236m\x1b[31m'));
    classifier.reset();
    const result = classifier.classify(parseAnsi(`Normal text after reset${LONG}`));
    assert.strictEqual(result[0].classification, 'natural');
  });

  it('passes through escape segments unchanged', () => {
    const classifier = createClassifier();
    const result = classifier.classify(parseAnsi('\x1b[31mhello\x1b[0m'));
    const escapes = result.filter(s => s.type === 'escape');
    assert.strictEqual(escapes.length, 2);
    assert.strictEqual(escapes[0].classification, undefined);
  });
});
