'use strict';

const { spawn, execSync } = require('child_process');
const { parseAnsi } = require('./ansi-parser');
const { createClassifier } = require('./classifier');
const { transformText } = require('./transformer');

/**
 * Process a chunk of terminal output through the GlideRead pipeline.
 */
function processChunk(data, classifier, opts) {
  const segments = parseAnsi(data);
  const classified = classifier.classify(segments);

  return classified
    .map((seg) => {
      if (seg.type === 'escape') {
        return seg.content;
      }
      if (seg.classification === 'natural') {
        return transformText(seg.content, opts);
      }
      return seg.content;
    })
    .join('');
}

/**
 * Resolve the full path to the claude executable.
 */
function resolveClaudePath() {
  try {
    return execSync('which claude', { encoding: 'utf8' }).trim();
  } catch (e) {
    process.stderr.write(
      'Error: "claude" command not found. Is Claude Code installed?\n'
    );
    process.exit(1);
  }
}

/**
 * Create the output data handler shared by both modes.
 */
function createDataHandler(classifier, opts) {
  return (data) => {
    const str = typeof data === 'string' ? data : data.toString();
    if (opts.off || opts.style === 'off') {
      process.stdout.write(str);
      return;
    }
    try {
      process.stdout.write(processChunk(str, classifier, opts));
    } catch (err) {
      process.stdout.write(str);
    }
  };
}

/**
 * Interactive mode: use macOS `script` command to allocate a PTY for claude.
 *
 * Key: stdin is 'inherit' (real TTY passes through to script/claude),
 * stdout is 'pipe' (we intercept and transform output).
 */
function startScriptProxy(opts) {
  const claudeCmd = resolveClaudePath();
  const args = opts.args || [];

  const child = spawn('script', ['-q', '/dev/null', claudeCmd, ...args], {
    cwd: process.cwd(),
    env: process.env,
    // inherit stdin (real TTY) → pipe stdout (intercept) → inherit stderr
    stdio: ['inherit', 'pipe', 'inherit'],
  });

  const classifier = createClassifier();
  const handleData = createDataHandler(classifier, {
    intensity: opts.intensity,
    colorLevel: opts.colorLevel,
    off: opts.off,
  });

  child.stdout.on('data', handleData);

  child.on('exit', (code) => {
    process.exit(code || 0);
  });
}

/**
 * Non-interactive mode: child_process.spawn for -p flag.
 * stdin is closed immediately since we're just running a one-shot prompt.
 */
function startPipeProxy(opts) {
  const claudeCmd = resolveClaudePath();
  const args = opts.args || [];

  const child = spawn(claudeCmd, args, {
    cwd: process.cwd(),
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  // Close stdin immediately — claude -p doesn't need input
  child.stdin.end();

  const classifier = createClassifier();
  const handleData = createDataHandler(classifier, {
    intensity: opts.intensity,
    colorLevel: opts.colorLevel,
    off: opts.off,
  });

  child.stdout.on('data', handleData);
  child.stderr.on('data', (data) => process.stderr.write(data));

  child.on('exit', (code) => {
    process.exit(code || 0);
  });

  process.on('SIGINT', () => child.kill('SIGINT'));
  process.on('SIGTERM', () => child.kill('SIGTERM'));
}

/**
 * Start the proxy — auto-selects mode.
 */
function startProxy(opts) {
  const args = opts.args || [];
  const isNonInteractive = args.includes('-p') || args.includes('--print');

  if (isNonInteractive || !process.stdin.isTTY) {
    startPipeProxy(opts);
  } else {
    startScriptProxy(opts);
  }
}

module.exports = { startProxy, processChunk };
