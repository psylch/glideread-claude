'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { detectColorLevel } = require('../src/terminal-detect');

describe('detectColorLevel', () => {
  it('returns 3 when COLORTERM is truecolor', () => {
    assert.equal(detectColorLevel({ COLORTERM: 'truecolor' }), 3);
  });

  it('returns 3 when COLORTERM is 24bit', () => {
    assert.equal(detectColorLevel({ COLORTERM: '24bit' }), 3);
  });

  it('returns 3 case-insensitively for COLORTERM', () => {
    assert.equal(detectColorLevel({ COLORTERM: 'TrueColor' }), 3);
    assert.equal(detectColorLevel({ COLORTERM: '24BIT' }), 3);
  });

  it('returns 2 when TERM contains 256color', () => {
    assert.equal(detectColorLevel({ TERM: 'xterm-256color' }), 2);
  });

  it('returns 2 when TERM is screen-256color', () => {
    assert.equal(detectColorLevel({ TERM: 'screen-256color' }), 2);
  });

  it('returns 1 for basic terminal', () => {
    assert.equal(detectColorLevel({ TERM: 'xterm' }), 1);
  });

  it('returns 1 when no relevant env vars set', () => {
    assert.equal(detectColorLevel({}), 1);
  });

  it('COLORTERM takes precedence over TERM', () => {
    assert.equal(detectColorLevel({ COLORTERM: 'truecolor', TERM: 'xterm-256color' }), 3);
  });
});
