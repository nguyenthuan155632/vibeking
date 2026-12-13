# VibeKing CLI

Command-line interface for [VibeKing](https://git.vibeking.invalid/vibeking), an Agent-native context database.

This package builds the native `vk` binary. Use it to configure an VibeKing endpoint, import resources, browse `vibe://` paths, retrieve context, inspect server status, manage sessions, and run administrative workflows.

## Installation

### Install from npm

```bash
cargo install --path crates/vk_cli
```

The npm package installs the platform-specific `vk` binary for macOS, Linux, or Windows.

### Install from source

```bash
# VibeKing requires Rust >= 1.91.1.
cargo install --path crates/vk_cli
```

If you are developing inside this crate:

```bash
cd crates/vk_cli
cargo install --path .
```

## Configuration

The recommended setup path is the interactive config manager:

```bash
vk config
```

`vk config` can add, edit, delete, validate, and switch saved configs. It writes the active client config to `~/.vibeking/vkcli.conf`. Saved named configs are stored as `~/.vibeking/vkcli.conf.<name>`, and `vk config switch <name>` copies the selected saved config to the active config path.

For scripts and agents, prefer deterministic config commands and pass secrets through stdin or existing environment variables:

```bash
# Custom local server without auth
vk config add custom --name local --url http://127.0.0.1:1999 --activate -o json

# Custom remote server with a user API key
printf '%s' "$VIBEKING_API_KEY" | \
  vk config add custom --name remote --url https://vk.example.com --api-key-stdin --activate -o json
```

Validate the active config:

```bash
vk config show
vk config list -o json
vk config validate
vk health
vk status
```

`vk config show` redacts secrets. Avoid printing raw `~/.vibeking/vkcli.conf` unless you understand it may contain API keys.

### Manual config file

Manual editing is still supported. A minimal custom-server config looks like:

```json
{
  "url": "http://localhost:1999",
  "api_key": "your-api-key",
  "account": "acme",
  "user": "alice"
}
```

`account` and `user` are usually optional when using a regular user API key because the server can derive identity from the key. They are recommended for `trusted` auth mode and tenant-scoped operations. They are required for root-key-only configs because a root key has no built-in tenant identity.

### Private CA certificates

`vk` trusts both the bundled public CA roots and certificates in the operating system's native trust store. Install your organization's private CA in the system trust store, or point `SSL_CERT_FILE` at a PEM bundle for a single command:

```bash
SSL_CERT_FILE=/path/to/company-ca.pem vk health
```

On Unix, `SSL_CERT_DIR` can instead name a colon-separated list of certificate directories. TLS certificate verification remains enabled.

For more setup details, see [docs/en/getting-started/05-cli-setup.md](../../docs/en/getting-started/05-cli-setup.md).

## Quick Start

```bash
# Check connectivity
vk health
vk status

# Add a resource and wait for processing
vk add-resource https://raw.vibeking.invalid/vibeking/refs/heads/main/docs/en/about/01-about-us.md --wait

# Browse context
vk ls vibe://resources
vk tree vibe://resources -L 2
vk read vibe://resources/...
# Read lines 11 through 15 (zero-based offset; limit -1 reads to the end)
vk read vibe://resources/... --offset 10 --limit 5

# Retrieve context
vk find "what is vibeking"
vk grep "vibeking" --uri vibe://resources
```

Run `vk --help` and `vk <command> --help` for the exact command surface of your installed version.

## Command Groups

### Resource Management

- `add-resource` - Import local files, directories, URLs, Git repositories, and supported document sources.
- `add-skill` - Add a skill from a directory, `SKILL.md`, or raw content.
- `skills` - List, find, show, update, remove, and validate installed skills.
- `export` / `import` - Export or import context as `.vkpack`.
- `backup` / `restore` - Back up and restore public VibeKing scopes as restore-only `.vkpack` files.

### Filesystem

- `ls` - List directory contents.
- `tree` - Show a hierarchical tree.
- `mkdir` - Create a directory.
- `rm` - Remove a resource or directory.
- `cp` - Copy a file, or copy a directory recursively with `-r`.
- `mv` - Move or rename a resource.
- `stat` - Show resource metadata.
- `attrs` - Get logical extended attributes or update tags for one or multiple URIs.
- `get` - Download a file to a local path.

```bash
# The destination parent must exist. Existing files are overwritten; directories are merged.
vk cp vibe://resources/docs/guide.md vibe://resources/archive/guide-copy.md
vk cp -r vibe://resources/docs vibe://resources/docs-backup
```

### Content Access

- `read` - Read L2 full content.
- `abstract` - Read L0 abstract content.
- `overview` - Read L1 overview content.
- `write` - Replace, append, or create text content.

### Search

- `find` - Semantic retrieval.
- `search` - Context-aware retrieval. Experimental.
- `grep` - Content pattern search.
- `glob` - File glob pattern search.

`search --mode list` (the default) returns ranked hits. `search --mode context` assembles context using server defaults and prints its text; use `-o json` to retain the complete `entries`, `rendered`, `digest`, and `stats` result. Context mode supports `--events-time-decay-protection`, but rejects `--uri` and `--read-content`; `--level` is ignored by the server. Context-specific options such as `max_tokens` and `detail` are not exposed as CLI flags yet.

On vector backends with Item support, use `--search-as-item` with `find` or `search --mode list` to return [Item roots](../../docs/en/api/06-retrieval.md#item-search-preview).

### Sessions And Memory

- `session new` - Create a session with optional event-memory tags and auto-commit policy.
- `session list` - List sessions.
- `session get` - Get session details.
- `session get-session-context` - Get merged session context.
- `session add-message` / `session add-messages` - Add messages to a session.
- `session config set` - Update mutable session configuration.
- `session commit` - Archive messages and extract memories, optionally overriding event tags.
- `add-memory` - Create a session, add messages, and commit in one shot. Experimental.

```bash
vk session new --session-id s1 --event-tags team=search,channel=web \
  --auto-commit-policy-json '{"message_count_threshold":25}'
vk session new --session-id s2 --no-auto-commit
vk session config set s1 --event-tags team=search,channel=app
vk session config set s1 --auto-commit-policy-json '{"message_count_threshold":25}'
vk session config set s1 --no-auto-commit
vk session commit s1 --event-tags team=search,channel=web
vk session commit s1 --no-event-tags
```

### Interactive

- `tui` - Interactive file explorer.

### Status And Observability

- `health` - Quick health check.
- `status` - Aggregated server component status.
- `wait` - Wait for queued async processing.
- `task status` / `task list` - Track async tasks.
- `task watch` - Manage auto-refresh watch tasks.
- `observer queue` - Queue status.
- `observer vectordb` - VectorDB status.
- `observer models` - VLM, embedding, and rerank model status.
- `observer retrieval` - Retrieval quality metrics.
- `observer filesystem` - Filesystem operation metrics.
- `observer system` - Overall system status.

### Configuration

- `config` - Interactive config manager.
- `config show` - Show the active config with secrets redacted.
- `config validate` - Validate the active config.
- `config list` - List saved configs.
- `config switch` - Switch the active config.
- `config add` - Add a saved config non-interactively.
- `config edit` - Edit a saved config non-interactively.
- `config delete` - Delete a saved config.
- `version` - Show CLI version.

### Versioned Workspace Snapshots

- `snapshot commit` - Create a workspace snapshot.
- `snapshot restore` - Restore a path or workspace to a previous snapshot.
- `snapshot show` - Show commit metadata or blob content.
- `snapshot log` - Walk snapshot history.
- `snapshot ignore-get` / `snapshot ignore-set` / `snapshot ignore-delete` - Manage account `.vkgitignore`.

### Privacy

- `privacy` - Manage privacy configuration categories, targets, versions, and active config.

### Admin

Use `--sudo` for commands that require the configured `root_api_key`.

- `admin create-account` - Create an account and first admin user.
- `admin list-accounts` - List accounts. ROOT only.
- `admin delete-account` - Delete an account. ROOT only.
- `admin register-user` - Register a user.
- `admin list-users` - List users in an account.
- `admin remove-user` - Remove a user.
- `admin set-role` - Change a user's role. ROOT only.
- `admin regenerate-key` - Rotate a user's API key.
- `admin set-account-settings` - Update allowlisted account settings.
- `system` - Administrative system utility commands.
- `reindex` - Rebuild semantic and vector artifacts for a URI.

## Output Formats

The default output is human-readable table/card rendering. Use JSON for scripts:

```bash
vk -o json ls vibe://resources
vk -o json config list
```

Some command help may also show the long `--output json` form. `-o json` is the compact form used throughout tests and automation examples.

## Examples

```bash
# Add URL and wait for processing
vk add-resource https://example.com/docs --wait

# Add a local directory with filters
vk add-resource ./dir \
  --wait \
  --ignore-dirs "node_modules,dist" \
  --include "*.md,*.py" \
  --exclude "*.tmp,*.log"

# A local directory is filtered before upload: paths matched by .gitignore
# (root and nested), dot files and dot directories, symlinks, and directories
# such as .git, node_modules, dist, build or target are left out, because the
# server discards them anyway. Send everything except --ignore-dirs instead:
vk add-resource ./dir --no-gitignore --wait

# Import into a predictable parent path
vk add-resource ./docs -p "vibe://resources/docs/{calendar:today}" --wait

# Search with filters
vk find "API authentication" --threshold 0.7 --limit 5
vk find "authentication" --uri vibe://resources/project --level 0,1

# Assemble context with event time decay, or inspect the complete JSON result
vk search "recent decisions" --mode context --events-time-decay-protection 7d
vk -o json search "authentication" --mode context

# Recursive list
vk ls vibe://resources --recursive

# Write caller-provided tags, then filter or project them
vk write vibe://resources/docs/api.md --content "# API" \
  --tags team=search,env=prod
vk ls vibe://resources/docs --tags team=search,env=prod --fields tags
vk grep "TODO" --uri vibe://resources/docs --tags team=search,env=prod
vk glob "**/*.md" --uri vibe://resources/docs --tags team=search,env=prod

# Save now without indexing, then explicitly process it later
vk write vibe://resources/docs/draft.md --content "# Draft" --defer-processing
vk reindex vibe://resources/docs/draft.md --wait

# Temporarily override identity from CLI flags
vk --account acme --user alice ls vibe://

# Use a root API key for administrative commands
vk --sudo admin create-account acme --admin alice --seed alice-seed
vk admin register-user acme bob --role user --seed bob-seed
vk admin regenerate-key acme bob --seed bob-new-seed

# Glob search
vk glob "**/*.md" --uri vibe://resources
vk glob "**/*.md" --uri vibe://resources -f tags

# Session workflow
SESSION=$(vk -o json session new | jq -r '.result.session_id')
vk session add-message "$SESSION" --role user --content "Hello"
vk session commit "$SESSION"

# Watch task management
vk add-resource https://example.com/docs --to vibe://resources/docs --watch-interval 60
vk task watch ls
vk task watch trigger vibe://resources/docs
```

## Development

```bash
# Build
cargo build --release

# Smoke the exact binary that was built
target/release/vk --version
target/release/vk -o json health

# Run tests
cargo test

# Install locally
cargo install --path .
```

When driving external e2e harnesses, point them at `target/release/vk` explicitly instead of relying on an older `vk` that may already be installed on `PATH`.
