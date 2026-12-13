---
name: vk-resources
description: Load when an agent needs to add, manage, browse, search, modify, or remove resources in VibeKing. Trigger on explicit user requests about resource management or context search, when the user mentions `vk add-resource`, `vk task watch`, `vk export`, `vk import`, `vk backup`, `vk restore`, `vk ls`, `vk tree`, `vk read`, `vk write`, `vk mkdir`, `vk rm`, `vk mv`, `vk find`, `vk search`, `vk grep`, `vk glob`, or when an agent needs to inspect, search, or organize the `vibe://resources/` namespace.
compatibility: VibeKing CLI configured at `~/.vibeking/vkcli.conf`
version: 1.0.0
last_updated: 2026-06-08
---

# VibeKing (VK) Resource Management

The `vk` command group for resources covers adding external knowledge, filesystem operations, scheduled refresh (watch tasks), and vkpack import/export/backup/restore.

## Goal

Guide an agent to correctly invoke resource and filesystem commands without guessing flags, URI semantics, or processing behavior.

## Load When

- User explicitly requests resource operations: `vk add-resource`, `vk task watch`, `vk export`, `vk import`, `vk backup`, `vk restore`.
- User asks to browse, read, write, create, move, or delete files under `vibe://resources/`.
- User asks to search for context: `vk find`, `vk search`, `vk grep`, `vk glob`.
- Agent needs to list, inspect, or search the resource tree to find context.

## Inputs

| Name | Required | Description |
|---|---|---|
| `subcommand` | yes | Resource command: `add-resource`, `task watch`, `export`, `import`, `backup`, `restore`, filesystem command: `ls`, `tree`, `read`, `write`, `mkdir`, `rm`, `mv`, `grep`, `glob`, or search command: `find`, `search` |
| `target` | conditional | File path, URL, Vibe URI, or query string |
| `flags` | no | Command-specific flags like `--wait`, `--to`, `--parent`, `--recursive`, `--watch-interval` |

## Workflow

1. Identify the user's intent and map to the correct `vk <subcommand>`.
2. Resolve the target (local path, URL, or Vibe URI).
3. Construct the command with appropriate flags.
4. Execute and report results.

## Permissions

- `vk add-resource` from external URLs may download untrusted content; verify the source when the user provides an untrusted URL.
- `vk rm --recursive` is destructive; confirm with the user before executing on large directories.
- `vk export`, `vk import`, `vk backup`, `vk restore` require ROOT or ADMIN permissions.
- `vk write` replaces file content in-place; the old version is not retained.

## Output

- CLI output returned directly to the user.
- Errors surfaced with suggested fixes and relevant flag guidance.

## Verification

- After `add-resource`, `vk ls` or `vk tree` should show the new resource under the expected URI.
- After `rm`, `vk ls` should no longer list the removed path.
- After `write`, `vk read` should reflect the new content.
- After `vk import` or `vk restore`, `vk tree` should show the imported structure.

## Boundaries

- Do not invent paths or URLs. Use what the user provides.
- Do not execute `vk rm --recursive` on broad paths like `vibe://resources/` without explicit user confirmation.
- Do not treat `vk add-skill` or `vk skills` as equivalent to resource commands; skill management is handled by `vk-skills`.
- Do not treat `vk add-memory` as a resource command; memory management is out of scope for this skill.

## Runtime Resources

- `docs/add-resource.md` — detailed resource ingestion docs, source types, and async processing.
- `docs/filesystem.md` — filesystem operations reference (ls, tree, read, write, mkdir, rm, mv, grep, glob).
- `docs/search.md` — semantic search (`vk find`, `vk search`) and search combination strategies.
- `docs/watch-management.md` — watch task lifecycle (create, pause, resume, trigger, update, remove).
- `docs/vkpack.md` — vkpack export/import/backup/restore reference.
- `examples/commands.md` — common command patterns by scenario.
