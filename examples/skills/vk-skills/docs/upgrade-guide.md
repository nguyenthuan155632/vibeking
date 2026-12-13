# Upgrade Guide: Generic Commands to `vk skills`

`vk add-skill` is the same command as `vk skills add` and takes the same flags, so scripts that call it keep working.

## Generic vs `vk skills` Commands

| Scenario | Generic Command | `vk skills` Command |
|---|---|---|
| Install from GitHub tree | `git clone <repo>` then manual upload | `vk skills add https://github.com/anthropics/skills/tree/main/skills/algorithmic-art` |
| List installed skills | `vk ls vibe://~/skills` | `vk skills list` |
| Search skills | Generic `vk find` across all context | `vk skills find "video generation"` |
| View skill content | `vk read vibe://~/skills/video-generate/SKILL.md` | `vk skills show video-generate` |
| View auxiliary files | `vk tree vibe://~/skills/video-generate` | `vk skills show video-generate --files` |
| Update skill | Re-upload manually | `vk skills update video-generate` |
| Delete skill | `vk rm vibe://~/skills/video-generate --recursive` | `vk skills remove video-generate` |
| Validate skill format | No dedicated command | `vk skills validate ./skills/my-skill` |

## Key Differences

1. **Unified namespace**: `vk skills` operates on the skill roots, the private `vibe://~/skills` and the account-shared `vibe://agent/skills`, not the generic resources tree. `list` and `find` cover both roots; `-p` narrows a command to one.
2. **Source tracking**: Skills installed via `vk skills add` record their source in `.source.json`; skills installed from Git can be refreshed with `vk skills update`.
3. **Level-based viewing**: `vk skills show` supports `-L 0/1/2` to view abstract, overview, or full content.
4. **GitHub tree support**: Direct installation from `https://github.com/.../tree/...` URLs without manual clone.
5. **Cleanup**: `vk skills remove` also deletes the skill's privacy configuration; `vk rm` only deletes the skill directory.
