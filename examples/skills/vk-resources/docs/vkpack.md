# VKPack Import/Export/Backup/Restore

VKPack is a `.vkpack` archive format for backing up and migrating VibeKing resource trees. Requires ROOT or ADMIN permissions.

## Export (`vk export`)

Packages resources under a URI into a `.vkpack` file.

```bash
# Export a resource tree
vk export vibe://resources/my-project/ ./exports/my-project.vkpack

# Include dense vector snapshot
vk export vibe://resources/my-project/ ./exports/my-project.vkpack --include-vectors
```

The ZIP stores user content under `<root>/files/` and metadata under `<root>/_vkpack/`:
- `manifest.json` — entry list with `path`, `size`, `sha256`, `content_sha256`
- `index_records.jsonl` — portable index scalar fields
- `dense.f32` — pure-dense float32 vector snapshot (when `--include-vectors`)

Hybrid index types reject vector snapshot export.

## Import (`vk import`)

Restores a `.vkpack` file to a target location.

```bash
# Basic import
vk import ./exports/my-project.vkpack vibe://resources/imported/

# Explicit conflict policy
vk import ./exports/my-project.vkpack vibe://resources/imported/ --on-conflict overwrite

# Require compatible dense vector snapshot
vk import ./exports/my-project.vkpack vibe://resources/imported/ --vector-mode require
```

Conflict policies: `fail` (default), `overwrite`, `skip`.
Vector modes: `auto` (default), `recompute`, `require`.

## Backup (`vk backup`)

Backs up all public scope roots (`resources`, `user`, `agent`, `session`) as a restore-only `.vkpack`.

```bash
vk backup ./backups/vibeking.vkpack
vk backup ./backups/vibeking.vkpack --include-vectors
```

## Restore (`vk restore`)

Restores a backup package created by `vk backup` to the original public scope roots.

```bash
vk restore ./backups/vibeking.vkpack --on-conflict overwrite
vk restore ./backups/vibeking.vkpack --on-conflict overwrite --vector-mode require
```

Regular import rejects backup packages. Session files are restored without vectorization.

## Important Notes

- Packages without a manifest are rejected.
- Content integrity is validated (file sizes, `sha256`, `content_sha256`).
- Runtime fields (`id`, `uri`, `account_id`, `created_at`, `updated_at`) are regenerated on import.
- Top-level scope packages (e.g. `vibe://resources/`) must be imported to `vibe://`.
