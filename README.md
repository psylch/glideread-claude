# GlideRead for Claude Code

```
  ██████╗ ██╗     ██╗██████╗ ███████╗██████╗ ███████╗ █████╗ ██████╗
 ██╔════╝ ██║     ██║██╔══██╗██╔════╝██╔══██╗██╔════╝██╔══██╗██╔══██╗
 ██║  ███╗██║     ██║██║  ██║█████╗  ██████╔╝█████╗  ███████║██║  ██║
 ██║   ██║██║     ██║██║  ██║██╔══╝  ██╔══██╗██╔══╝  ██╔══██║██║  ██║
 ╚██████╔╝███████╗██║██████╔╝███████╗██║  ██║███████╗██║  ██║██████╔╝
  ╚═════╝ ╚══════╝╚═╝╚═════╝ ╚══════╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝╚═════╝
```

Bionic reading overlay for Claude Code -- helps non-native English speakers read terminal output faster.

GlideRead bolds the first few letters of each word in Claude's prose output, creating visual anchors that guide your eyes along the text. Code blocks, UI elements, CJK text, and ANSI formatting are detected and left untouched.

## Install

```sh
npm install -g glideread-claude
```

Requires Node.js >= 18 and Claude Code (`claude` CLI) installed.

## Usage

```sh
# Start Claude Code with GlideRead formatting
glideread-claude

# Choose a rendering style
glideread-claude --style gradient

# Adjust bold intensity
glideread-claude --intensity heavy

# Pass arguments through to claude
glideread-claude -- -p "explain this code"

# Passthrough mode (no processing, useful for debugging)
glideread-claude --off
```

## Options

| Flag | Values | Default | Description |
|------|--------|---------|-------------|
| `--style <name>` | `bold-dim`, `bold`, `gradient`, `two-tone`, `underline`, `off` | `bold-dim` | Rendering style (see below) |
| `--intensity <level>` | `light`, `medium`, `heavy` | `medium` | How many characters per word to bold |
| `--color-level <n>` | `1`, `2`, `3` | auto-detect | Force color support level |
| `--off` | - | - | Passthrough mode, no processing |
| `-v`, `--version` | - | - | Print version |
| `-h`, `--help` | - | - | Print help |

## Styles

GlideRead ships with 6 rendering styles. Each one bolds the first N letters of a word, then renders the rest differently:

| Style | Bold part | Rest of word | Best for |
|-------|-----------|-------------|----------|
| **bold-dim** | Bold | Dim (reduced brightness) | Most terminals. Respects your color theme. |
| **bold** | Bold | Normal | Minimal look. Works everywhere. |
| **gradient** | Bold | Per-char opacity gradient (0.9 to 0.65) | Truecolor terminals. Smooth visual fade. |
| **two-tone** | Bold | First half normal, second half dim | Gentle contrast. Easy on the eyes. |
| **underline** | Bold + Underline | Normal | Strong anchoring. Good for dense text. |
| **off** | - | - | Passthrough. Disables all processing. |

The **bold-dim** default uses ANSI dim attribute (`SGR 2`) which _relatively_ reduces brightness, meaning it works correctly with both light and dark terminal themes without overriding your colors.

The **gradient** style uses truecolor ANSI sequences (`\033[38;2;R;G;Bm`) and requires a terminal with truecolor support (most modern terminals).

## How It Works

GlideRead runs as a transparent proxy between your terminal and Claude Code:

```
your terminal <---> glideread-claude <---> claude
     stdin -------->  (passthrough)  -------> claude process
     stdout <-------  (transform)   <------- claude output
```

The transformation pipeline has four stages:

1. **PTY Proxy** -- Spawns `claude` via macOS `script(1)` for full TTY emulation (interactive mode) or `child_process.spawn` for non-interactive `-p` mode.
2. **ANSI Parser** -- Splits raw output into escape sequences and text segments, preserving all control codes intact.
3. **Classifier** -- Tracks ANSI state (background color, foreground color) to distinguish prose from code blocks and UI elements. Skips CJK text, URLs, file paths, hashes, and short fragments.
4. **Transformer** -- Tokenizes classified prose into words, computes bold count per word based on intensity, and renders using the selected style.

The proxy is fully transparent to Claude Code's interactive UI. Keyboard input, control sequences, screen updates, and cursor movement all pass through unmodified.

## Related

GlideRead is available on multiple platforms:

- [GlideRead Chrome Extension](https://github.com/psylch/glideread-extension) -- Bionic reading for web pages
- [GlideRead EPub Reader](https://github.com/psylch/GlideRead) -- Native iOS/macOS reader with GlideRead built in

## License

MIT
