# Common Resource Management Command Patterns

## Adding Resources

```bash
# Local file
vk add-resource ./docs/api.md

# Local directory with filters
vk add-resource ./project --include "*.py,*.md" --ignore-dirs "node_modules"

# URL
vk add-resource https://example.com/guide.md

# Git repository with watch
vk add-resource https://github.com/nguyenthuan155632/vibeking \
  --to "vibe://resources/repos/VibeKing" \
  --watch-interval 60

# To specific location with wait
vk add-resource ./docs --to "vibe://resources/docs/" --wait

# Auto-create parent path
vk add-resource ./guide.md -p "vibe://resources/docs/{calendar:today}"
```

## Browsing Resources

```bash
# List top-level resources
vk ls vibe://resources/

# Recursive listing
vk ls vibe://resources/my-project/ --recursive

# Tree view (limited depth)
vk tree vibe://resources/my-project/ --level-limit 3

# Simple path list
vk ls vibe://resources/ --simple

# File stats
vk stat vibe://resources/docs/api.md
```

## Reading Content

```bash
# Full content
vk read vibe://resources/docs/api.md

# With line range
vk read vibe://resources/docs/api.md --offset 10 --limit 20

# Abstract (directory)
vk abstract vibe://resources/docs/

# Overview (directory)
vk overview vibe://resources/docs/
```

## Writing Content

```bash
# Replace existing file
vk write vibe://resources/docs/api.md \
  --content "# Updated\n\nNew content." \
  --wait

# Create new file
vk write vibe://resources/docs/new.md \
  --content "# New doc" \
  --mode create

# Append to existing
vk write vibe://resources/docs/notes.md \
  --content "\nNew line." \
  --mode append
```

## Directory Management

```bash
# Create directory
vk mkdir vibe://resources/new-project/

# Create with description
vk mkdir vibe://resources/new-project/ --description "Project docs"

# Move
vk mv vibe://resources/old-name/ vibe://resources/new-name/

# Remove file
vk rm vibe://resources/docs/old.md

# Remove directory recursively
vk rm vibe://resources/old-project/ --recursive
```

## Searching Resources

```bash
# Grep content
vk grep "TODO" --uri vibe://resources/ --ignore-case

# Glob files
vk glob "**/*.md" --uri vibe://resources/
vk glob "**/*.py" --uri vibe://resources/
```

## Watch Task Management

```bash
# List active watches
vk task watch ls --active-only

# Inspect a watch
vk task watch show vibe://resources/guide.md

# Pause / resume
vk task watch pause vibe://resources/guide.md
vk task watch resume vibe://resources/guide.md

# Update interval
vk task watch update vibe://resources/guide.md --interval 30

# Trigger immediate refresh
vk task watch trigger vibe://resources/guide.md

# Remove watch
vk task watch rm vibe://resources/guide.md

# Cancel via add-resource
vk add-resource https://example.com/guide.md \
  --to "vibe://resources/guide.md" \
  --watch-interval 0
```

## VKPack Operations

```bash
# Export
vk export vibe://resources/my-project/ ./backups/my-project.vkpack

# Import
vk import ./backups/my-project.vkpack vibe://resources/imported/

# Backup all public scopes
vk backup ./backups/vibeking.vkpack

# Restore from backup
vk restore ./backups/vibeking.vkpack --on-conflict overwrite
```

## Searching Resources

```bash
# Semantic find across all context
vk find "how to handle API rate limits"

# Find within specific scope
vk find "authentication flow" --uri "vibe://resources/my-project"

# Find with time filter
vk find "invoice" --after 7d --time-field created_at

# Find L0 abstracts only
vk find "overview" --level 0

# Context-aware search
vk search "best practices" --session-id abc123

# Search with intent analysis
vk search "how to implement OAuth 2.0"

# Combined: search then read
vk find "authentication" --uri "vibe://resources/project-A"
vk overview vibe://resources/project-A/backend
vk read vibe://resources/project-A/backend/auth.md
```
