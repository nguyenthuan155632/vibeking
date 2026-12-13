<p align="center">
  <img src="web-studio/public/icon-192.png" width="96" alt="VibeKing logo">
</p>

<h1 align="center">VibeKing</h1>

<p align="center">
  <b>Local memory and code search for Claude Code and Cursor.</b><br>
  One process on your machine. Your files, your models, your data.
</p>

<p align="center">
  <img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-c8f04a?labelColor=14160f">
  <img alt="Python 3.10+" src="https://img.shields.io/badge/python-3.10%2B-c8f04a?labelColor=14160f">
  <img alt="Rust 1.91+" src="https://img.shields.io/badge/rust-1.91%2B-c8f04a?labelColor=14160f">
</p>

---

Coding agents forget everything between sessions and see only the repository
that is open. VibeKing gives them a shared library that stays on your machine:

- **Search all your code by meaning.** Import repositories, folders or web pages
  and ask "where are orders created?" across all of them.
- **Remember past work.** Each session is saved, and the decisions, preferences
  and facts in it come back when they matter.
- **Reuse skills.** Keep agent skills in one place and use them in every project.
- **Read less.** Every file and folder has a short summary, so an agent opens the
  full text only when it needs it.
- **Update only what changed.** Importing a project again skips files with the
  same content.

## How it works

```mermaid
flowchart LR
  A[Claude Code / Cursor] -->|plugin| S
  B[vk command] --> S
  C[Studio in the browser] --> S
  S[VibeKing server<br>127.0.0.1:1933] --> D[(Files, vectors<br>and SQLite in ~/.vibeking)]
  S --> M[Your models<br>Ollama or a hosted API]
```

Everything has an address, like a file path:

| Address | What it holds |
|---|---|
| `vibe://resources/` | Imported code, documents and web pages |
| `vibe://user/` | Memories, sessions and private skills |
| `vibe://agent/` | Skills shared by all agents |

## Quick start

You need Python 3.10+, [uv](https://docs.astral.sh/uv/), Rust 1.91.1+, CMake 3.15+,
a C++ compiler, and Node.js for the Studio. No Docker or external database.

**1. Install**

```bash
git clone https://github.com/nguyenthuan155632/vibeking.git
cd vibeking
uv venv .venv
uv pip install --python .venv/bin/python -e .
mkdir -p ~/.local/bin && ln -s "$PWD/.venv/bin/vk" ~/.local/bin/vk
```

`~/.local/bin` must be on your `PATH`. Set `VK_SKIP_STUDIO_BUILD=1` before the
install to leave out the Studio.

**2. Choose your models and start**

```bash
.venv/bin/vibeking-server init
vk start
```

**3. Import a project and search it**

```bash
vk add-resource ~/code/my-project --to vibe://resources/my-project --wait
vk find "where are orders created"
```

Open the Studio at <http://127.0.0.1:1933/studio>.

**4. Connect your agent**

```bash
# Claude Code
claude plugin marketplace add "$PWD/examples/agent-hook-plugin"
claude plugin install vibeking-memory@vibeking

# Cursor
node examples/agent-hook-plugin/scripts/install.mjs
```

The [project guide](docs/add-a-project.md) covers large repositories, model cost
and faster imports.

## Everyday commands

| Command | What it does |
|---|---|
| `vk start` · `vk stop` · `vk restart` | Control the server in the background |
| `vk run` | Run the server in this terminal |
| `vk logs` | Follow the server log |
| `vk status` | Check every part of the server |
| `vk add-resource <path> --to <address>` | Import a project, or update it |
| `vk find "<question>"` | Search by meaning |
| `vk ls` · `vk tree` · `vk read` | Browse and read |
| `vk task list` | See imports and their errors |
| `vk --help` | Everything else |

## Privacy

- The server listens on `127.0.0.1` by default. Data and settings stay in `~/.vibeking`.
- **Imported text is sent to the models you configure.** With a local model
  (such as Ollama) it stays on your machine. With a hosted API it goes to that
  provider.
- API keys are stored in `~/.vibeking/vk.conf`. Do not share or commit that file.
- Importing a web page or a Git address makes the server fetch it.

## Inside the repository

| Path | What it is |
|---|---|
| `vibeking/` | Server: storage, memory, skills, sessions, parsing and search (Python) |
| `vibeking_cli/` | Start-up code, settings and server control (Python) |
| `vibeking_sdk/` | HTTP client (Python) |
| `crates/vk_cli/` | The `vk` command (Rust) |
| `crates/ragfs/`, `crates/ragfs-python/` | File storage and its Python binding (Rust) |
| `src/` | Vector index (C++) |
| `web-studio/` | Studio (React, TypeScript) |
| `examples/agent-hook-plugin/` | Plugin for Claude Code and Cursor |
| `agent-plugins/` | Skills and MCP proxy for other MCP clients |
| `tests/` | Python tests |

Links to `*.vibeking.invalid` in the code are placeholders and do not open.

## Development

```bash
uv pip install --python .venv/bin/python -e ".[test]"
.venv/bin/python -m pytest tests          # server
cargo test -p vk_cli                      # vk command
cd web-studio && npm ci && npm test       # Studio
```

## License

[AGPL-3.0](LICENSE). Some parts use other licenses, listed in
[LICENSING.md](LICENSING.md).
