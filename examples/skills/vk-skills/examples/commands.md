# Common `vk skills` Command Patterns

`list`, `find`, and `show` take `-p`/`--uri <root>`; `add`, `update`, and `remove` take `-p`/`--parent-auto-create <root>`. The root is `vibe://~/skills` (private) or `vibe://agent/skills` (shared with the account). Every command accepts the global `-o json` for JSON output.

## Listing Skills

```bash
# List all installed skills (private and shared roots)
vk skills list

# List only the skills shared with the account
vk skills list -p vibe://agent/skills

# Cap the number of entries (default 1000)
vk skills list -n 50

# List in JSON format
vk skills list -o json
```

## Finding Skills

```bash
# Semantic search across installed skills
vk skills find "video generation"

# Search and return only abstracts (L0)
vk skills find "video generation" --level 0

# Search with result limit (default 10) and score threshold
vk skills find "API design" -n 5 --threshold 0.3

# Search only your private skills
vk skills find "API design" -p vibe://~/skills
```

## Adding Skills

### From Local Directory

```bash
# Add a skill directory (must contain SKILL.md)
vk skills add ./skills/my-skill

# Add with wait for processing
vk skills add ./skills/my-skill --wait

# Share the skill with the account instead of keeping it private
vk skills add ./skills/my-skill -p vibe://agent/skills

# List skills available in a directory without installing
vk skills add ./skills --list

# Install specific skills from a directory (--skill matches skill directory names, shown as `path` by --list)
vk skills add ./skills --skill my-skill,another-skill --yes

# Install all skills from a directory
vk skills add ./skills --skill "*" --yes
```

### From Local SKILL.md File

```bash
vk skills add ./skills/my-skill/SKILL.md
```

### From Git Repository

```bash
vk skills add https://github.com/org/repo.git
```

### From GitHub Tree URL

```bash
# Single skill from GitHub tree
vk skills add https://github.com/anthropics/skills/tree/main/skills/algorithmic-art

# Specific skill from a skills collection
vk skills add https://github.com/anthropics/skills/tree/main/skills --skill brand-guidelines

# List available skills in a GitHub tree without installing
vk skills add https://github.com/anthropics/skills/tree/main/skills --list
```

### From Raw Content

Pass the SKILL.md text itself as the source, after `--` so its leading `---` is not parsed as a flag. Put any flags before `--`.

```bash
vk skills add --wait -- "$(cat <<'MD'
---
name: my-inline-skill
description: A skill defined inline
---
# My Skill
Skill content here.
MD
)"
```

## Showing Skills

```bash
# Show full skill content (default: L0 + L1 + L2)
vk skills show video-generate

# Show only abstract (L0)
vk skills show video-generate --level 0

# Show only overview (L1)
vk skills show video-generate --level 1

# Show only full SKILL.md (L2)
vk skills show video-generate --level 2

# Show auxiliary files
vk skills show video-generate --files

# Show source information
vk skills show video-generate --source

# Combine flags
vk skills show video-generate --files --source

# Show the shared copy as JSON
vk skills show video-generate -p vibe://agent/skills --format json
```

## Updating Skills

```bash
# Update a specific skill (asks for confirmation)
vk skills update video-generate

# Update multiple skills without confirmation
vk skills update video-generate image-generate --yes

# Update all installed skills (asks for confirmation)
vk skills update

# Update all without confirmation
vk skills update --yes

# Wait for processing
vk skills update video-generate --wait --yes

# Update the shared copy
vk skills update video-generate -p vibe://agent/skills --yes
```

### Update Behavior by Source

| Source Type | Update Behavior |
|---|---|
| Git | Re-clone the recorded repository and re-process |
| Local path / API / raw content | Not refreshed from a recorded source. A named update prompts for a local path or Git URL in an interactive terminal and fails without one; `vk skills update` without names reports these skills under `skipped` |

## Removing Skills

```bash
# Remove a specific skill (asks for confirmation)
vk skills remove video-generate

# Remove without confirmation
vk skills remove video-generate --yes

# Remove the shared copy
vk skills remove video-generate -p vibe://agent/skills --yes

# Interactive selection (no name provided; needs a terminal)
vk skills remove

# Remove all skills (destructive — confirm first)
vk skills remove --all
```

## Validating Skills

```bash
# Validate a skill directory
vk skills validate ./skills/my-skill

# Validate a single SKILL.md file
vk skills validate ./skills/my-skill/SKILL.md

# Strict validation (warnings such as a name/directory mismatch become errors)
vk skills validate ./skills/my-skill --strict
```

### Validation Rules

| Check | Strict Mode | Normal Mode |
|---|---|---|
| `name` missing | Error | Error |
| `description` missing | Error | Error |
| Invalid YAML frontmatter | Error | Error |
| Name doesn't match directory | Error | Warning |
| Name > 64 chars | Error | Warning |
| Name has illegal chars | Error | Warning |
| Description > 1024 chars | Error | Warning |
| Body > 500 lines | Warning | — |
