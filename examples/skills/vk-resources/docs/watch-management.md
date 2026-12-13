# Watch Task Management (`vk task watch`)

Watch tasks enable scheduled refresh of resources imported via `vk add-resource --watch-interval`. The control plane is available via `vk task watch` CLI subcommands.

## Core Concepts

- **Creation**: Set `watch_interval > 0` on `vk add-resource` to create or update a watch task.
- **Binding**: Tasks bind to `--to` if provided; otherwise to the imported `root_uri`.
- **Scheduling**: `WatchScheduler` checks expired tasks every 60 seconds.
- **Pause/Resume**: `is_active` is orthogonal to `watch_interval`; pause without losing cadence.

## Subcommands

### `vk task watch ls` — List watch tasks

```bash
# List active watches only
vk task watch ls --active-only

# List all (including paused)
vk task watch ls
```

### `vk task watch show` — Inspect a single watch

```bash
vk task watch show vibe://resources/guide.md
vk task watch show <task_id>
```

The key argument is auto-classified: `vibe://` URIs route by URI, anything else is treated as a task ID.

### `vk task watch pause` — Pause without losing cadence

```bash
vk task watch pause vibe://resources/guide.md
```

Sets `is_active=false`. The `watch_interval` is preserved.

### `vk task watch resume` — Resume a paused watch

```bash
vk task watch resume vibe://resources/guide.md
```

Sets `is_active=true`.

### `vk task watch update` — Update watch parameters

```bash
# Update interval
vk task watch update vibe://resources/guide.md --interval 30

# Update reason and instruction
vk task watch update vibe://resources/guide.md \
  --reason "Updated docs" \
  --instruction "Focus on API changes"
```

Supported update fields: `--interval`, `--active` / `--no-active`, `--reason`, `--instruction`.

### `vk task watch trigger` — Immediate refresh

```bash
vk task watch trigger vibe://resources/guide.md
```

Fire-and-forget; returns immediately while re-ingest runs in background.

### `vk task watch rm` — Remove a watch task

```bash
vk task watch rm vibe://resources/guide.md
```

## Lifecycle Summary

| Action | Command |
|---|---|
| Create/update | `vk add-resource <source> --to <uri> --watch-interval <minutes>` |
| List | `vk task watch ls [--active-only]` |
| Inspect | `vk task watch show <key>` |
| Pause | `vk task watch pause <key>` |
| Resume | `vk task watch resume <key>` |
| Update cadence | `vk task watch update <key> --interval <minutes>` |
| Trigger now | `vk task watch trigger <key>` |
| Remove | `vk task watch rm <key>` |
| Cancel via add-resource | `vk add-resource <source> --to <uri> --watch-interval 0` |

`key` can be either a `vibe://` URI or a task ID.
