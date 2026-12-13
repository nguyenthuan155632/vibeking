# Filesystem Operations

VibeKing provides Unix-like filesystem operations for the `vibe://resources/` namespace.

## Read Operations

### `vk read` — Read L2 full content

```bash
vk read vibe://resources/docs/api.md
```

Accepts file URIs only. Passing a directory returns `INVALID_ARGUMENT` (400) with structured `details.expected="file"`, `details.actual="directory"` so clients can fall back to `vk ls`.

Parameters: `uri` (required), `offset` (line number, 0-indexed), `limit` (lines, -1 for all).

### `vk abstract` — Read L0 abstract (~100 tokens)

```bash
vk abstract vibe://resources/docs/
```

Directories only.

### `vk overview` — Read L1 overview

```bash
vk overview vibe://resources/docs/
```

Directories only.

### `vk ls` — List directory contents

```bash
# Basic listing
vk ls vibe://resources/

# Simple paths only
vk ls vibe://resources/ --simple

# Recursive
vk ls vibe://resources/ --recursive
```

Parameters: `uri` (required), `--simple`, `--recursive`, `--show-all-hidden`, `--node-limit`.

Entry fields: `name`, `size`, `mode`, `modTime`, `isDir`, `uri`, `meta`.

### `vk tree` — Directory tree structure

```bash
vk tree vibe://resources/my-project/
```

Parameters: `uri` (required), `--show-all-hidden`, `--node-limit`, `--level-limit`.

### `vk stat` — File/directory status

```bash
vk stat vibe://resources/docs/api.md
vk stat vibe://resources/docs
```

For directories, returns `count` (estimated item count). `isLocked` reports whether a path lock or ancestor TreeLock is held.

## Write Operations

### `vk write` — Update or create a file

```bash
vk write vibe://resources/docs/api.md \
  --content "# Updated API\n\nFresh content." \
  --wait
```

Modes:
- `replace` (default): overwrite an existing file or create it when missing
- `append`: append to an existing file or use the supplied content as a missing file's initial body
- `create`: compatibility alias for `replace`

New files accept `.md`, `.txt`, `.json`, `.yaml`, `.yml`, `.toml`, `.py`, `.js`, or `.ts` in every mode. `--wait` blocks until semantic/vector refresh completes. Parent directories are auto-created.

Derived semantic files cannot be written directly: `.abstract.md`, `.overview.md`.

### `vk mkdir` — Create a directory

```bash
vk mkdir vibe://resources/new-project/
vk mkdir vibe://resources/new-project/ --description "API docs directory"
```

`--description` writes to `.abstract.md` and queues for L0 vectorization.

## Modify Operations

### `vk rm` — Remove file or directory

```bash
# Remove single file
vk rm vibe://resources/docs/old.md

# Remove directory recursively
vk rm vibe://resources/old-project/ --recursive
```

`rm` is idempotent: removing a non-existent valid URI succeeds. Invalid URI formats return `INVALID_URI`. Recursive delete returns `estimated_deleted_count`.

### `vk mv` — Move file or directory

```bash
vk mv vibe://resources/old-name/ vibe://resources/new-name/
```

## Search Operations

### `vk grep` — Search by regex pattern

```bash
vk grep "authentication" --uri vibe://resources/ --ignore-case
```

Parameters: `uri`, `pattern` (required), `--ignore-case`, `--exclude-uri`, `--node-limit`, `--level-limit`.

Response: `matches` with `uri`, `line`, `content`.

### `vk glob` — Match files by glob pattern

```bash
vk glob "**/*.md" --uri vibe://resources/
vk glob "**/*.py" --uri vibe://resources/
```

Parameters: `pattern` (required), `--uri`, `--node-limit`.

## WebDAV

VibeKing exposes a minimal WebDAV adapter at `/webdav/resources`:

- Resources only (memories, skills, sessions not exposed)
- `PUT` accepts UTF-8 text only
- Supported methods: `OPTIONS`, `PROPFIND`, `GET`, `HEAD`, `PUT`, `DELETE`, `MKCOL`, `MOVE`
- Semantic sidecars and internal files are hidden
- `PUT` does not auto-create parent collections; use `MKCOL` first
- Creating or replacing a file triggers semantic generation
