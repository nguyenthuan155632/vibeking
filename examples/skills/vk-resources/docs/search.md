# Semantic Search (`vk find` / `vk search`)

VibeKing provides two semantic search commands for retrieving context from resources, memories, and skills.

## `vk find` — Pure Vector Similarity Search

Performs hierarchical vector similarity search without session context. Best for simple, direct queries.

```bash
# Basic search across all context
vk find "how to handle API rate limits"

# Search within specific URI scope
vk find "authentication flow" --uri "vibe://resources/my-project"

# Limit results and set relevance threshold
vk find "error handling" --node-limit 5 --threshold 0.3

# Time-filtered search
vk find "invoice" --after 7d --time-field created_at

# Level-filtered search (L0 only)
vk find "overview" --level 0

# Multiple levels
vk find "details" -L 1,2
```

## `vk search` — Context-Aware Search with Intent Analysis

Adds session context understanding and intent analysis on top of `find()`. Better for conversational queries.

```bash
# Search with session context
vk search "best practices" --session-id abc123

# Search with time filter
vk search "watch vs scheduled" --after 2026-03-15 --before 2026-03-20

# Search without session (still performs intent analysis)
vk search "how to implement OAuth 2.0 authorization code flow"

# Level-filtered
vk search "best practices" --level 0
vk search "how to implement OAuth" -L 1,2
```

## Find vs Search

| Aspect | `find` | `search` |
|--------|--------|----------|
| Intent Analysis | No | Yes |
| Session Context | No | Yes |
| Query Expansion | No | Yes |
| Default Limit | 10 | 10 |
| Use Case | Simple queries | Conversational search |

## Common Parameters

| Parameter | Description |
|---|---|
| `--uri` | Limit search to specific URI prefix |
| `--node-limit` / `--limit` | Maximum number of results |
| `--threshold` / `--score-threshold` | Minimum relevance score (0-1) |
| `--after` | Lower time bound (`2h`, `7d`, ISO 8601) |
| `--before` | Upper time bound (`30m`, ISO 8601) |
| `--time-field` | `updated_at` (default) or `created_at` |
| `--level` / `-L` | Limit to levels: `0`, `1`, `2`, `0,1,2` |
| `--peer-id` | Stable interaction peer ID |
| `--session-id` | Session ID for context-aware search (`search` only) |

## Search Result Structure

Results are grouped by `context_type`:

```json
{
  "memories": [],
  "resources": [
    {
      "uri": "vibe://resources/docs/auth.md",
      "context_type": "resource",
      "level": 2,
      "score": 0.95,
      "abstract": "OAuth 2.0 best practices...",
      "overview": "This guide covers...",
      "match_reason": "Context-aware match: OAuth login best practices"
    }
  ],
  "skills": [],
  "total": 1,
  "query_plan": {
    "reasoning": "User is asking about OAuth implementation...",
    "queries": [...]
  }
}
```

`query_plan` is only present in `search` results.

## URI Scope Targets

```bash
# Search only resources
vk find "authentication" --uri "vibe://resources"

# Search only memories
vk find "preferences" --uri "vibe://~/memories"

# Search only skills
vk find "web search" --uri "vibe://~/skills"

# Search specific project
vk find "API endpoints" --uri "vibe://resources/my-project"
```

## Combining Search with Browse

```bash
# Step 1: Semantic search to find relevant directories
vk find "authentication" --uri "vibe://resources/project-A"

# Step 2: Get overview for context
vk overview vibe://resources/project-A/backend

# Step 3: Read specific content
vk read vibe://resources/project-A/backend/auth.md
```
